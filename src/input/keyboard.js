// Arrows = directions, Space = JUMP, X = FIRE. Losing focus releases everything.
import { BTN } from '../sim/input.js';

const KEYS = { ArrowLeft: BTN.LEFT, ArrowRight: BTN.RIGHT, ArrowUp: BTN.UP, ArrowDown: BTN.DOWN, Space: BTN.JUMP, KeyX: BTN.FIRE };

export function createKeyboard(target) {
  const held = new Set();
  target.addEventListener('keydown', (e) => { if (KEYS[e.code]) { held.add(e.code); e.preventDefault(); } });
  target.addEventListener('keyup', (e) => { if (KEYS[e.code]) { held.delete(e.code); e.preventDefault(); } });
  target.addEventListener('blur', () => held.clear());
  return {
    reset: () => held.clear(),
    cmd() { let c = 0; for (const k of held) c |= KEYS[k]; return c; },
  };
}
