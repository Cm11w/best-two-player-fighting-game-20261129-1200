// Ember Clash — staged screenshots (?shot=title|clash|block|ko).
// One clear job: play the real fight forward from a fresh match with a
// fixed seed and freeze it at a frame that shows the game at its best.
// Nothing here draws anything by hand: every pixel comes from the game.
import { makeRng } from './rng.js';
import { Brain } from './ai.js';

/** A brain that follows a fixed script instead of deciding freely. */
class ScriptedBrain {
  constructor(script) {
    this.script = script; // (me, foe) => intent
  }

  decide(me, foe) {
    return this.script(me, foe);
  }
}

function idleIntent() {
  return { toward: false, away: false, jump: false, crouch: false, block: false, lowBlock: false, attacks: [] };
}

/** Step the fight `n` times, or until `stop(game)` is true. */
function runSteps(game, n, stop) {
  for (let i = 0; i < n; i += 1) {
    game.stepFight();
    if (stop && stop(game)) return true;
  }
  return false;
}

/** Both fighters driven by brains, with the game's own seeded randomness. */
function autopilotMatch(game, seed) {
  game.autoBoth = true;
  game.brains = [new Brain(makeRng(seed), 0.7), new Brain(makeRng(seed + 7), 0.6)];
}

/**
 * Stage the named scene on `game` and leave it frozen on the frame to
 * photograph. `seed` is fixed per scene so the same shot always matches.
 */
export function stageShot(name, game) {
  const seed = 20261129;
  if (name === 'title') {
    for (let i = 0; i < 90; i += 1) game.step();
    return;
  }

  game.startGame('vs-cpu');
  autopilotMatch(game, seed);

  if (name === 'block') {
    // Four seconds of open fighting first, so the round is visibly under
    // way, then P1 walks in and kicks while P2 holds its guard. Freeze on
    // the block spark.
    runSteps(game, 60 * 4);
    game.brains[0] = new ScriptedBrain((me, foe) => {
      const intent = idleIntent();
      const dist = Math.abs(me.x - foe.x);
      if (me.busy) return intent;
      if (dist > 90) intent.toward = true;
      else intent.attacks.push('kick');
      return intent;
    });
    game.brains[1] = new ScriptedBrain((me, foe) => {
      const intent = idleIntent();
      if (Math.abs(me.x - foe.x) < 200) intent.block = true;
      else intent.toward = true;
      return intent;
    });
    runSteps(game, 1200, (g) => g.combat.particles.length > 6 && g.fighters[1].blocking);
    runSteps(game, 2);
    return;
  }

  if (name === 'ko') {
    // A short, one-sided round: Tide starts hurt and Ember presses.
    game.fighters[1].hp = 16;
    game.brains[0] = new Brain(makeRng(seed), 0.95);
    game.brains[1] = new ScriptedBrain((me) => {
      const intent = idleIntent();
      if (me.busy) return intent;
      intent.block = Math.random() < 0.3;
      return intent;
    });
    runSteps(game, 60 * 120, (g) => g.phase === 'roundEnd');
    runSteps(game, 45); // let the K.O. banner and the winner's pose settle
    return;
  }

  // Default: 'clash' — the cover. A real mid-fight exchange, frozen just as
  // Ember's special connects with Tide's guard.
  runSteps(game, 60 * 7);
  game.fighters[0].meter = 100;
  game.brains[0] = new ScriptedBrain((me, foe) => {
    const intent = idleIntent();
    const dist = Math.abs(me.x - foe.x);
    if (me.busy) return intent;
    if (me.meter >= 50 && dist > 120 && dist < 420) {
      intent.attacks.push('special');
      return intent;
    }
    if (dist > 110) intent.toward = true;
    else intent.attacks.push('kick');
    return intent;
  });
  runSteps(game, 60 * 4, (g) => g.combat.projectiles.length > 0);
  if (game.combat.projectiles.length === 0) {
    // The scripted throw never came out: throw it by hand and let the
    // simulation carry the bolt the rest of the way.
    const ember = game.fighters[0];
    if (!ember.busy) ember.startAttack('special');
    runSteps(game, 14, (g) => g.combat.projectiles.length > 0);
  }
  runSteps(game, 60 * 2, (g) => g.combat.projectiles.length === 0 && g.combat.particles.length > 4);
  runSteps(game, 2);
}
