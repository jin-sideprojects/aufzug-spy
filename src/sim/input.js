// Input command = bitwise OR of these flags; one integer per tick.
export const BTN = { LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, FIRE: 16, JUMP: 32, RUN: 64 }; // RUN: tilt far / Shift
export const has = (cmd, bit) => (cmd & bit) !== 0;
export function dirX(cmd) { return (has(cmd, BTN.RIGHT) ? 1 : 0) - (has(cmd, BTN.LEFT) ? 1 : 0); }
export function dirY(cmd) { return (has(cmd, BTN.UP) ? 1 : 0) - (has(cmd, BTN.DOWN) ? 1 : 0); }
