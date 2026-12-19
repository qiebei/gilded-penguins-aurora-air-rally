// Seeded pseudo-random numbers (mulberry32) so ?seed=N rebuilds the same courses, rivals and
// particle bursts every time, plus a stateless integer hash for per-object decoration.

/** A generator of floats in [0, 1) from a 32-bit seed, with range helpers attached. */
export function createRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => lo + Math.floor((hi - lo + 1) * next());
  next.sign = () => (next() < 0.5 ? -1 : 1);
  return next;
}

/** A repeatable value in [0, 1) for an integer key: decoration that must not shift with the rng. */
export function hash01(n) {
  let x = Math.imul((n | 0) ^ 0x27d4eb2d, 0x165667b1);
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
