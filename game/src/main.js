// Ember Clash — the game loop, screens and round flow.
// One clear job: own the match state (title, intro, fight, round end,
// match end), step the fighters through combat, and hand each frame to the
// renderer. Rules live in fighter.js and combat.js; art in render.js.
import { FIGHTERS, FLOOR_Y, MAX_HP, ROUND_TIME, ROUNDS_TO_WIN, TIMING, VIEW } from './config.js';
import { Fighter } from './fighter.js';
import { Combat } from './combat.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Stage } from './stage.js';
import { Renderer } from './render.js';
import { Brain } from './ai.js';
import { makeRng } from './rng.js';
import { stageShot } from './shots.js';

export const SCREEN = {
  TITLE: 'title',
  FIGHT: 'fight',
  PAUSED: 'paused',
};

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input();
    this.input.attach(canvas);
    this.sounds = new SoundBank();
    this.stage = new Stage();
    this.renderer = new Renderer(this.ctx);
    this.combat = new Combat(this.sounds);
    this.fighters = [
      new Fighter(FIGHTERS[0], 0, 420),
      new Fighter(FIGHTERS[1], 1, 860),
    ];
    this.brains = [new Brain(makeRng((Math.random() * 1e9) | 0), 0.55), new Brain(makeRng((Math.random() * 1e9) | 0), 0.6)];
    this.screen = SCREEN.TITLE;
    this.vsCpu = true; // player 2 is the computer until 2 Players is picked
    this.mode = 'vs-cpu';
    this.autoBoth = false; // staged screenshots drive both fighters by brain
    this.wins = [0, 0];
    this.round = 1;
    this.timer = ROUND_TIME;
    this.phase = 'intro'; // intro | fight | roundEnd | matchEnd
    this.phaseT = 0;
    this.roundWinner = -1;
    this.koRound = false; // the round ended by a K.O. (not the clock)
    this.time = 0;
    this.paused = false;
    this.timeScale = 1;
    this.slowmoT = 0;
    this.flashT = 0;
    this.lastTs = 0;
    this.accumulator = 0;
    this.buttons = [];
    this.shotMode = new URLSearchParams(window.location.search).get('shot');
    window.__gameReady = false;
    window.__gameError = '';
    window.__shotReady = false;
  }

  resetMatch() {
    this.wins = [0, 0];
    this.round = 1;
    this.startRound();
  }

  startRound() {
    this.fighters[0].resetRound(420);
    this.fighters[1].resetRound(860);
    this.combat.reset();
    this.timer = ROUND_TIME;
    this.phase = 'intro';
    this.phaseT = 0;
    this.roundWinner = -1;
    this.timeScale = 1;
    this.slowmoT = 0;
  }

  endRound(winner) {
    this.roundWinner = winner;
    if (winner >= 0) this.wins[winner] += 1;
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.fighters[0].state = winner === 0 ? 'win' : this.fighters[0].state;
    this.fighters[1].state = winner === 1 ? 'win' : this.fighters[1].state;
    if (winner >= 0) {
      this.fighters[winner].state = 'win';
      this.fighters[winner].stateT = 0;
    }
  }

  endMatch() {
    this.phase = 'matchEnd';
    this.phaseT = 0;
  }

  /** One fixed 60fps step of the fight. */
  stepFight() {
    const [a, b] = this.fighters;
    if (this.phase === 'intro') {
      this.phaseT += 1;
      if (this.phaseT === 1) this.sounds.round();
      if (this.phaseT >= TIMING.intro) {
        this.phase = 'fight';
        this.phaseT = 0;
      }
      return;
    }
    if (this.phase === 'roundEnd') {
      this.phaseT += 1;
      a.step({ toward: false, away: false, jump: false, crouch: false, block: false, lowBlock: false, attacks: [] }, b);
      b.step({ toward: false, away: false, jump: false, crouch: false, block: false, lowBlock: false, attacks: [] }, a);
      this.combat.stepParticles();
      if (this.phaseT >= TIMING.roundEnd) {
        if (this.wins[0] >= ROUNDS_TO_WIN || this.wins[1] >= ROUNDS_TO_WIN) this.endMatch();
        else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }
    if (this.phase === 'matchEnd') {
      this.phaseT += 1;
      this.combat.stepParticles();
      return;
    }

    // Fight phase.
    this.phaseT += 1;
    this.timer -= 1 / 60;
    if (this.timer <= 0) {
      this.timer = 0;
      const winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
      if (winner === -1) {
        // A draw replays the round with no win awarded.
        this.phase = 'roundEnd';
        this.phaseT = 0;
        this.roundWinner = -1;
        this.koRound = false;
      } else {
        this.koRound = false; // the clock ended it, not a knockout
        this.endRound(winner);
      }
      return;
    }

    // Hitstop freezes the fighters but particles keep sparkling.
    if (this.combat.frozen) {
      this.combat.stepParticles();
      return;
    }

    const intents = [null, null];
    for (let i = 0; i < 2; i += 1) {
      const me = this.fighters[i];
      const foe = this.fighters[1 - i];
      const cpuDrives = this.autoBoth || (this.mode === 'vs-cpu' ? i === 1 : false);
      if (cpuDrives) {
        intents[i] = this.brains[i].decide(me, foe);
      } else {
        const raw = this.input.intent(i, me.facing);
        const pressed = this.input.attacks(i);
        for (const move of pressed) this.input.bufferAttack(i, move);
        intents[i] = { ...raw, attacks: this.input.takeBuffered(i) };
      }
    }
    a.step(intents[0], b);
    b.step(intents[1], a);

    // A special's startup finishing launches its projectile.
    for (let i = 0; i < 2; i += 1) {
      const f = this.fighters[i];
      if (f.state === 'attack' && f.attack === 'special' && f.stateT === 13 && !f.attackHasHit) {
        this.combat.launchProjectile(f);
        f.attackHasHit = true;
      }
    }

    const hitA = this.combat.resolveAttack(a, b);
    const hitB = this.combat.resolveAttack(b, a);
    const hitP = this.combat.stepProjectiles(this.fighters);
    const ko = hitA === 'ko' || hitB === 'ko' || hitP === 'ko';
    if (ko) {
      const winner = a.hp <= 0 ? 1 : 0;
      this.slowmoT = TIMING.koSlowmo;
      this.timeScale = 0.3;
      this.koRound = true;
      this.endRound(winner);
      return;
    }
    this.combat.stepParticles();
    if (this.slowmoT > 0) {
      this.slowmoT -= 1;
      if (this.slowmoT === 0) this.timeScale = 1;
    }
  }

  stepTitle() {
    // Idle fighters pose at the arena's edges, clear of the buttons and
    // the controls text, while the crowd sways behind them.
    this.fighters[0].x = 150;
    this.fighters[1].x = 1130;
    this.fighters[0].facing = 1;
    this.fighters[1].facing = -1;
    const [a, b] = this.fighters;
    a.stateT += 1;
    b.stateT += 1;
    const menu = this.input.menuKeys();
    const click = this.input.takeClick();
    if (menu.enter || menu.one) this.startGame('vs-cpu');
    if (menu.two) this.startGame('2p');
    if (click) {
      for (const btn of this.buttons) {
        if (click.x >= btn.x && click.x <= btn.x + btn.w && click.y >= btn.y && click.y <= btn.y + btn.h) {
          this.sounds.unlock();
          this.sounds.click();
          this.startGame(btn.mode);
          break;
        }
      }
    }
    if (menu.mute) this.sounds.muted = !this.sounds.muted;
  }

  startGame(mode) {
    this.mode = mode;
    this.vsCpu = mode === 'vs-cpu';
    this.screen = SCREEN.FIGHT;
    this.resetMatch();
  }

  step() {
    this.time += 1;
    this.stage.step();
    const menu = this.input.menuKeys();
    if (menu.pause && (this.screen === SCREEN.FIGHT || this.screen === SCREEN.PAUSED)) {
      this.paused = !this.paused;
      this.screen = this.paused ? SCREEN.PAUSED : SCREEN.FIGHT;
    }
    if (menu.mute) this.sounds.muted = !this.sounds.muted;
    if (this.screen === SCREEN.TITLE) this.stepTitle();
    else if (this.screen === SCREEN.FIGHT && !this.paused) this.stepFight();
    else if (this.screen === SCREEN.PAUSED && menu.rematch) {
      this.paused = false;
      this.screen = SCREEN.TITLE;
    }
    if (this.screen === SCREEN.FIGHT && this.phase === 'matchEnd' && (menu.rematch || menu.enter)) {
      this.screen = SCREEN.TITLE;
      this.startRound();
    }
    this.input.endFrame();
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    if (this.combat.shake > 0.4) {
      ctx.translate((Math.random() - 0.5) * this.combat.shake, (Math.random() - 0.5) * this.combat.shake);
    }
    this.stage.draw(ctx);
    for (const p of this.combat.projectiles) this.renderer.drawProjectile(ctx, p);
    for (const f of this.fighters) this.renderer.drawFighter(f, this.time);
    this.renderer.drawParticles(ctx, this.combat.particles);

    if (this.screen === SCREEN.TITLE) this.drawTitle(ctx);
    else {
      this.renderer.drawHud(ctx, this);
      if (this.phase === 'intro') {
        const n = Math.max(0, Math.ceil((TIMING.intro - this.phaseT) / 55));
        this.renderer.banner(ctx, `ROUND ${this.round}`, n > 0 ? `FIGHT in ${n}…` : 'FIGHT!', '#ffe9b0');
      } else if (this.phase === 'roundEnd') {
        if (this.roundWinner === -1) this.renderer.banner(ctx, 'DRAW', 'The round is replayed', '#ffffff');
        else if (this.koRound) this.renderer.banner(ctx, 'K.O.!', `${this.fighters[this.roundWinner].def.name} takes round ${this.round}`, '#ffd76a');
        else this.renderer.banner(ctx, 'TIME!', `${this.fighters[this.roundWinner].def.name} takes round ${this.round} on health`, '#ffe9b0');
      } else if (this.phase === 'matchEnd') {
        const w = this.wins[0] >= ROUNDS_TO_WIN ? 0 : 1;
        this.renderer.banner(ctx, `${this.fighters[w].def.name} WINS!`, 'Press R for a rematch — or click a mode below', '#ffd76a');
      } else if (this.paused || this.screen === SCREEN.PAUSED) {
        this.renderer.banner(ctx, 'PAUSED', 'P to resume · R for the title screen', '#ffffff');
      }
      this.renderer.footer(ctx, this.mode === 'vs-cpu'
        ? 'P1: A/D move · W jump · S crouch · F jab · G kick · H special (50 meter) · hold A to block · P pause · M mute'
        : 'P1: A/D/W/S + F/G/H · P2: Arrows + J/K/L · hold away to block · P pause · M mute');
    }
    ctx.restore();
  }

  drawTitle(ctx) {
    const { width } = VIEW;
    ctx.save();
    ctx.textAlign = 'center';
    // Title block.
    ctx.fillStyle = 'rgba(10, 4, 18, 0.62)';
    ctx.fillRect(0, 96, width, 250);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('T W O   F I G H T E R S  ·  O N E   C L I F F', width / 2, 140);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(255, 90, 42, 0.8)';
    ctx.shadowBlur = 26;
    ctx.fillText('EMBER CLASH', width / 2, 240);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Ember the Falcon  vs  Tide the Brawler  —  best of three rounds', width / 2, 286);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Jabs, kicks, sweeps, blocks and a meter-fed special — read your opponent, then break their guard.', width / 2, 320);

    // Mode buttons (mouse-clickable, keys 1 / 2).
    this.buttons = [
      { x: width / 2 - 320, y: 396, w: 290, h: 64, mode: 'vs-cpu', label: '1  ·  VS CPU' },
      { x: width / 2 + 30, y: 396, w: 290, h: 64, mode: '2p', label: '2  ·  2 PLAYERS' },
    ];
    for (const btn of this.buttons) {
      const hover = this.input.mouse.x >= btn.x && this.input.mouse.x <= btn.x + btn.w
        && this.input.mouse.y >= btn.y && this.input.mouse.y <= btn.y + btn.h;
      ctx.fillStyle = hover ? '#ff5a2a' : '#7a2d5e';
      ctx.beginPath();
      ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 10);
      ctx.fill();
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 10);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + 41);
    }

    // Controls, two columns.
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.textAlign = 'left';
    ctx.fillText('PLAYER 1 — EMBER', 300, 512);
    ctx.fillText('A / D move · W jump · S crouch', 300, 538);
    ctx.fillText('F jab · G kick · S+G sweep', 300, 564);
    ctx.fillText('H special (50 meter) · hold A to block', 300, 590);
    ctx.textAlign = 'right';
    ctx.fillText('PLAYER 2 — TIDE', 980, 512);
    ctx.fillText('← / → move · ↑ jump · ↓ crouch', 980, 538);
    ctx.fillText('J jab · K kick · ↓+K sweep', 980, 564);
    ctx.fillText('L special (50 meter) · hold ← to block', 980, 590);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,233,176,0.85)';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('Click a button or press 1 / 2 to fight · M mutes the sound', width / 2, 640);
    ctx.restore();
  }

  /** Run one animation frame; `dt` is real milliseconds since the last. */
  frame(ts) {
    if (!this.lastTs) this.lastTs = ts;
    let dt = ts - this.lastTs;
    this.lastTs = ts;
    if (dt > 250) dt = 250; // a tab that slept does not fast-forward the fight
    this.accumulator += dt * this.timeScale;
    const STEP_MS = 1000 / 60;
    let guard = 0;
    while (this.accumulator >= STEP_MS && guard < 5) {
      this.step();
      this.accumulator -= STEP_MS;
      guard += 1;
    }
    this.draw();
  }

  run() {
    // A staged screenshot (?shot=…) runs the fight forward off-screen and
    // freezes it; a normal load plays live.
    if (this.shotMode) {
      try {
        stageShot(this.shotMode, this);
        this.draw();
        window.__gameReady = true;
        window.__shotReady = true;
      } catch (err) {
        window.__gameError = String(err && err.message ? err.message : err);
      }
      return;
    }
    const loop = (ts) => {
      try {
        this.frame(ts);
        window.__gameReady = true;
      } catch (err) {
        window.__gameError = String(err && err.message ? err.message : err);
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
