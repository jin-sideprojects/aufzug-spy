// Settings screen model: button rectangles (logical px, inside the game area) and a pure
// reducer. The screen itself is drawn by render/view.js drawScene('settings', ...).
export const DEFAULT_SETTINGS = { tilt: false, tiltSensitivity: 1, theme: 'dark' };
export const SETTINGS_ENTRY = { x: 340, y: 1180, w: 400, h: 110 };   // "Settings" button on the title screen
export const SETTINGS_LAYOUT = {
  tiltToggle: { x: 140, y: 380, w: 800, h: 130 },
  sensDown: { x: 140, y: 600, w: 240, h: 130 },
  sensUp: { x: 700, y: 600, w: 240, h: 130 },
  calibrate: { x: 140, y: 820, w: 800, h: 130 },
  theme: { x: 140, y: 1040, w: 800, h: 130 },
  back: { x: 140, y: 1250, w: 800, h: 120 },
};

const inside = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
export const inEntry = (x, y) => inside(SETTINGS_ENTRY, x, y);
export function settingsHit(x, y) {
  for (const [name, r] of Object.entries(SETTINGS_LAYOUT)) if (inside(r, x, y)) return name;
  return null;
}

export function applySettingsAction(s, action) {
  const sens = s.tiltSensitivity ?? 1;
  switch (action) {
    case 'tiltToggle': return { ...s, tilt: !s.tilt };
    case 'sensUp': return { ...s, tiltSensitivity: Math.min(2, sens + 0.25) };
    case 'sensDown': return { ...s, tiltSensitivity: Math.max(0.5, sens - 0.25) };
    case 'theme': return { ...s, theme: s.theme === 'light' ? 'dark' : 'light' };
    default: return s;                     // calibrate / back are handled by the caller
  }
}
