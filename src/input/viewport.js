// Letterbox the logical 1080x1920 screen inside the real screen, staying out of the safe-area
// insets (notch, home indicator, gesture bar); convert pointer coords both ways.
export const LOGICAL_W = 1080;
export const LOGICAL_H = 1920;
const ZERO = { top: 0, right: 0, bottom: 0, left: 0 };

export function createViewport(screenW, screenH, insets = ZERO) {
  const i = { ...ZERO, ...insets };
  const w = Math.max(1, screenW - i.left - i.right), h = Math.max(1, screenH - i.top - i.bottom);
  const scale = Math.min(w / LOGICAL_W, h / LOGICAL_H);
  const offsetX = i.left + (w - LOGICAL_W * scale) / 2;
  const offsetY = i.top + (h - LOGICAL_H * scale) / 2;
  return {
    screenW, screenH, scale, offsetX, offsetY, insets: i,
    toLogical: (px, py) => ({ x: (px - offsetX) / scale, y: (py - offsetY) / scale }),
    toScreen: (x, y) => ({ x: offsetX + x * scale, y: offsetY + y * scale }),
  };
}

// getStyle() returns the computed style of an element padded with env(safe-area-inset-*)
export function readSafeInsets(getStyle) {
  try {
    const s = getStyle(), n = (v) => parseFloat(v) || 0;
    return { top: n(s.paddingTop), right: n(s.paddingRight), bottom: n(s.paddingBottom), left: n(s.paddingLeft) };
  } catch { return { ...ZERO }; }
}
