// Ember Clash — the computer opponent and the screenshot autopilot.
// One clear job: decide what a fighter does when no human drives it.
// The same brain drives both fighters for staged screenshots and drives
// player 2 in VS CPU mode; live play seeds it from the clock, screenshots
// from a fixed seed, so a staged frame is always the same frame.
import { MOVES } from './config.js';
import { pickWeighted } from './rng.js';

export class Brain {
  constructor(rng, aggression = 0.6) {
    this.rng = rng;
    this.aggression = aggression;
    this.cooldown = 0; // frames before the next decision
    this.plan = null; // {move} queued for the next free frame
  }

  /** An intent shaped like input.js's, for fighter `me` against `foe`. */
  decide(me, foe) {
    const dist = Math.abs(me.x - foe.x);
    const facing = me.x < foe.x ? 1 : -1;
    const intent = { toward: false, away: false, jump: false, crouch: false, block: false, lowBlock: false, attacks: [] };
    if (this.cooldown > 0) {
      this.cooldown -= 1;
      return intent;
    }
    if (me.busy) return intent;

    // The foe is winding up a kick: sometimes hold block, sometimes jump away.
    const foeAttack = foe.state === 'attack' && foe.attack && foe.stateT < MOVES[foe.attack].startup;
    if (foeAttack && dist < 140 && this.rng() < 0.45) {
      intent.block = true;
      if (foe.attack === 'sweep') intent.lowBlock = true;
      this.cooldown = 14 + Math.floor(this.rng() * 14);
      return intent;
    }

    // Far away: walk in, or throw a special when the meter is full. Walking
    // sets no cooldown, so the approach is continuous instead of stuttering.
    if (dist > 260) {
      if (me.meter >= 50 && this.rng() < 0.35) {
        intent.attacks.push('special');
        this.cooldown = 30;
        return intent;
      }
      intent.toward = true;
      if (this.rng() < 0.06) intent.jump = true;
      this.cooldown = 0;
      return intent;
    }

    // In range: pick a move by distance — jab up close, kick at mid range,
    // sweep when the foe blocks high, special when loaded. A kick only
    // connects inside ~117px, so the fighter walks in to 110 before
    // swinging: attacking from the edge would whiff forever by a pixel.
    if (dist <= 110) {
      const options = [
        { move: 'jab', weight: dist < 80 ? 4 : 1.5 },
        { move: 'kick', weight: dist >= 70 ? 4 : 1.5 },
        { move: 'sweep', weight: foe.blocking ? 3 : 1 },
        { move: 'special', weight: me.meter >= 50 ? 2.5 : 0 },
      ].filter((o) => o.weight > 0);
      const choice = pickWeighted(this.rng, options);
      intent.attacks.push(choice.move);
      // A beat between attacks, so the computer presses but never shreds a
      // player who stands still: 26-56 frames at mid aggression.
      this.cooldown = 26 + Math.floor(this.rng() * 30 * (1.4 - this.aggression));
      return intent;
    }

    // Too far to hit: close the distance, without a pause between steps.
    intent.toward = true;
    this.cooldown = 0;
    return intent;
  }
}
