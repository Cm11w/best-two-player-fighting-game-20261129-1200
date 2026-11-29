// Ember Clash — one fighter: its body, its state machine, its moves.
// One clear job: how a fighter moves, attacks, blocks, takes hits and falls.
// Hit resolution lives in combat.js; drawing lives in render.js.
import { ARENA, FLOOR_Y, GRAVITY, MOVES, ROUND_TIME } from './config.js';

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HIT: 'hit',
  KO: 'ko',
  WIN: 'win',
  TAUNT: 'taunt',
};

export class Fighter {
  constructor(def, index, x) {
    this.def = def;
    this.index = index;
    this.x = x;
    this.y = FLOOR_Y; // feet on the floor
    this.vx = 0;
    this.vy = 0;
    this.facing = index === 0 ? 1 : -1;
    this.hp = 100;
    this.meter = 0;
    this.state = STATE.IDLE;
    this.stateT = 0; // frames in this state
    this.attack = null; // move id while attacking
    this.attackHasHit = false;
    this.onGround = true;
    this.lowBlock = false; // holding back+down: the only guard that stops a sweep
    this.width = def.build === 'bulky' ? 66 : 56;
    this.height = def.build === 'bulky' ? 190 : 200;
    this.walkBob = 0;
  }

  get busy() {
    return this.state === STATE.ATTACK || this.state === STATE.HIT || this.state === STATE.KO;
  }

  get blocking() {
    return this.state === STATE.BLOCK;
  }

  get crouching() {
    return this.state === STATE.CROUCH;
  }

  /** Front edge of the fighter's body, toward the opponent. */
  frontEdge() {
    return this.x + (this.facing * this.width) / 2;
  }

  /** The attack's hit box while its active frames run, or null. A special has
   * no melee box: its damage comes only from the projectile it throws. */
  attackBox() {
    if (this.state !== STATE.ATTACK || !this.attack) return null;
    if (this.attack === 'special') return null;
    const move = MOVES[this.attack];
    const t = this.stateT;
    if (t < move.startup || t >= move.startup + move.active) return null;
    const front = this.frontEdge();
    return {
      x: this.facing === 1 ? front : front - move.reach,
      y: this.attack === 'sweep' ? FLOOR_Y - 46 : this.y - this.height + 44,
      width: move.reach,
      height: this.attack === 'sweep' ? 46 : 52,
    };
  }

  startAttack(moveId) {
    this.attack = moveId;
    this.state = STATE.ATTACK;
    this.stateT = 0;
    this.attackHasHit = false;
    this.vx = 0;
  }

  takeHit(move, blocked, lowBlocked) {
    if (this.state === STATE.KO) return 'ignored';
    const chip = blocked ? 1 : 0;
    this.hp = Math.max(0, this.hp - (blocked ? chip : move.damage));
    this.meter = Math.min(100, this.meter + 6);
    if (this.hp <= 0) {
      this.state = STATE.KO;
      this.stateT = 0;
      this.vx = -this.facing * 3;
      return 'ko';
    }
    if (blocked) {
      this.state = STATE.BLOCK;
      this.stateT = 0;
      this.vx = -this.facing * 1.2;
      return 'blocked';
    }
    this.state = STATE.HIT;
    this.stateT = 0;
    this.attack = null;
    this.vx = -this.facing * move.push;
    if (move.knockdown) {
      this.vy = -6;
      this.onGround = false;
    }
    return 'hit';
  }

  gainMeter(amount) {
    this.meter = Math.min(100, this.meter + amount);
  }

  resetRound(x) {
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.hp = 100;
    this.meter = this.meter * 0.5; // half the meter carries into the next round
    this.state = STATE.IDLE;
    this.stateT = 0;
    this.attack = null;
    this.attackHasHit = false;
    this.onGround = true;
  }

  /** Advance one fixed step from an intent: {toward, away, jump, crouch, block, lowBlock, attacks[]}. */
  step(intent, opponent) {
    this.stateT += 1;
    this.facing = this.x < opponent.x ? 1 : -1;

    switch (this.state) {
      case STATE.KO: {
        this.vx *= 0.86;
        break;
      }
      case STATE.WIN: {
        this.vx = 0;
        break;
      }
      case STATE.HIT: {
        this.vx *= 0.8;
        if (this.stateT >= 13) {
          this.state = STATE.IDLE;
          this.stateT = 0;
        }
        break;
      }
      case STATE.ATTACK: {
        const move = MOVES[this.attack];
        const total = move.startup + move.active + move.recovery;
        if (this.stateT >= total) {
          this.state = STATE.IDLE;
          this.stateT = 0;
          this.attack = null;
        }
        break;
      }
      case STATE.TAUNT: {
        if (this.stateT >= 40) {
          this.state = STATE.IDLE;
          this.stateT = 0;
        }
        break;
      }
      default: {
        // Idle, walk, jump, crouch, block: free to act.
        if (!this.onGround) {
          this.state = STATE.JUMP;
        } else if (intent.lowBlock || intent.block) {
          this.state = STATE.BLOCK;
          this.lowBlock = intent.lowBlock;
          this.vx = 0;
        } else if (intent.crouch) {
          this.state = STATE.CROUCH;
          this.vx = 0;
        } else if (intent.toward || intent.away) {
          this.state = STATE.WALK;
          const dir = intent.toward ? this.facing : -this.facing;
          this.vx = dir * this.def.speed;
          this.walkBob += 1;
        } else {
          this.state = STATE.IDLE;
          this.lowBlock = false;
          this.vx = 0;
        }
        if (intent.jump && this.onGround && this.state !== STATE.BLOCK && this.state !== STATE.CROUCH) {
          this.vy = this.def.jump;
          this.onGround = false;
          this.state = STATE.JUMP;
        }
        for (const moveId of intent.attacks) {
          if (moveId === 'taunt') {
            if (this.onGround) {
              this.state = STATE.TAUNT;
              this.stateT = 0;
              this.gainMeter(6);
            }
            continue;
          }
          if (moveId === 'special' && this.meter < 50) continue;
          if (moveId === 'sweep' || (moveId === 'kick' && intent.crouch)) {
            this.startAttack('sweep');
          } else if (moveId === 'special') {
            this.meter -= 50;
            this.startAttack('special');
          } else {
            this.startAttack(moveId);
          }
          break; // one attack per frame
        }
        break;
      }
    }

    // Physics: gravity, floor, arena walls, and never walk through the foe.
    if (!this.onGround) this.vy += GRAVITY;
    this.x += this.vx;
    this.y += this.vy;
    if (this.y >= FLOOR_Y) {
      this.y = FLOOR_Y;
      this.vy = 0;
      this.onGround = true;
      if (this.state === STATE.JUMP) {
        this.state = STATE.IDLE;
        this.stateT = 0;
      }
    }
    this.x = Math.max(ARENA.left, Math.min(ARENA.right, this.x));
    const gap = 46; // closest the two bodies may stand
    if (this.index === 0 && this.x + gap > opponent.x) this.x = opponent.x - gap;
    if (this.index === 1 && this.x - gap < opponent.x) this.x = opponent.x + gap;
  }
}
