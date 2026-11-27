// Letterbox the logical 1080x1920 screen inside any real screen; convert pointer coords.
export const LOGICAL_W = 1080;
export const LOGICAL_H = 1920;

export function createViewport(screenW, screenH) {
  const scale = Math.min(screenW / LOGICAL_W, screenH / LOGICAL_H);
  const offsetX = (screenW - LOGICAL_W * scale) / 2;
  const offsetY = (screenH - LOGICAL_H * scale) / 2;
  return {
    screenW, screenH, scale, offsetX, offsetY,
    toLogical: (px, py) => ({ x: (px - offsetX) / scale, y: (py - offsetY) / scale }),
    toScreen: (x, y) => ({ x: offsetX + x * scale, y: offsetY + y * scale }),
  };
}
