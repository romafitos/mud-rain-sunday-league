// rng.js — seeded RNG, the ONLY randomness source in the game.
// Every random choice (weather shifts, AI mistakes, crowd chants, kickoff
// coin toss) flows through here so a fixed seed replays identically.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A small RNG object with the helpers the game needs. One instance lives on
// the match state; screenshots use a fixed seed so they never change.
export function createRng(seed) {
  const next = mulberry32(seed);
  return {
    seed,
    next,
    // Float in [min, max).
    range(min, max) { return min + next() * (max - min); },
    // Integer in [min, max] inclusive.
    int(min, max) { return min + Math.floor(next() * (max - min + 1)); },
    // True with probability p.
    chance(p) { return next() < p; },
    // Pick one element of an array.
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    // Pick with weights: items are [value, weight].
    weighted(pairs) {
      let total = 0;
      for (const [, w] of pairs) total += w;
      let roll = next() * total;
      for (const [v, w] of pairs) { roll -= w; if (roll <= 0) return v; }
      return pairs[pairs.length - 1][0];
    },
    // Fisher-Yates shuffle, returns a new array.
    shuffle(arr) {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const t = out[i]; out[i] = out[j]; out[j] = t;
      }
      return out;
    },
    // Gaussian-ish jitter in [-1, 1] (sum of two uniforms).
    jitter() { return (next() + next() - 1); },
  };
}

// Hash a string into a 32-bit seed (for club / weather seeds).
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
