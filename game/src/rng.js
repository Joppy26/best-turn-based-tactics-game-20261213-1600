// Seeded RNG (mulberry32). Every random decision in a battle — hit rolls, criticals,
// level-up growths, enemy tie-breaks — draws from one stream, so a battle is fully
// reproducible from its seed (?seed= in the URL). Terrain decoration uses a separate
// coordinate hash so the map always looks the same regardless of the battle seed.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    // Inclusive integer in [lo, hi].
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    // True with probability p (0..1).
    chance(p) { return next() < p; },
    pick(list) { return list[Math.floor(next() * list.length)]; },
  };
}

// Stable per-tile hash in [0,1) for decoration placement. Independent of battle seed.
export function tileHash(x, y, salt = 0) {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
