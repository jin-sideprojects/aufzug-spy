// Scripted demo player for recordings: a policy world -> cmd, so the run is an input
// stream like a ghost. Shows: boarding, stopping between floors (no exit), precise stop,
// stepping out, a jump and a duck, boarding the auto elevator, riding it to floor 0.
import { BTN } from '../sim/input.js';
import { alignedFloor } from '../sim/elevator.js';

export function createDemoPolicy() {
  let phase = 'toA', wait = 0;
  const A = (w) => w.elevators[0], B = (w) => w.elevators[1];
  const next = (p, n = 0) => { phase = p; wait = n; };
  return {
    get phase() { return phase; },
    cmd(w) {
      const p = w.player;
      switch (phase) {
        case 'toA': if (wait++ < 30) return 0; if (p.state === 'ride') next('down1'); return BTN.RIGHT;
        case 'down1': if (A(w).y <= 4.55 && A(w).vy < 0) { next('between', 70); return 0; } return BTN.DOWN;
        case 'between': if (wait-- > 40) return 0; if (wait > 0) return BTN.RIGHT;   // tries to get out between floors: nothing happens
          next('down3'); return 0;
        case 'down3': if (A(w).y <= 3.1) { next('waitOpen'); return 0; } return BTN.DOWN;
        case 'waitOpen': if (A(w).doors === 'open') next('out'); return 0;
        case 'out': if (p.state !== 'ride' && p.x > 420) { next('jump', 40); } return BTN.RIGHT;
        case 'jump': wait--; if (wait === 39) return BTN.JUMP | BTN.RIGHT; if (wait > 0) return BTN.RIGHT; next('duck', 40); return 0;
        case 'duck': if (wait-- > 0) return BTN.DOWN; next('toB'); return 0;
        case 'toB': if (p.x < 700) return BTN.RIGHT; next('waitB'); return 0;   // stop at the doorway
        case 'waitB': if (p.state === 'ride') { next('rideB'); return 0; }
          return alignedFloor(B(w)) === 3 && B(w).doors !== 'closed' ? BTN.RIGHT : 0;
        case 'rideB': if (alignedFloor(B(w)) === 0 && B(w).doors === 'open') next('toExit'); return 0;
        case 'toExit': if (p.x >= 1035) next('done', 45); return BTN.RIGHT;
        case 'done': if (wait-- <= 0) next('end'); return 0;
        default: return 0;
      }
    },
  };
}
