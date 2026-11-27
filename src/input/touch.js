// On-screen buttons. Each pointer (finger) holds at most one button: the one under it now.
// Sliding off a button releases it; sliding onto another presses that one. Coords are logical.
import { BTN } from '../sim/input.js';

export function createTouchPad(initialLayout) {
  let layout = initialLayout;
  const pointers = new Map(); // id -> bit
  const hit = (x, y) => {
    let best = 0, bestD = Infinity;
    for (const [name, b] of Object.entries(layout)) {
      const d = Math.hypot(x - b.x, y - b.y);
      if (d <= b.r && d < bestD) { best = BTN[name]; bestD = d; }
    }
    return best;
  };
  return {
    onPointer(type, id, x, y) {
      if (type === 'down') pointers.set(id, hit(x, y));
      else if (type === 'move') { if (pointers.has(id)) pointers.set(id, hit(x, y)); }
      else pointers.delete(id); // up | cancel
    },
    reset() { pointers.clear(); },
    setLayout(l) { layout = l; pointers.clear(); },
    get layout() { return layout; },
    cmd() { let c = 0; for (const b of pointers.values()) c |= b; return c; },
    pressed: (name) => { for (const b of pointers.values()) if (b === BTN[name]) return true; return false; },
  };
}
