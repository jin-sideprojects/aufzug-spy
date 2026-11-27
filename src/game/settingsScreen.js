// Settings screen model: button rectangles (logical px, inside the game area) and a pure
// reducer. The screen itself is drawn by render/view.js drawScene('settings', ...).
export const DEFAULT_SETTINGS = { tilt: false, tiltSensitivity: 1, theme: 'dark', controlsSide: 'left', muted: false };
export const SETTINGS_ENTRY = { x: 340, y: 1180, w: 400, h: 110 };   // "Settings" button on the title screen
export const SETTINGS_LAYOUT = {
  tiltToggle: { x: 140, y: 320, w: 800, h: 120 },
  sensDown: { x: 140, y: 500, w: 240, h: 120 },
  sensUp: { x: 700, y: 500, w: 240, h: 120 },
  calibrate: { x: 140, y: 680, w: 800, h: 120 },
  theme: { x: 140, y: 860, w: 800, h: 120 },
  controlsSide: { x: 140, y: 1040, w: 800, h: 120 },
  muteToggle: { x: 140, y: 1190, w: 800, h: 100 },
  back: { x: 140, y: 1320, w: 800, h: 110 },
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
    case 'controlsSide': return { ...s, controlsSide: s.controlsSide === 'right' ? 'left' : 'right' };
    case 'muteToggle': return { ...s, muted: !s.muted };
    default: return s;                     // calibrate / back are handled by the caller
  }
}
