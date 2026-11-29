// Ember Clash — a tiny seeded random generator (mulberry32).
// One clear job: every random choice the game makes goes through here, so a
// staged screenshot with a fixed seed always draws the same frame.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one entry of `items`, weighted by `weight` (default 1). */
export function pickWeighted(rng, items) {
  let total = 0;
  for (const item of items) total += item.weight ?? 1;
  let roll = rng() * total;
  for (const item of items) {
    roll -= item.weight ?? 1;
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}
