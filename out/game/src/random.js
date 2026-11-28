// A small seeded random number generator (mulberry32), plus the little helpers world generation
// leans on. The same seed gives the same world and the same staged screenshots.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max], tolerant of reversed or fractional bounds. */
export function intBetween(random, min, max) {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  if (hi < lo) return lo;
  return lo + Math.floor(random() * (hi - lo + 1));
}

/** One element of a list (undefined for an empty list). */
export function pick(random, list) {
  return list.length ? list[Math.floor(random() * list.length)] : undefined;
}

/** A weighted coin: true `p` of the time, p in [0, 1]. */
export function chance(random, p) {
  return random() < p;
}
