// Elimination effect: the figure breaks into 12-20 grey blocks that burst, fall and fade.
// No blood, only grey. Seeded → the same death always looks the same (replays, ghosts).
import { createRng } from '../sim/rng.js';
import { getTheme } from './theme.js';

export const SHATTER_SECONDS = 0.8;
const G = 1800;                          // px/s²

export function createShatter(x, y, seed, palette = getTheme().dead.blocks) {
  const r = createRng(seed);
  const n = r.int(12, 20);
  const init = Array.from({ length: n }, () => {
    const color = palette[r.int(0, palette.length - 1)], size = 10 + r.next() * 12;   // start inside the body, above the floor line
    return { x: x + (r.next() - 0.5) * 40, y: y - size / 2 - r.next() * 170, vx: (r.next() - 0.5) * 520, vy: -180 - r.next() * 420, vr: (r.next() - 0.5) * 14, rot: 0, size, color };
  });
  // pure: block states at time t (s); they land on the floor line y and fade in the second half
  const at = (t) => init.map((b) => ({
    x: b.x + b.vx * t,
    y: Math.min(y - b.size / 2, b.y + b.vy * t + 0.5 * G * t * t),
    rot: b.vr * t + 0,                   // + 0 turns -0 into 0
    size: b.size,
    color: b.color,
    alpha: t <= SHATTER_SECONDS / 2 ? 1 : Math.max(0, 1 - (t - SHATTER_SECONDS / 2) / (SHATTER_SECONDS / 2)),
  }));
  const s = {
    blocks: init.map(({ x: bx, y: by, vx, vy, rot, size, color }) => ({ x: bx, y: by, vx, vy, rot, size, color })),
    t: 0,
    done: false,
    at,
    step(dt) {
      s.t += dt;
      at(s.t).forEach((b, i) => Object.assign(s.blocks[i], { x: b.x, y: b.y, rot: b.rot }));
      s.done = s.t >= SHATTER_SECONDS;
    },
  };
  return s;
}
