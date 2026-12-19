// Hidden-room mini-game overlay: one spy device per game, drawn over the frozen corridor (the touch
// pad stays visible below). Colours: theme.mg only; words: en.json only. Render only — reads
// world.minigame (src/sim/minigame.js) and never changes it.
import { BTN } from '../sim/input.js';
import { WIRE_BTNS, CODE_DIRS, DODGE_HIT, DODGE_JUMP_TICKS, jumpPxOf } from '../sim/minigame.js';
import { getTheme } from './theme.js';
import { drawStickman } from './stickman.js';
import { fitText, roundRect } from './ui.js';
import { t } from '../i18n/index.js';

export const MG_FRAME = { x: 60, y: 170, w: 960, h: 1250 };
const CX = MG_FRAME.x + MG_FRAME.w / 2, TAU = Math.PI * 2;

function glow(g, T, color, blur = 18) { if (T.glow.neon > 0) { g.shadowBlur = blur; g.shadowColor = color; } }
const circle = (g, x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
// arrow icon (▲▼◀▶ drawn, not typed)
function arrowIcon(g, x, y, s, btn, fill) {
  const pts = { [BTN.UP]: [0, -1, -0.9, 0.7, 0.9, 0.7], [BTN.DOWN]: [0, 1, -0.9, -0.7, 0.9, -0.7], [BTN.LEFT]: [-1, 0, 0.7, -0.9, 0.7, 0.9], [BTN.RIGHT]: [1, 0, -0.7, -0.9, -0.7, 0.9] }[btn];
  g.fillStyle = fill; g.beginPath(); g.moveTo(x + pts[0] * s, y + pts[1] * s); g.lineTo(x + pts[2] * s, y + pts[3] * s); g.lineTo(x + pts[4] * s, y + pts[5] * s); g.closePath(); g.fill();
}

export function drawMinigame(g, world, opts = {}) {
  const mg = world.minigame;
  if (!mg) return;
  const T = getTheme(), M = T.mg, F = MG_FRAME;
  g.save();
  g.fillStyle = M.scrim; g.fillRect(0, 0, 1080, 1440);
  const shake = mg.flash === 'bad' ? (mg.flashT % 2 ? 7 : -7) : 0;
  g.translate(shake, 0);
  drawFrame(g, T, mg);
  DEVICE[mg.kind](g, T, mg, { cosmeticTier: opts.cosmeticTier ?? world.cosmeticTier ?? 1, loadout: opts.loadout });
  fitText(g, T, t(`mg.${mg.kind}.hint`), CX, F.y + F.h - 62, F.w - 120, 32, M.text);
  if (mg.flash === 'bad') { g.fillStyle = M.badGlow; g.fillRect(F.x, F.y, F.w, F.h); }
  if (mg.flash === 'good') { g.save(); roundRect(g, F.x - 6, F.y - 6, F.w + 12, F.h + 12, 46); g.strokeStyle = M.goodGlow; g.lineWidth = 16; g.stroke(); g.restore(); }
  if (mg.phase === 'result') drawResult(g, T, mg);
  g.restore();
}

// metal device case: bezel, screws, title plate, mistake lamps (left), countdown ring (right)
function drawFrame(g, T, mg) {
  const M = T.mg, F = MG_FRAME;
  g.save(); roundRect(g, F.x, F.y, F.w, F.h, 40); g.fillStyle = M.bezel; g.fill(); glow(g, T, M.bezelHi, 24); g.strokeStyle = M.bezelHi; g.lineWidth = 4; g.stroke(); g.restore();
  roundRect(g, F.x + 24, F.y + 120, F.w - 48, F.h - 220, 26); g.fillStyle = M.face; g.fill();
  for (const [sx, sy] of [[F.x + 30, F.y + 30], [F.x + F.w - 30, F.y + 30], [F.x + 30, F.y + F.h - 30], [F.x + F.w - 30, F.y + F.h - 30]]) {
    circle(g, sx, sy, 11, M.screw); g.strokeStyle = M.bezelLo; g.lineWidth = 3; g.beginPath(); g.moveTo(sx - 7, sy - 7); g.lineTo(sx + 7, sy + 7); g.stroke();
  }
  fitText(g, T, t(`mg.${mg.kind}.title`), CX, F.y + 66, 520, 56, M.title);
  for (let i = 0; i < mg.maxMistakes; i++) {
    const x = F.x + 80 + i * 44, used = i < mg.mistakes;
    g.save(); if (used) glow(g, T, M.bad, 12); circle(g, x, F.y + 66, 15, used ? M.bad : M.track); g.restore();
  }
  const rx = F.x + F.w - 86, ry = F.y + 66, frac = Math.max(0, mg.ticks / mg.maxTicks);
  g.strokeStyle = M.track; g.lineWidth = 10; g.beginPath(); g.arc(rx, ry, 34, 0, TAU); g.stroke();
  g.save(); const col = frac > 0.3 ? M.good : M.warn; glow(g, T, col, 10); g.strokeStyle = col; g.lineCap = 'round';
  g.beginPath(); g.arc(rx, ry, 34, -Math.PI / 2, -Math.PI / 2 + TAU * frac); g.stroke(); g.restore();
  fitText(g, T, String(Math.ceil(mg.ticks / 60)), rx, ry + 2, 50, 30, M.text);
}

function drawResult(g, T, mg) {
  const M = T.mg, F = MG_FRAME, win = mg.result === 'win', y = F.y + F.h / 2 - 120;
  g.save(); roundRect(g, F.x + 70, y, F.w - 140, 240, 30); g.fillStyle = M.face; g.fill(); glow(g, T, win ? M.good : M.bad, 30);
  g.strokeStyle = win ? M.good : M.bad; g.lineWidth = 8; g.stroke(); g.restore();
  fitText(g, T, t(win ? 'mg.win' : 'mg.lose'), CX, y + (win ? 90 : 120), F.w - 220, 80, win ? M.good : M.bad);
  if (win) fitText(g, T, t('mg.reward'), CX, y + 175, F.w - 220, 40, M.text);
}

const DEVICE = {
  // vault door: bolts, chrome ring, numbered dial, green notch, needle, grip knob, tumbler lamps
  dial(g, T, mg) {
    const M = T.mg, cx = CX, cy = 790;
    circle(g, cx, cy, 335, M.chromeDark); circle(g, cx, cy, 305, M.bezelLo);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; circle(g, cx + Math.cos(a) * 320, cy + Math.sin(a) * 320, 10, M.chrome); }
    circle(g, cx, cy, 255, M.face); g.strokeStyle = M.chrome; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, 255, 0, TAU); g.stroke();
    for (let i = 0; i < 100; i += 2) {
      const a = (i / 100) * TAU - Math.PI / 2, r0 = i % 10 === 0 ? 212 : 232;
      g.strokeStyle = i % 10 === 0 ? M.text : M.dim; g.lineWidth = i % 10 === 0 ? 4 : 2;
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * 246, cy + Math.sin(a) * 246); g.stroke();
      if (i % 10 === 0) fitText(g, T, String(i), cx + Math.cos(a) * 186, cy + Math.sin(a) * 186, 50, 26, M.dim);
    }
    const a0 = (mg.target - mg.halfW) * TAU - Math.PI / 2, a1 = (mg.target + mg.halfW) * TAU - Math.PI / 2;
    g.save(); glow(g, T, M.good, 22); g.strokeStyle = M.good; g.lineWidth = 26; g.beginPath(); g.arc(cx, cy, 238, a0, a1); g.stroke(); g.restore();
    // turning direction: a short curved arrow over the top of the ring
    const d = mg.dir, s0 = -Math.PI / 2 - 0.35 * d, s1 = -Math.PI / 2 + 0.35 * d;
    g.strokeStyle = M.warn; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, 282, Math.min(s0, s1), Math.max(s0, s1)); g.stroke();
    const tip = s1, tx = cx + Math.cos(tip) * 282, ty = cy + Math.sin(tip) * 282;
    g.fillStyle = M.warn; g.beginPath(); g.moveTo(tx + d * 16, ty); g.lineTo(tx - d * 6, ty - 12); g.lineTo(tx - d * 6, ty + 12); g.closePath(); g.fill();
    const na = mg.pos * TAU - Math.PI / 2;
    g.save(); glow(g, T, M.needle, 16); g.strokeStyle = M.needle; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(na) * 222, cy + Math.sin(na) * 222); g.stroke(); g.restore();
    circle(g, cx, cy, 66, M.chrome); circle(g, cx, cy, 52, M.chromeDark);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + mg.pos * TAU; g.strokeStyle = M.chrome; g.lineWidth = 5; g.beginPath(); g.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); g.lineTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48); g.stroke(); }
    for (let i = 0; i < mg.stages; i++) {
      const x = cx + (i - 1) * 110, y = 1185, done = i < mg.stage, cur = i === mg.stage;
      g.save(); if (done || cur) glow(g, T, done ? M.good : M.warn, 14); circle(g, x, y, 26, done ? M.good : cur ? M.warn : M.track); g.restore();
      g.strokeStyle = M.chrome; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 30, 0, TAU); g.stroke();
    }
  },

  // circuit board: three traces from a chip, sparks with trails, red decoys, the fuse line and its sockets
  wire(g, T, mg) {
    const M = T.mg, x0 = 150, x1 = 930, y0 = 300, y1 = 1220, xs = [320, 540, 760], top = 400, bot = 1140, span = bot - top;
    roundRect(g, x0, y0, x1 - x0, y1 - y0, 18); g.fillStyle = M.pcb; g.fill();
    for (let x = x0 + 30; x < x1; x += 60) { g.fillStyle = M.pcbLine; g.fillRect(x, y0 + 10, 2, y1 - y0 - 20); }
    for (let y = y0 + 30; y < y1; y += 60) { g.fillStyle = M.pcbLine; g.fillRect(x0 + 10, y, x1 - x0 - 20, 2); }
    roundRect(g, 380, 312, 320, 64, 8); g.fillStyle = M.bezelLo; g.fill();
    for (let i = 0; i < 8; i++) { g.fillStyle = M.chrome; g.fillRect(396 + i * 38, 304, 14, 8); g.fillRect(396 + i * 38, 376, 14, 8); }
    for (const x of xs) {
      g.strokeStyle = M.trace; g.lineWidth = 10; g.beginPath(); g.moveTo(x, 384); g.lineTo(x, bot + 30); g.stroke();
      circle(g, x, 384, 12, M.trace); circle(g, x, bot + 30, 12, M.trace);
    }
    const fy = top + mg.targetY * span, wy = mg.halfW * span;
    g.fillStyle = M.goodGlow; g.fillRect(x0 + 20, fy - wy, x1 - x0 - 40, wy * 2);
    g.save(); glow(g, T, M.fuse, 12); g.strokeStyle = M.fuse; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 + 20, fy); g.lineTo(x1 - 20, fy); g.stroke(); g.restore();
    xs.forEach((x, i) => { roundRect(g, x - 40, fy + wy + 14, 80, 56, 12); g.fillStyle = M.bezelLo; g.fill(); arrowIcon(g, x, fy + wy + 42, 16, WIRE_BTNS[i], M.fuse); });
    for (const p of mg.pulses) {
      if (p.hit || p.gone || p.y < 0 || p.y > 1) continue;
      const x = xs[p.ch], y = top + p.y * span, col = p.decoy ? M.decoy : M.spark;
      for (let k = 3; k >= 1; k--) { g.save(); g.globalAlpha *= 0.25 * (4 - k) / 3; circle(g, x, y - k * 18, 18 - k * 3, col); g.restore(); }
      g.save(); glow(g, T, p.decoy ? M.decoy : M.sparkGlow, 22); circle(g, x, y, 30, p.decoy ? M.badGlow : M.sparkGlow); circle(g, x, y, 17, col); g.restore();
      if (p.decoy) { g.strokeStyle = M.face; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 8, y - 8); g.lineTo(x + 8, y + 8); g.moveTo(x + 8, y - 8); g.lineTo(x - 8, y + 8); g.stroke(); }
    }
    const reals = mg.pulses.filter((p) => !p.decoy).length;
    fitText(g, T, `${mg.cleared}/${reals}`, x1 - 70, y0 + 40, 100, 34, M.text);
  },

  // security terminal: CRT with scanlines and five code slots, a cross keypad that lights key by key
  code(g, T, mg) {
    const M = T.mg, sx = 170, sy = 290, sw = 740, sh = 330;
    roundRect(g, sx - 14, sy - 14, sw + 28, sh + 28, 26); g.fillStyle = M.bezelLo; g.fill();
    roundRect(g, sx, sy, sw, sh, 18); g.fillStyle = M.crt; g.fill();
    for (let y = sy + 6; y < sy + sh; y += 8) { g.fillStyle = M.crtScan; g.fillRect(sx + 4, y, sw - 8, 3); }
    mg.seq.forEach((b, i) => {
      const x = CX + (i - 2) * 118, y = sy + 140;
      g.strokeStyle = M.crtText; g.lineWidth = 4; g.strokeRect(x - 44, y - 50, 88, 100);
      if (i < mg.index) arrowIcon(g, x, y, 26, b, M.crtText);
      else circle(g, x, y, 7, M.dim);
    });
    fitText(g, T, t(mg.showing ? 'mg.code.watch' : 'mg.code.input'), CX, sy + 270, sw - 80, 40, M.crtText);
    const kc = { [BTN.UP]: [CX, 800], [BTN.LEFT]: [CX - 170, 960], [BTN.RIGHT]: [CX + 170, 960], [BTN.DOWN]: [CX, 1120] };
    for (const b of CODE_DIRS) {
      const [x, y] = kc[b], lit = mg.showing && mg.lit !== null && mg.seq[mg.lit] === b;
      g.save(); roundRect(g, x - 72, y - 72, 144, 144, 26); g.fillStyle = lit ? M.keyLit : M.key; if (lit) glow(g, T, M.keyLit, 30); g.fill(); g.restore();
      g.strokeStyle = M.bezelHi; g.lineWidth = 4; roundRect(g, x - 72, y - 72, 144, 144, 26); g.stroke();
      arrowIcon(g, x, y, 34, b, lit ? M.face : M.crtText);
    }
  },

  // laser vault: tiled floor, beams with emitters and sweep tracks, a blinking curtain, the hero (real rig), the briefcase
  dodge(g, T, mg, look = {}) {
    const M = T.mg, rx = 100, ry = 330, rw = 880, floorY = 1010, toX = (nx) => CX + nx * 400;
    g.fillStyle = M.wall; g.fillRect(rx, ry, rw, floorY - ry);
    for (let x = rx + 40; x + 90 <= rx + rw - 20; x += 160) { g.fillStyle = M.bezelLo; g.fillRect(x, ry + 30, 90, 140); }
    // ceiling security camera sweeping over the room
    g.fillStyle = M.emitter; g.fillRect(rx + rw - 150, ry, 12, 40);
    roundRect(g, rx + rw - 200, ry + 36, 96, 44, 10); g.fillStyle = M.chromeDark; g.fill();
    g.save(); glow(g, T, M.bad, 12); circle(g, rx + rw - 186, ry + 58, 8, M.bad); g.restore();
    g.fillStyle = M.floor; g.fillRect(rx, floorY, rw, 190);
    for (let x = rx, k = 0; x < rx + rw; x += 80, k++) { g.fillStyle = k % 2 ? M.tile : M.floor; g.fillRect(x, floorY + 8, 78, 60); }
    g.fillStyle = M.dim; g.fillRect(toX(mg.startX) - 3, floorY - 30, 6, 30);
    for (const l of mg.lasers) {
      const x = toX(l.x), half = DODGE_HIT * 400 + 10;
      if (l.type === 'curtain') {
        g.fillStyle = M.emitter; g.fillRect(x - 40, ry, 80, 24); g.fillRect(x - 40, floorY - 16, 80, 16);
        for (let k = -2; k <= 2; k++) {
          g.save(); if (l.on) glow(g, T, M.laser, 20); g.strokeStyle = l.on ? M.laser : M.laserOff; g.lineWidth = l.on ? 5 : 3;
          g.beginPath(); g.moveTo(x + k * 15, ry + 24); g.lineTo(x + k * 15, floorY - 16); g.stroke(); g.restore();
        }
        continue;
      }
      const y = l.type === 'low' ? floorY - 34 : floorY - 150;          // shin height / head height of the runner
      if (l.minX !== l.maxX) { g.fillStyle = M.track; g.fillRect(toX(l.minX) - half, y - 3, toX(l.maxX) - toX(l.minX) + 2 * half, 6); }
      g.fillStyle = M.emitter; g.fillRect(x - half - 18, y - 16, 18, 32); g.fillRect(x + half, y - 16, 18, 32);
      g.fillStyle = M.laserGlow; g.fillRect(x - half, y - 12, half * 2, 24);
      g.save(); glow(g, T, M.laser, 18); g.strokeStyle = M.laser; g.lineWidth = 6; g.beginPath(); g.moveTo(x - half, y); g.lineTo(x + half, y); g.stroke(); g.restore();
    }
    const gx = toX(mg.goalX);
    g.fillStyle = M.emitter; g.fillRect(gx - 50, floorY - 70, 100, 70);
    roundRect(g, gx - 44, floorY - 136, 88, 62, 8); g.fillStyle = M.case; g.fill();
    g.strokeStyle = M.caseDark; g.lineWidth = 6; g.beginPath(); g.moveTo(gx - 16, floorY - 136); g.lineTo(gx - 16, floorY - 150); g.lineTo(gx + 16, floorY - 150); g.lineTo(gx + 16, floorY - 136); g.stroke();
    g.fillStyle = M.caseDark; g.fillRect(gx - 44, floorY - 110, 88, 6);
    const action = mg.jumpT > 0 ? 'jump' : mg.duck ? 'duck' : mg.step % 2 === 1 || mg.step > 0 ? 'walk' : 'idle';
    const phase = mg.jumpT > 0 ? mg.jumpT / DODGE_JUMP_TICKS : (mg.step % 30) / 30;
    drawStickman(g, { action, phase, facing: mg.facing }, { x: toX(mg.x), y: floorY - jumpPxOf(mg.jumpT) * 1.2, scale: 0.8, role: 'hero', cosmeticTier: look.cosmeticTier ?? 1, loadout: look.loadout });
  },

  // lock cylinder cut-away: chambers, key pins + driver pins + springs, glowing shear line, wrench and pick
  pins(g, T, mg) {
    const M = T.mg, hx = 170, hy = 350, hw = 740, shearY = 700, xs = [330, 470, 610, 750];
    roundRect(g, hx, hy, hw, 660, 30); g.fillStyle = M.chromeDark; g.fill();
    roundRect(g, hx + 20, shearY, hw - 40, 290, 24); g.fillStyle = M.brass; g.fill();
    g.fillStyle = M.brassDark; g.fillRect(hx + 20, shearY + 250, hw - 40, 40);
    xs.forEach((x, i) => {
      const p = mg.pins[i], cur = i === mg.index && mg.phase === 'play';
      g.fillStyle = M.face; g.fillRect(x - 34, hy + 24, 68, 940 - hy);
      const keyTop = p.set ? shearY + 2 : 980 - p.h * 130 - 160 + 2, keyH = 160 - 2;
      const drvTop = keyTop - 122;
      // spring from the top of the chamber to the driver pin
      g.strokeStyle = M.spring; g.lineWidth = 4; g.beginPath();
      const n = 7, y0 = hy + 26, y1 = drvTop;
      for (let k = 0; k <= n; k++) { const y = y0 + ((y1 - y0) * k) / n; g.lineTo(x + (k % 2 ? 22 : -22), y); }
      g.stroke();
      roundRect(g, x - 26, drvTop, 52, 120, 10); g.fillStyle = M.pinDriver; g.fill();
      roundRect(g, x - 26, keyTop, 52, keyH, 10); g.fillStyle = M.pinKey; g.fill();
      if (p.set || cur) { g.save(); glow(g, T, p.set ? M.good : M.warn, 16); g.strokeStyle = p.set ? M.good : M.warn; g.lineWidth = 6; roundRect(g, x - 30, drvTop - 4, 60, 284, 12); g.stroke(); g.restore(); }
      if (cur) arrowIcon(g, x, 1040, 22, BTN.UP, M.warn);
    });
    g.save(); glow(g, T, M.shear, 16); g.strokeStyle = M.shear; g.lineWidth = 6; g.beginPath(); g.moveTo(hx + 10, shearY); g.lineTo(hx + hw - 10, shearY); g.stroke(); g.restore();
    g.fillStyle = M.chrome; g.fillRect(hx - 30, 1100, 260, 26); g.fillRect(hx - 30, 1060, 26, 66);           // tension wrench
    const px = xs[Math.min(mg.index, 3)];
    g.strokeStyle = M.chrome; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx + hw + 20, 1170); g.lineTo(px + 40, 1010); g.lineTo(px, 990); g.stroke();
  },
};
