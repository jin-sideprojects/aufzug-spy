// Menu / overlay UI pieces drawn on top of the game: text fitting, panel buttons, pause button and
// pause overlay, stage select, daily challenge card and leaderboard, first-stage hints.
// Render only: everything is drawn from plain view models; colours come from theme.ui, words from en.json.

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

