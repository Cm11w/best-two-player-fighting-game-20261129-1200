// Ember Clash — combat: hits, blocks, projectiles, sparks and hitstop.
// One clear job: decide what happens when an attack box meets a body, and
// spawn the particles, projectiles and freeze frames that sell the hit.
import { HITSTOP_HEAVY, HITSTOP_LIGHT, MOVES } from './config.js';

export function bodiesOverlap(a, b) {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 + 6;
}

export function boxHitsBody(box, body) {
  const left = body.x - body.width / 2;
  const top = body.y - body.height;
  return box.x < left + body.width && box.x + box.width > left
    && box.y < top + body.height && box.y + box.height > top;
}

export class Combat {
  constructor(sounds) {
    this.sounds = sounds;
    this.projectiles = []; // {x, y, vx, owner, color, name}
    this.particles = []; // {x, y, vx, vy, life, maxLife, color, size, gravity}
    this.hitstop = 0;
    this.shake = 0;
  }

  get frozen() {
    return this.hitstop > 0;
  }

  spark(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 1.5,
        life: 14 + Math.random() * 10,
        maxLife: 24,
        color,
        size: 2 + Math.random() * 4,
        gravity: 0.35,
      });
    }
  }

  ring(x, y, color) {
    this.particles.push({ x, y, vx: 0, vy: 0, life: 12, maxLife: 12, color, size: 6, ring: true, gravity: 0 });
  }

  launchProjectile(attacker, move) {
    const from = attacker.frontEdge();
    this.projectiles.push({
      x: from,
      y: attacker.y - attacker.height + 62,
      vx: attacker.facing * 8.5,
      owner: attacker.index,
      color: attacker.def.specialColor,
      name: attacker.def.specialName,
    });
    this.sounds.special();
    this.ring(from, attacker.y - attacker.height + 62, attacker.def.specialColor);
  }

  /** Resolve one attack's active frames against its target. Returns 'hit' | 'blocked' | 'ko' | null. */
  resolveAttack(attacker, target) {
    if (attacker.attackHasHit) return null;
    const box = attacker.attackBox();
    if (!box) return null;
    const move = MOVES[attacker.attack];
    if (!boxHitsBody(box, target)) return null;
    attacker.attackHasHit = true;

    // A sweep is low: only a crouch-block stops it. Other moves are stopped
    // by any block. Blocking chips 1 damage and builds a little meter.
    const blocked = target.blocking && (attacker.attack !== 'sweep' || target.lowBlock);
    const result = target.takeHit(move, blocked);
    attacker.gainMeter(move.meter);

    const hitX = box.x + (attacker.facing === 1 ? box.width : 0);
    const hitY = box.y + box.height / 2;
    if (result === 'blocked') {
      this.spark(hitX, hitY, '#bfe8ff', 8, 4);
      this.hitstop = Math.max(this.hitstop, 3);
      this.sounds.block();
      return 'blocked';
    }
    this.spark(hitX, hitY, attacker.def.accent, result === 'ko' ? 26 : 14, result === 'ko' ? 8 : 6);
    this.ring(hitX, hitY, attacker.def.primary);
    this.hitstop = Math.max(this.hitstop, move.damage >= 9 ? HITSTOP_HEAVY : HITSTOP_LIGHT);
    this.shake = Math.max(this.shake, result === 'ko' ? 14 : 7);
    if (result === 'ko') this.sounds.ko();
    else if (attacker.attack === 'kick' || attacker.attack === 'sweep') this.sounds.kick();
    else this.sounds.hit();
    return result;
  }

  /** Move projectiles and resolve their hits. Returns 'hit' | 'blocked' | 'ko' | null. */
  stepProjectiles(fighters) {
    let outcome = null;
    for (const p of this.projectiles) {
      p.x += p.vx;
      if (Math.random() < 0.5) {
        this.particles.push({
          x: p.x - p.vx * 0.5, y: p.y + (Math.random() - 0.5) * 10,
          vx: -p.vx * 0.1, vy: (Math.random() - 0.5) * 1.2,
          life: 10, maxLife: 10, color: p.color, size: 3, gravity: 0,
        });
      }
      const target = fighters[1 - p.owner];
      const left = target.x - target.width / 2;
      if (p.x > left - 4 && p.x < left + target.width + 4 && p.y > target.y - target.height && p.y < target.y) {
        const blocked = target.blocking;
        const result = target.takeHit({ damage: 12, push: 7, knockdown: false }, blocked, false);
        this.spark(p.x, p.y, p.color, result === 'blocked' ? 8 : 18, 7);
        this.hitstop = Math.max(this.hitstop, 6);
        this.shake = Math.max(this.shake, 8);
        if (result === 'ko') this.sounds.ko();
        else if (result === 'blocked') this.sounds.block();
        else this.sounds.hit();
        p.dead = true;
        outcome = result;
      }
      if (p.x < 40 || p.x > 1240) p.dead = true;
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    return outcome;
  }

  stepParticles() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.life -= 1;
      if (p.ring) p.size += 3.5;
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < 730);
    if (this.hitstop > 0) this.hitstop -= 1;
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.4) this.shake = 0;
  }

  reset() {
    this.projectiles = [];
    this.particles = [];
    this.hitstop = 0;
    this.shake = 0;
  }
}
