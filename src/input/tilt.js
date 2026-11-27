// Optional tilt-to-walk (settings). Only ever produces LEFT/RIGHT (+RUN when tilted far);
// elevator ▲▼, fire and jump stay on the buttons. Angle = (gamma - calibrated level) * sensitivity.
import { BTN } from '../sim/input.js';

export const TILT_DEADZONE_DEG = 8;
export const TILT_RUN_DEG = 20;
const clampSens = (s) => Math.min(2, Math.max(0.5, Number.isFinite(s) ? s : 1));

export function createTilt({ sensitivity = 1, level = 0 } = {}) {
  let gamma = null;
  const t = {
    sensitivity: clampSens(sensitivity),
    level,
    enabled: true,
    onOrientation(g) { gamma = Number.isFinite(g) ? g : null; },
    calibrate() { if (gamma !== null) t.level = gamma; },
    setSensitivity(s) { t.sensitivity = clampSens(s); },
    cmd() {
      if (!t.enabled || gamma === null) return 0;
      const a = (gamma - t.level) * t.sensitivity;
      if (Math.abs(a) <= TILT_DEADZONE_DEG) return 0;
      return (a > 0 ? BTN.RIGHT : BTN.LEFT) | (Math.abs(a) >= TILT_RUN_DEG ? BTN.RUN : 0);
    },
  };
  return t;
}
