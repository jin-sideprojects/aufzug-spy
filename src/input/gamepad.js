// Bluetooth/USB gamepads (standard mapping): D-pad or left stick → directions,
// A = JUMP, B or X = FIRE. getPads() is navigator.getGamepads (injectable for tests).
import { BTN } from '../sim/input.js';

export const DEADZONE = 0.35;
const BUTTONS = [[12, BTN.UP], [13, BTN.DOWN], [14, BTN.LEFT], [15, BTN.RIGHT], [0, BTN.JUMP], [1, BTN.FIRE], [2, BTN.FIRE]];

export function createGamepad(getPads) {
  return {
    cmd() {
      let pads;
      try { pads = getPads() || []; } catch { return 0; }
      let c = 0;
      for (const p of pads) {
        if (!p || !p.connected) continue;
        const [ax = 0, ay = 0] = p.axes || [];
        if (ax > DEADZONE) c |= BTN.RIGHT; else if (ax < -DEADZONE) c |= BTN.LEFT;
        if (ay > DEADZONE) c |= BTN.DOWN; else if (ay < -DEADZONE) c |= BTN.UP;
        for (const [i, bit] of BUTTONS) if (p.buttons?.[i]?.pressed) c |= bit;
      }
      return c;
    },
  };
}
