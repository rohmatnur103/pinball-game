// rng.js -- a small seeded random generator (mulberry32) so staged
// screenshots and attract-mode sparkle are reproducible from a seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A deterministic shuffle-free picker: returns `count` values in [0, 1).
export function seededValues(seed, count) {
  const next = mulberry32(seed);
  const out = [];
  for (let i = 0; i < count; i += 1) out.push(next());
  return out;
}
