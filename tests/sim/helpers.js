import { createRng } from '../../src/sim/rng.js';
import { createWorld, step, worldHash } from '../../src/sim/world.js';

// random command stream from its own seeded rng (bits 0..5)
export function randomCmds(n, seed) {
  const r = createRng(seed);
  return Array.from({ length: n }, () => r.int(0, 63));
}
export function run(def, seed, cmds) {
  const w = createWorld(def, seed);
  for (const c of cmds) step(w, c);
  return worldHash(w);
}
