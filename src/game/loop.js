// Fixed-step accumulator (60 Hz). At most MAX_CATCHUP_TICKS per feed; any larger
// backlog is dropped, so a stalled tab or a slow frame never teleports the world.
import { TICK_HZ } from '../sim/constants.js';

export const MAX_CATCHUP_TICKS = 5;
const STEP_MS = 1000 / TICK_HZ;

export function createLoop({ onTick, onDraw }) {
  let last = null, acc = 0, paused = false;
  return {
    get paused() { return paused; },
    pause() { paused = true; },
    resume() { paused = false; last = null; acc = 0; },
    feed(now) {
      if (paused) { onDraw?.(0); return; }
      if (last === null) { last = now; onDraw?.(0); return; }
      acc += Math.max(0, now - last);
      last = now;
      let n = 0;
      while (acc >= STEP_MS && n < MAX_CATCHUP_TICKS) { onTick(); acc -= STEP_MS; n++; }
      if (acc >= STEP_MS) acc = 0;
      onDraw?.(acc / STEP_MS);
    },
  };
}
