// Opening cutscene, drawn over the full 1080×1920 logical screen from the intro tick only
// (src/game/intro.js owns the timeline). Colours: theme.intro (+ figure/doc/darkFloor groups via
// the shared drawers). Text: en.json intro.* keys. Original art: the logo is the game's own name in
// two neon tubes over an elevator-door emblem.
import { LOGICAL_W as W, LOGICAL_H as H } from '../input/viewport.js';
import { getTheme } from './theme.js';
import { drawStickman } from './stickman.js';
import { drawFloppy } from './view.js';
import { fitFont } from './ui.js';
import { t } from '../i18n/index.js';
import { INTRO_PARTS, introPart, tapVisible, logoLight } from '../game/intro.js';

const [CITY, ROOF] = INTRO_PARTS;
const PAN = 1400;                 // how far the camera travels down in part 1 (px)
const TOWER_Y = 1820;             // tower roof in pan space: just peeking in at the start, ~y420 at the end
const FADE_TICKS = 14;            // dip to black around each cut

const smooth = (u) => { const x = Math.min(1, Math.max(0, u)); return x * x * (3 - 2 * x); };
// part 1 camera: 0 at the top of the sky, 1 on the tower; eases in and out
export const cityCameraY = (tick) => smooth((tick - CITY.from) / (CITY.to - CITY.from));
// part 2: the agent's shadow walks left → right behind the lit window
export const shadowX = (tick) => -160 + ((tick - ROOF.from) / (ROOF.to - ROOF.from)) * (W + 320);

const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
// fixed pseudo-random 0..1 per index (no Math.random: every frame and every still is the same)
const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function sky(g, I, off) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, I.skyTop); grad.addColorStop(1, I.skyBottom);
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {                              // stars drift up slowly (far away)
    const y = hash(i) * H * 1.2 - off * 0.25;
    if (y < -4 || y > H) continue;
    rect(g, hash(i + 99) * W, y, 3, 3, I.star);
  }
  const my = 360 - off * 0.3;                                  // moon
  g.save(); g.fillStyle = I.moonGlow; g.beginPath(); g.arc(820, my, 150, 0, Math.PI * 2); g.fill();
  g.fillStyle = I.moon; g.beginPath(); g.arc(820, my, 70, 0, Math.PI * 2); g.fill(); g.restore();
}

// a skyline layer: blocks with lit windows; rate = parallax (1 = moves with the camera)
function skyline(g, I, off, base, rate, color, seed, minH, maxH) {
  let x = -20, i = seed;
  while (x < W) {
    const w = 90 + hash(i) * 120, h = minH + hash(i + 7) * (maxH - minH), top = base - off * rate - h;
    rect(g, x, top, w - 8, H * 2, color);
    for (let wy = top + 24; wy < Math.min(H, top + h); wy += 44) for (let wx = x + 14; wx < x + w - 30; wx += 34) {
      if (hash(wx * 3.1 + wy * 0.7 + seed) > 0.72) rect(g, wx, wy, 14, 20, I.lit);
    }
    x += w; i += 1;
  }
}

// the enemy HQ: tall dark tower with a neon edge, lit window columns and a blinking red beacon
function tower(g, I, top, tick) {
  const x = 330, w = 420;
  rect(g, x + w / 2 - 6, top - 150, 12, 150, I.tower);         // antenna
  rect(g, x, top, w, H - top + 40, I.tower);
  rect(g, x, top, 6, H - top, I.towerEdge); rect(g, x + w - 6, top, 6, H - top, I.towerEdge);
  rect(g, x, top, w, 6, I.towerEdge);
  for (let wy = top + 60, r = 0; wy < H; wy += 70, r++) for (let c = 0; c < 6; c++) {
    rect(g, x + 36 + c * 62, wy, 34, 40, hash(r * 6 + c) > 0.55 ? I.lit : I.window);
  }
  if (Math.floor(tick / 20) % 2 === 0) {
    g.save(); g.fillStyle = I.beaconGlow; g.beginPath(); g.arc(x + w / 2, top - 156, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = I.beacon; g.beginPath(); g.arc(x + w / 2, top - 156, 12, 0, Math.PI * 2); g.fill(); g.restore();
  }
}

function city(g, I, tick, camT) {
  const off = camT * PAN;
  sky(g, I, off);
  skyline(g, I, off, 1500 + PAN * 0.55, 0.55, I.far, 3, 260, 620);
  skyline(g, I, off, 1780 + PAN * 0.8, 0.8, I.near, 41, 160, 420);
  tower(g, I, TOWER_Y - off, tick);
}

// part 2: rooftop of the HQ. The hero pulls out the floppy, then crouches at the edge to look down;
// below, an agent in sunglasses passes behind the lit windows (seen only as a silhouette)
function roof(g, I, tick, u) {
  sky(g, I, PAN * 0.9);
  skyline(g, I, PAN, 1500 + PAN * 0.55, 0.55, I.far, 3, 260, 620);
  const ledge = 720;
  rect(g, 0, ledge, W, H - ledge, I.facade);
  rect(g, 0, ledge - 28, W, 36, I.roof);
  rect(g, 0, ledge - 28, W, 5, I.roofEdge);
  const winY = 1060, winH = 330;                              // the lit window band the shadow crosses
  for (const wy of [850, 1520, 1740]) for (let c = 0; c < 5; c++) rect(g, 60 + c * 200, wy, 150, 120, I.window);   // dark windows above/below
  rect(g, 60, winY, W - 120, winH, I.windowLit);
  g.save(); g.beginPath(); g.rect(60, winY, W - 120, winH); g.clip();
  drawStickman(g, { action: 'walk', phase: (tick % 48) / 48, facing: 1 }, { x: shadowX(tick), y: winY + winH + 40, scale: 1.25, role: 'enemy', silhouette: true });
  g.restore();
  for (let c = 1; c < 5; c++) rect(g, 60 + c * (W - 120) / 5 - 6, winY, 12, winH, I.mullion);   // window frames over the shadow
  rect(g, 60, winY + winH / 2 - 5, W - 120, 10, I.mullion);
  const crouch = u > 0.5, hx = 760, hy = ledge - 28;
  drawStickman(g, { action: crouch ? 'duck' : 'idle', phase: (tick % 90) / 90, facing: -1 }, { x: hx, y: hy, scale: 1.05, role: 'hero' });
  const lift = Math.min(1, u / 0.25);                         // the floppy comes out of the coat and up
  drawFloppy(g, getTheme(), hx - 70, hy - (crouch ? 120 : 110 + 60 * lift), 52);
}

// part 3: the logo — two neon tubes over an elevator-door emblem; unlit tubes show before power-on
function logo(g, I, tick) {
  city(g, I, tick, 1);
  rect(g, 0, 0, W, H, I.scrim);
  const v = logoLight(tick), on = v > 0;
  const tube = (draw, color, glow) => {
    g.save();
    if (on) { g.globalAlpha *= v; g.shadowBlur = 30 * v; g.shadowColor = glow; }
    draw(on ? color : I.logoOff);
    g.restore();
  };
  const ex = W / 2 - 110, ey = 520, ew = 220, eh = 230;
  tube((c) => { g.strokeStyle = c; g.lineWidth = 10; g.strokeRect(ex, ey, ew, eh); g.beginPath(); g.moveTo(W / 2, ey); g.lineTo(W / 2, ey + eh); g.stroke(); }, I.logo2, I.logo2Glow);
  tube((c) => {                                               // floor indicator ▲ ▼ over the doors
    g.fillStyle = c;
    const tri = (cx, tip, base) => { g.beginPath(); g.moveTo(cx - 16, base); g.lineTo(cx, tip); g.lineTo(cx + 16, base); g.closePath(); g.fill(); };
    tri(W / 2 - 30, ey - 70, ey - 34); tri(W / 2 + 30, ey - 34, ey - 70);
  }, I.logo, I.logoGlow);
  const word = (key, y, size, color, glow) => tube((c) => { fitFont(g, getTheme(), t(key), W - 120, size); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t(key), W / 2, y, W - 120); }, color, glow);
  word('intro.logoTop', 900, 150, I.logo2, I.logo2Glow);
  word('intro.logoBottom', 1050, 116, I.logo, I.logoGlow);
  if (tapVisible(tick)) { fitFont(g, getTheme(), t('intro.tap'), W - 160, 64); g.fillStyle = I.tap; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t('intro.tap'), W / 2, 1480, W - 160); }
}

export function drawIntro(g, tick) {
  const I = getTheme().intro, p = introPart(tick);
  if (p.name === 'city') city(g, I, tick, cityCameraY(tick));
  else if (p.name === 'roof') roof(g, I, tick, p.t);
  else logo(g, I, tick);
  if (p.name !== 'logo') {
    fitFont(g, getTheme(), t('intro.skip'), W - 160, 34, 18, 700);
    g.fillStyle = I.skip; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t('intro.skip'), W / 2, H - 90, W - 160);
  }
  // dip to black at the very start and around each cut
  let d = Math.min(tick, ...[ROOF.from, INTRO_PARTS[2].from].map((b) => Math.abs(tick - b)));
  if (d < FADE_TICKS) { g.save(); g.globalAlpha *= 1 - d / FADE_TICKS; rect(g, 0, 0, W, H, I.fade); g.restore(); }
}
