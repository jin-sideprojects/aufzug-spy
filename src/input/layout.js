// On-screen button layout in logical px (bottom 25% = y 1440..1920).
// Left: cross pad ◀ ▶ ▲ ▼. Right: FIRE (big) and JUMP.
export const CONTROLS_TOP = 1440;
export const BUTTON_LAYOUT = {
  LEFT: { x: 120, y: 1690, r: 92 },
  RIGHT: { x: 400, y: 1690, r: 92 },
  UP: { x: 260, y: 1555, r: 92 },
  DOWN: { x: 260, y: 1825, r: 92 },
  FIRE: { x: 800, y: 1745, r: 112 },
  JUMP: { x: 970, y: 1575, r: 92 },
};

// 'left' = move pad on the left (default). 'right' = mirror: move pad right, fire/jump left.
export function buttonLayout(side = 'left') {
  if (side !== 'right') return BUTTON_LAYOUT;
  const m = Object.fromEntries(Object.entries(BUTTON_LAYOUT).map(([k, b]) => [k, { ...b, x: 1080 - b.x }]));
  [m.LEFT, m.RIGHT] = [m.RIGHT, m.LEFT];            // keep ◀ on the left of ▶
  return m;
}
