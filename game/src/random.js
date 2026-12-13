// Seeded RNG (mulberry32) so ?seed=N replays the same battle and the
// screenshot scenes are deterministic. Combat rolls all draw from this stream.

export function createRandom(seed) {
  let a = (seed | 0) || 1;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [lo, hi] inclusive, drawn from the seeded stream. */
export function rollInt(random, lo, hi) {
  return lo + Math.floor(random() * (hi - lo + 1));
}

/** True with the given percentage chance (0-100). */
export function rollChance(random, percent) {
  return random() * 100 < percent;
}
