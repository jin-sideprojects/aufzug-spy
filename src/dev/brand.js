// App icon and splash artwork, drawn with the game's own rig and theme (tools/make-icons.mjs
// renders ?icon=1 / ?splash=1 to PNGs). No text in the icon; the splash uses en.json.
import { drawHeroFace, drawStickman } from '../render/stickman.js';
import { drawFloppy } from '../render/view.js';
import { getTheme } from '../render/theme.js';
import { t } from '../i18n/index.js';

export function drawIcon(g, size) {
  const T = getTheme(), c = size / 2;
  g.fillStyle = T.letterbox; g.fillRect(0, 0, size, size);
  g.fillStyle = T.city.sky[1]; g.beginPath(); g.arc(c, c, size * 0.46, 0, Math.PI * 2); g.fill();
  g.strokeStyle = T.trimLine; g.lineWidth = size * 0.025; g.beginPath(); g.arc(c, c, size * 0.46, 0, Math.PI * 2); g.stroke();
  drawHeroFace(g, c, c + size * 0.05, size * 0.24);
  drawFloppy(g, T, c + size * 0.26, c + size * 0.26, size * 0.18);
}

export function drawSplash(g, w, h) {
  const T = getTheme();
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, T.city.sky[0]); sky.addColorStop(1, T.city.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  drawStickman(g, { action: 'shoot', phase: 0.6, facing: 1 }, { x: w / 2 - 60, y: h * 0.52, scale: 1.6, role: 'hero' });
  drawFloppy(g, T, w / 2 + 170, h * 0.36, 70);
  g.fillStyle = T.banner.text; g.font = `900 78px ${T.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(t('title.name'), w / 2, h * 0.62);
}
