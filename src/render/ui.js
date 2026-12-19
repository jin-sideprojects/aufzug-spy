// Menu / overlay UI pieces drawn on top of the game: text fitting, panel buttons, pause button and
// pause overlay, stage select, daily challenge card and leaderboard, first-stage hints.
// Render only: everything is drawn from plain view models; colours come from theme.ui, words from en.json.
import { t } from '../i18n/index.js';
import { stageAccent } from './theme.js';
import { campaign, loadStage } from '../game/stages.js';
import { SLOTS, SLOT_ITEMS, COLOR_FOR_SLOT, CUSTOM_PALETTE, hslToHex, hexToHsl, resolveColor } from '../game/customize.js';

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
export const PAUSE_LAYOUT = { card: PAUSE_CARD, buttons: { resume: pauseBtn(0), restart: pauseBtn(1), title: pauseBtn(2) } };   // title = back to the lobby

// model: { stage: number|null, selected: 'resume'|'restart'|'title'|null }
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

// ---- stage select --------------------------------------------------------------------------------
// 3 tier tabs (1-10, 11-20, 21+), 2 × 5 cards per page, page nav for 21+, daily card, Back.
const CARD = { w: 470, h: 204 }, GRID_X = (1080 - 2 * CARD.w - 30) / 2, GRID_Y = 264;
const TAB_W = 300, TAB_GAP = 35, TAB_X = (1080 - 3 * TAB_W - 2 * TAB_GAP) / 2;
export const STAGE_SELECT_LAYOUT = {
  tabs: [0, 1, 2].map((i) => ({ x: TAB_X + i * (TAB_W + TAB_GAP), y: 176, w: TAB_W, h: 64 })),
  cards: Array.from({ length: 10 }, (_, i) => ({ x: GRID_X + (i % 2) * (CARD.w + 30), y: GRID_Y + Math.floor(i / 2) * (CARD.h + 16), ...CARD })),
  prevPage: { x: GRID_X, y: 1372, w: 200, h: 72 },
  nextPage: { x: GRID_X + 2 * CARD.w + 30 - 200, y: 1372, w: 200, h: 72 },
  daily: { x: GRID_X, y: 1550, w: 2 * CARD.w + 30, h: 170 },
  back: { x: 340, y: 1770, w: 400, h: 106 },
};

// progress: { cleared: [n...], missions: [n...], bestScores?, bestTimes?, highestUnlockedLevel? }; opts: { unlocked?, selected?, page?, seed? }
export function stageSelectModel(progress = {}, opts = {}) {
  const page = Math.max(0, Math.floor(opts.page ?? 0));
  const start = page * 10 + 1;
  const cleared = progress.cleared || [];
  const highestUnlocked = Math.max(
    1,
    Number.isInteger(progress.highestUnlockedLevel) ? progress.highestUnlockedLevel : 1,
    cleared.length ? Math.max(...cleared) + 1 : 1,
  );
  const stages = Array.from({ length: 10 }, (_, i) => {
    const n = start + i, name = `stage${String(n).padStart(2, '0')}`;
    const def = loadStage(name, 'easy', opts.seed ?? 1);
    const locked = opts.unlocked != null ? (!def.free && !opts.unlocked) : (n > highestUnlocked);
    const isCleared = cleared.includes(n);
    const status = locked ? 'locked' : isCleared ? 'cleared' : 'ready';
    return {
      n,
      theme: def.theme,
      free: !!def.free,
      locked,
      cleared: isCleared,
      status,
      missions: (progress.missions || []).includes(n),
      bestScore: progress.bestScores?.[n] ?? null,
      bestTime: progress.bestTimes?.[n] ?? null,
    };
  });
  const defaultSel = Math.min(progress.lastPlayedLevel ?? highestUnlocked, highestUnlocked);
  return { stages, page, seed: opts.seed ?? 1, selected: opts.selected ?? defaultSel, daily: opts.daily ?? null };
}

export function stageSelectHit(x, y, page = 0) {
  const inR = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const ti = STAGE_SELECT_LAYOUT.tabs.findIndex(inR);
  if (ti >= 0) return `tab${ti}`;
  const i = STAGE_SELECT_LAYOUT.cards.findIndex(inR);
  if (i >= 0) return page * 10 + i + 1;
  if (inR(STAGE_SELECT_LAYOUT.prevPage)) return 'prevPage';
  if (inR(STAGE_SELECT_LAYOUT.nextPage)) return 'nextPage';
  if (inR(STAGE_SELECT_LAYOUT.daily)) return 'daily';
  if (inR(STAGE_SELECT_LAYOUT.back)) return 'back';
  return null;
}

function drawLock(g, T, x, y) {
  g.strokeStyle = T.ui.lock; g.lineWidth = 7; g.beginPath(); g.arc(x, y - 10, 15, Math.PI, 0); g.stroke();
  g.fillStyle = T.ui.lock; g.fillRect(x - 24, y - 12, 48, 38);
  g.fillStyle = T.ui.lock; g.fillRect(x - 28, y + 22, 56, 6);
  g.fillStyle = T.ui.panel; g.fillRect(x - 3, y, 6, 14);                     // keyhole
}

function drawStarBadge(g, x, y, r, color) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
function drawMedalBadge(g, x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }

export function drawStageSelect(g, T, model) {
  const U = T.ui, L = STAGE_SELECT_LAYOUT, page = model.page ?? 0;
  g.fillStyle = U.screen; g.fillRect(0, 0, 1080, 1920);                // opaque: covers the pad area too
  fitText(g, T, t('select.title'), 540, 114, 1000, 68, U.text);
  const tabLabels = ['1-10', '11-20', '21+'];
  L.tabs.forEach((tr, ti) => {
    const active = ti === 2 ? page >= 2 : page === ti;
    drawButton(g, T, tr, tabLabels[ti], { size: 32, pressed: active, primary: active });
  });
  if (page >= 2) fitText(g, T, `${t('select.seed')} #${model.seed ?? 1}`, 540, 1412, 340, 26, U.dim);

  // Mission map: dashed serpentine route cables connecting nodes across the 2 columns
  const route = [0, 1, 3, 2, 4, 5, 7, 6, 8, 9];
  const center = (idx) => ({ x: L.cards[idx].x + L.cards[idx].w / 2, y: L.cards[idx].y + L.cards[idx].h / 2 });
  g.save();
  for (let k = 0; k < route.length - 1; k++) {
    const iA = route[k], iB = route[k + 1], a = center(iA), b = center(iB);
    const done = !!model.stages[iA]?.cleared;
    g.strokeStyle = done ? U.edge : U.btnEdge;
    g.lineWidth = done ? 5 : 4;
    if (g.setLineDash) g.setLineDash(done ? [] : [10, 8]);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    g.fillStyle = done ? U.edge : U.btnEdge;
    g.beginPath(); g.arc((a.x + b.x) / 2, (a.y + b.y) / 2, 5, 0, Math.PI * 2); g.fill();
  }
  if (g.setLineDash) g.setLineDash([]);
  g.restore();

  model.stages.forEach((s, i) => {
    const r = L.cards[i], sel = model.selected === s.n;
    g.save(); roundRect(g, r.x, r.y, r.w, r.h, 26); g.fillStyle = U.panel; g.fill();
    if (sel) glow(g, T, U.btnOnEdge);
    g.strokeStyle = sel ? U.btnOnEdge : U.btnEdge; g.lineWidth = sel ? 6 : 3; g.stroke(); g.restore();
    if (s.locked) {
      g.save(); g.globalAlpha *= 0.25; g.fillStyle = U.scrim; g.fillRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12); g.restore();
    }
    g.fillStyle = stageAccent(s.theme); g.fillRect(r.x + 18, r.y + 24, 10, r.h - 48);          // building theme point colour
    fitText(g, T, String(s.n), r.x + 92, r.y + r.h / 2 - 6, 120, 96, s.locked ? U.dim : U.text);
    fitText(g, T, t(`stagetheme.${s.theme}`), r.x + 165, r.y + 62, r.w - 195 - (s.locked ? 105 : 0), 38, U.text, 'left');   // keep readable on locked cards; stop before padlock
    if (s.locked) {
      drawLock(g, T, r.x + r.w - 76, r.y + r.h / 2);
    } else {
      if (sel && !s.cleared) fitText(g, T, t('title.continue'), r.x + 165, r.y + 104, r.w - 195, 24, U.edge, 'left', 16);
      drawStarBadge(g, r.x + 195, r.y + r.h - 42, 22, s.cleared ? U.badge : U.badgeOff);   // cleared
      drawMedalBadge(g, r.x + 255, r.y + r.h - 42, 18, s.missions ? U.badge : U.badgeOff);  // all missions done
      if (s.cleared && s.bestScore > 0) fitText(g, T, `${t('select.best')} ${s.bestScore}`, r.x + r.w - 22, r.y + r.h - 38, 150, 22, U.dim, 'right', 14);
    }
  });
  if (page > 0) drawButton(g, T, L.prevPage, '◀', { size: 36 });
  if (page >= 2) drawButton(g, T, L.nextPage, '▶', { size: 36 });
  drawDailyCard(g, T, L.daily, model.daily);
  drawButton(g, T, L.back, t('settings.back'), { size: 40 });
}

// ---- daily challenge -----------------------------------------------------------------------------
// daily: { date: 'YYYY-MM-DD', best: seconds|null } (data from the future Play Games integration)
export function drawDailyCard(g, T, r, daily) {
  const U = T.ui;
  g.save(); roundRect(g, r.x, r.y, r.w, r.h, 28); g.fillStyle = U.btnPrimary; g.fill(); glow(g, T, U.edge); g.strokeStyle = U.edge; g.lineWidth = 4; g.stroke(); g.restore();
  drawCalendarIcon(g, T, r.x + 80, r.y + r.h / 2);
  fitText(g, T, t('daily.title'), r.x + 150, r.y + 52, r.w - 190, 46, U.text, 'left');
  const sub = daily?.best != null ? `${daily.date ?? ''}  ${t('daily.best')} ${fmt(daily.best)}` : `${daily?.date ?? ''}  ${t('daily.play')}`;
  fitText(g, T, sub.trim(), r.x + 150, r.y + 116, r.w - 190, 32, U.dim, 'left');
}
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function drawCalendarIcon(g, T, x, y) {
  g.strokeStyle = T.ui.edge; g.lineWidth = 5; g.strokeRect(x - 34, y - 30, 68, 62);
  g.fillStyle = T.ui.edge; g.fillRect(x - 34, y - 30, 68, 16);
  g.fillRect(x - 20, y - 42, 6, 18); g.fillRect(x + 14, y - 42, 6, 18);
}

// ---- first-stage hints ---------------------------------------------------------------------------
// tiny icon bubbles (no words): ▲▼ = call the car; chevron + sight = jump-shoot the lamp; arc over a
// bomb = jump it. Pulse gently; positions come from view.hintSpots (render only).
export const HINT_BUBBLE = { w: 120, h: 76 };
export function drawHintBubble(g, T, x, y, kind, tick = 0) {
  const H = T.hint, b = HINT_BUBBLE;
  g.save();
  g.globalAlpha *= 0.8 + 0.2 * Math.sin(tick / 12);
  roundRect(g, x - b.w / 2, y - b.h / 2, b.w, b.h, 18); g.fillStyle = H.bubble; g.fill();
  glow(g, T, H.edge); g.strokeStyle = H.edge; g.lineWidth = 3; g.stroke();
  g.shadowBlur = 0;
  g.fillStyle = H.icon; g.strokeStyle = H.icon; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
  const tri = (pts) => { g.beginPath(); g.moveTo(pts[0], pts[1]); g.lineTo(pts[2], pts[3]); g.lineTo(pts[4], pts[5]); g.closePath(); g.fill(); };
  if (kind === 'call') {
    tri([x, y - 30, x - 16, y - 6, x + 16, y - 6]); tri([x, y + 30, x - 16, y + 6, x + 16, y + 6]);
  } else if (kind === 'lamp') {
    g.beginPath(); g.moveTo(x - 46, y + 18); g.lineTo(x - 30, y + 2); g.lineTo(x - 14, y + 18); g.stroke();      // jump
    g.beginPath(); g.arc(x + 26, y, 18, 0, Math.PI * 2); g.stroke();                                              // sight
    g.beginPath(); g.moveTo(x + 26, y - 26); g.lineTo(x + 26, y + 26); g.moveTo(x, y); g.lineTo(x + 52, y); g.stroke();
  } else if (kind === 'bomb') {
    g.beginPath(); g.arc(x, y + 16, 13, 0, Math.PI * 2); g.fill();                                                // bomb
    g.beginPath(); g.moveTo(x - 46, y + 22); g.quadraticCurveTo(x, y - 52, x + 46, y + 22); g.stroke();          // jump arc
    tri([x + 50, y + 28, x + 34, y + 18, x + 50, y + 10]);
  }
  g.restore();
}

// ---- leaderboard (daily challenge) ---------------------------------------------------------------
// model: { date, rows: [{ rank, name, time (s), me }] } — top 10, plus my row at the bottom if I am
// further down. 1-3 get a medal, my row is lit and tagged YOU.
export const LEADERBOARD_LAYOUT = { card: { x: 70, y: 230, w: 940, h: 1460 }, rowY: 470, rowH: 96, nameW: 470 };
export function drawLeaderboard(g, T, model = {}) {
  const U = T.ui, L = LEADERBOARD_LAYOUT, c = L.card;
  g.fillStyle = U.scrim; g.fillRect(0, 0, 1080, 1920);
  g.save(); roundRect(g, c.x, c.y, c.w, c.h, 34); g.fillStyle = U.panel; g.fill(); glow(g, T, U.edge); g.strokeStyle = U.edge; g.lineWidth = 4; g.stroke(); g.restore();
  fitText(g, T, t('board.title'), c.x + c.w / 2, c.y + 90, c.w - 80, 64, U.text);
  fitText(g, T, `${t('daily.title')}${model.date ? `  ${model.date}` : ''}`, c.x + c.w / 2, c.y + 160, c.w - 80, 34, U.dim);
  const rows = (model.rows || []).slice().sort((a, b) => a.rank - b.rank);
  const shown = rows.slice(0, 10), mine = rows.find((r) => r.me);
  if (mine && !shown.includes(mine)) shown.push(mine);
  shown.forEach((r, i) => {
    const y = L.rowY + i * L.rowH + (i === 10 ? 30 : 0);
    if (r.me) { g.save(); roundRect(g, c.x + 24, y - L.rowH / 2 + 6, c.w - 48, L.rowH - 12, 18); g.fillStyle = U.btnOnFill; g.fill(); glow(g, T, U.btnOnEdge); g.strokeStyle = U.btnOnEdge; g.lineWidth = 4; g.stroke(); g.restore(); }
    if (r.rank <= 3) drawMedalBadge(g, c.x + 80, y, 26, U.badge);
    fitText(g, T, String(r.rank), c.x + 80, y, 70, 38, r.rank <= 3 ? U.panel : U.text);
    fitText(g, T, r.name, c.x + 140, y, L.nameW, 38, U.text, 'left');
    if (r.me) fitText(g, T, t('board.you'), c.x + 140 + L.nameW + 20, y, 110, 30, U.btnOnEdge, 'left');
    fitText(g, T, fmt(r.time), c.x + c.w - 50, y, 160, 38, U.text, 'right');
  });
}

// ---- agent customization screen ------------------------------------------------------------------
export const PROMO_CUSTOMIZE_BTN = { x: 340, y: 1345, w: 400, h: 76 };
export const TITLE_MAP_BTN = { x: 340, y: 940, w: 400, h: 96 };
export const TITLE_CUSTOMIZE_BTN = { x: 340, y: 1300, w: 400, h: 96 };

export const CUSTOMIZE_LAYOUT = {
  slots: SLOTS.map((slot, i) => {
    const y = 555 + i * 240;
    const colorKey = COLOR_FOR_SLOT[slot];
    return {
      slot,
      colorKey,
      y,
      prev: { x: 80, y, w: 110, h: 74 },
      box: { x: 210, y, w: 660, h: 74 },
      next: { x: 890, y, w: 110, h: 74 },
      swatches: CUSTOM_PALETTE.map((color, j) => ({ x: 80 + j * 82, y: y + 88, w: 72, h: 48, color, idx: j })),
      preview: { x: 912, y: y + 88, w: 88, h: 48 },
      hueBar: { x: 80, y: y + 148, w: 620, h: 38 },
      lightBar: { x: 720, y: y + 148, w: 280, h: 38 },
    };
  }),
  back: { x: 340, y: 1310, w: 400, h: 96 },
};

export function drawCustomize(g, T, { loadout = {}, drawHero }) {
  const U = T.ui, L = CUSTOMIZE_LAYOUT;
  g.fillStyle = U.screen; g.fillRect(0, 0, 1080, 1920);
  fitText(g, T, t('custom.title'), 540, 88, 960, 62, U.text);
  g.save(); roundRect(g, 340, 140, 400, 380, 28); g.fillStyle = U.panel; g.fill();
  g.strokeStyle = U.btnEdge; g.lineWidth = 4; g.stroke(); g.restore();
  drawHero?.(540, 485);

  for (const row of L.slots) {
    const curHex = resolveColor(loadout[row.colorKey], CUSTOM_PALETTE[0]);
    const hsl = hexToHsl(curHex);
    drawButton(g, T, row.prev, '◀', { size: 34 });
    drawButton(g, T, row.next, '▶', { size: 34 });
    const item = SLOT_ITEMS[row.slot].find((x) => x.id === loadout[row.slot]) ?? SLOT_ITEMS[row.slot][0];
    g.save(); roundRect(g, row.box.x, row.box.y, row.box.w, row.box.h, 18); g.fillStyle = U.panel; g.fill();
    g.strokeStyle = U.btnEdge; g.lineWidth = 3; g.stroke(); g.restore();
    fitText(g, T, t(`custom.${row.slot}`), row.box.x + row.box.w / 2, row.y + 22, row.box.w - 40, 20, U.dim, 'center', 14);
    fitText(g, T, t(item.key), row.box.x + row.box.w / 2, row.y + 52, row.box.w - 40, 32, U.text);

    // Inline color swatches right under the slot selector
    for (const r of row.swatches) {
      const active = curHex === r.color.toLowerCase();
      g.save(); roundRect(g, r.x, r.y, r.w, r.h, 10); g.fillStyle = r.color; g.fill();
      g.strokeStyle = active ? U.btnOnEdge : U.btnEdge; g.lineWidth = active ? 5 : 2; g.stroke(); g.restore();
    }
    g.save(); roundRect(g, row.preview.x, row.preview.y, row.preview.w, row.preview.h, 10); g.fillStyle = curHex; g.fill();
    g.strokeStyle = U.btnOnEdge; g.lineWidth = 3; g.stroke(); g.restore();

    // Inline Hue + Tone free color bars
    const hueGrad = g.createLinearGradient(row.hueBar.x, 0, row.hueBar.x + row.hueBar.w, 0);
    for (let i = 0; i <= 6; i++) hueGrad.addColorStop(i / 6, hslToHex(i * 60, 85, 55));
    g.save(); roundRect(g, row.hueBar.x, row.hueBar.y, row.hueBar.w, row.hueBar.h, 12); g.fillStyle = hueGrad; g.fill();
    g.strokeStyle = U.btnEdge; g.lineWidth = 2; g.stroke();
    const hx = row.hueBar.x + (hsl.h / 360) * row.hueBar.w;
    g.fillStyle = U.text; g.fillRect(hx - 4, row.hueBar.y - 3, 8, row.hueBar.h + 6); g.restore();

    const lightGrad = g.createLinearGradient(row.lightBar.x, 0, row.lightBar.x + row.lightBar.w, 0);
    lightGrad.addColorStop(0, hslToHex(hsl.h, 85, 15));
    lightGrad.addColorStop(0.5, hslToHex(hsl.h, 85, 50));
    lightGrad.addColorStop(1, hslToHex(hsl.h, 85, 85));
    g.save(); roundRect(g, row.lightBar.x, row.lightBar.y, row.lightBar.w, row.lightBar.h, 12); g.fillStyle = lightGrad; g.fill();
    g.strokeStyle = U.btnEdge; g.lineWidth = 2; g.stroke();
    const lx = row.lightBar.x + Math.max(0, Math.min(1, (hsl.l - 15) / 70)) * row.lightBar.w;
    g.fillStyle = U.text; g.fillRect(lx - 4, row.lightBar.y - 3, 8, row.lightBar.h + 6); g.restore();
  }
  drawButton(g, T, L.back, t('settings.back'), { size: 38 });
}

export function customizeHit(x, y) {
  const inR = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  for (const row of CUSTOMIZE_LAYOUT.slots) {
    if (inR(row.prev)) return { type: 'slot', slot: row.slot, dir: -1 };
    if (inR(row.next)) return { type: 'slot', slot: row.slot, dir: 1 };
    for (const r of row.swatches) if (inR(r)) return { type: 'swatch', colorKey: row.colorKey, color: r.color };
    if (inR(row.hueBar)) return { type: 'hue', colorKey: row.colorKey, ratio: clamp01((x - row.hueBar.x) / row.hueBar.w) };
    if (inR(row.lightBar)) return { type: 'light', colorKey: row.colorKey, ratio: clamp01((x - row.lightBar.x) / row.lightBar.w) };
  }
  if (inR(CUSTOMIZE_LAYOUT.back)) return { type: 'back' };
  return null;
}
