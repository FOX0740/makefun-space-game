// A tiny seeded random generator (mulberry32) plus the few helpers the world
// builder needs. Every random choice in the game comes from a seed, so the
// same seed always builds the same Reach and the same screenshot.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from the generator. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer in [min, max] from the generator. */
export function intRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One item from an array, picked by the generator. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
