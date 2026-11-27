// Menu / overlay UI pieces drawn on top of the game: text fitting, panel buttons, pause button and
// pause overlay, stage select, daily challenge card and leaderboard, first-stage hints.
// Render only: everything is drawn from plain view models; colours come from theme.ui, words from en.json.
import { t } from '../i18n/index.js';

// Shrink the font until `text` fits in maxW (never below min). Returns the size used; g.font is set.
export function fitFont(g, T, text, maxW, size, min = 18, weight = 900) {
  g.font = `${weight} ${size}px ${T.font}`;
  const w = g.measureText(String(text)).width;
  if (w <= maxW) return size;
  const s = Math.max(min, Math.floor((size * maxW) / w));
  g.font = `${weight} ${s}px ${T.font}`;
  return s;
}

// text that never leaves its box: fitted font + fillText maxWidth
export function fitText(g, T, text, x, y, maxW, size, color, align = 'center', min = 18) {
  fitFont(g, T, text, maxW, size, min);
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(String(text), x, y, maxW);
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}

function glow(g, T, color) { if (T.glow.neon > 0) { g.shadowBlur = T.glow.neon; g.shadowColor = color; } }

// neon panel button; opts: { size, pressed, primary }
export function drawButton(g, T, r, label, opts = {}) {
  const on = !!opts.pressed, U = T.ui;
  g.save();
  roundRect(g, r.x, r.y, r.w, r.h, Math.min(22, r.h / 3));
  g.fillStyle = on ? U.btnOnFill : opts.primary ? U.btnPrimary : U.btnFill; g.fill();
  if (on || opts.primary) glow(g, T, on ? U.btnOnEdge : U.edge);
  g.strokeStyle = on ? U.btnOnEdge : opts.primary ? U.edge : U.btnEdge; g.lineWidth = on ? 6 : 4; g.stroke();
  g.restore();
  fitText(g, T, label, r.x + r.w / 2, r.y + r.h / 2, r.w - 32, opts.size ?? 40, U.text);
}


// ---- pause ---------------------------------------------------------------------------------------
// Pause button: centred at the top of the pad area, clear of every pad button on both sides, and
// clear of the HUD and mission chips above.
export const PAUSE_BUTTON = { x: 540, y: 1500, r: 42 };

export function drawPauseButton(g, T, pressed) {
  const b = PAUSE_BUTTON;
  g.save();
  g.strokeStyle = pressed ? T.controls.onStroke : T.controls.stroke; g.lineWidth = pressed ? 6 : 4;
  if (pressed) glow(g, T, T.controls.onStroke);
  g.beginPath(); g.arc(b.x, b.y, b.r - 3, 0, Math.PI * 2); g.stroke();
  g.restore();
  g.fillStyle = pressed ? T.controls.onFill : T.controls.fill; g.beginPath(); g.arc(b.x, b.y, b.r - 9, 0, Math.PI * 2); g.fill();
  for (const dx of [-11, 5]) { g.fillStyle = T.controls.icon; g.fillRect(b.x + dx, b.y - 16, 7, 32); }
}

const PAUSE_CARD = { x: 150, y: 380, w: 780, h: 800 };
const pauseBtn = (i) => ({ x: PAUSE_CARD.x + 70, y: PAUSE_CARD.y + 250 + i * 130, w: PAUSE_CARD.w - 140, h: 106 });
export const PAUSE_LAYOUT = { card: PAUSE_CARD, buttons: { resume: pauseBtn(0), restart: pauseBtn(1), settings: pauseBtn(2), title: pauseBtn(3) } };

// model: { stage: number|null, selected: 'resume'|'restart'|'settings'|'title'|null }
export function drawPauseOverlay(g, T, model = {}) {
  const U = T.ui, c = PAUSE_CARD;
  g.fillStyle = U.scrim; g.fillRect(0, 0, 1080, 1920);
  g.save(); roundRect(g, c.x, c.y, c.w, c.h, 34); g.fillStyle = U.panel; g.fill(); glow(g, T, U.edge); g.strokeStyle = U.edge; g.lineWidth = 4; g.stroke(); g.restore();
  // two bars motif + title
  for (const dx of [-60, -36]) { g.fillStyle = U.edge; g.fillRect(c.x + c.w / 2 - 200 + dx, c.y + 70, 14, 56); }
  fitText(g, T, t('hud.paused'), c.x + c.w / 2 + 20, c.y + 98, c.w - 260, 72, U.text);
  if (model.stage) fitText(g, T, `${t('hud.stage')} ${model.stage}`, c.x + c.w / 2, c.y + 178, c.w - 120, 40, U.dim);
  for (const [k, r] of Object.entries(PAUSE_LAYOUT.buttons)) drawButton(g, T, r, t(`pause.${k}`), { size: 44, pressed: model.selected === k, primary: k === 'resume' });
}

export function pauseHit(x, y) {
  for (const [k, r] of Object.entries(PAUSE_LAYOUT.buttons)) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return k;
  return null;
}
