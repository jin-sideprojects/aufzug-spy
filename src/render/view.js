// Draws the building, elevators, player, HUD and on-screen buttons in logical px.
// Reads the world only; the camera is render-side state (never part of the sim).
import { FLOOR_PX, COL_PX, COLS, DOOR_TICKS } from '../sim/constants.js';
import { alignedFloor } from '../sim/elevator.js';
import { jumpHeight } from '../sim/player.js';
import { drawStickman } from './stickman.js';
import { CONTROLS_TOP } from '../input/layout.js';
import { t } from '../i18n/index.js';

export const GAME_H = CONTROLS_TOP;        // 1440: game area height
const W = COLS * COL_PX;                   // 1080
const ANCHOR = GAME_H * 0.44;              // player's floor line sits here (more floors visible below: we go down)
const SLAB = 26;
const CAR_H = FLOOR_PX * 0.86;
const FIG_SCALE = 0.82;
const COLORS = {
  sky: ['#dfe9f8', '#c4d4ee'], wallA: '#f6ecdc', wallB: '#efe1ca', trim: '#e2cfb0', slab: '#4a5478', slabTop: '#6b77a0',
  shaft: '#2a3150', cable: '#59648c', red: '#e8474f', blue: '#3e6fd8', exit: '#2ec27e', ink: '#1b1f2e',
  car: { manual: '#ff8a3d', cargo: '#9b8a62', auto: '#2ec27e' }, carIn: '#fff4d6', lamp: '#ffd56a',
};

export function createCamera(world) { return { y: world.player.floor }; }
export function updateCamera(cam, world, dtSec) {
  const target = Math.min(world.building.floors - 1, Math.max(0, world.player.floor));
  cam.y += (target - cam.y) * (1 - Math.exp(-dtSec * 7));
  if (Math.abs(target - cam.y) < 1e-4) cam.y = target;
}

const screenY = (cam, fl) => ANCHOR + (cam.y - fl) * FLOOR_PX;
const colX = (c) => c * COL_PX;
const doorOpen = (el) => (el.doors === 'open' ? 1 : el.doors === 'opening' ? el.doorT / DOOR_TICKS : el.doors === 'closing' ? 1 - el.doorT / DOOR_TICKS : 0);

function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }

function drawFloorBand(g, b, f, cam) {
  const yF = screenY(cam, f), yC = screenY(cam, f + 1) + SLAB;
  rect(g, 0, yC, W, yF - yC, f % 2 ? COLORS.wallA : COLORS.wallB);
  rect(g, 0, yF - 70, W, 70, COLORS.trim);
  for (const s of b.shafts) {                       // open shaft behind the corridor
    rect(g, colX(s.col) + 2, yC, COL_PX - 4, yF - yC, COLORS.shaft);
    rect(g, colX(s.col) + 22, yC, 3, yF - yC, COLORS.cable); rect(g, colX(s.col) + COL_PX - 25, yC, 3, yF - yC, COLORS.cable);
  }
  for (const d of b.doors.filter((d) => d.floor === f)) {
    const x = colX(d.col) + COL_PX / 2 - 38;
    rect(g, x - 6, yF - 202, 88, 202, COLORS.ink);
    rect(g, x, yF - 196, 76, 196, d.kind === 'red' ? COLORS.red : COLORS.blue);
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 62, yF - 98, 5, 0, Math.PI * 2); g.fill();
  }
  if (b.exit.floor === f) {
    const x = colX(b.exit.col) + COL_PX / 2;
    rect(g, x - 42, yF - 210, 84, 210, COLORS.exit);
    g.fillStyle = '#ffffff'; g.font = '900 26px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t('hud.exit'), x, yF - 232);
  }
  for (const l of b.lights.filter((l) => l.floor === f)) {
    const x = colX(l.col) + COL_PX / 2;
    rect(g, x - 2, yC, 4, 34, COLORS.ink);
    g.fillStyle = COLORS.lamp; g.beginPath(); g.moveTo(x - 30, yC + 58); g.lineTo(x + 30, yC + 58); g.lineTo(x + 14, yC + 32); g.lineTo(x - 14, yC + 32); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,213,106,.16)'; g.beginPath(); g.moveTo(x - 30, yC + 58); g.lineTo(x + 30, yC + 58); g.lineTo(x + 120, yF); g.lineTo(x - 120, yF); g.closePath(); g.fill();
  }
  rect(g, 0, yF, W, SLAB, COLORS.slab); rect(g, 0, yF, W, 5, COLORS.slabTop);
  for (const s of b.shafts) { rect(g, colX(s.col) + 2, yF + 8, COL_PX - 4, SLAB - 12, COLORS.shaft); } // grated threshold over the shaft
  g.fillStyle = 'rgba(27,31,46,.35)'; g.font = '900 34px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText(String(f), 12, yF - 14);
}

function drawCarBack(g, el, shaft, cam) {
  const x = colX(shaft.col) + 4, w = COL_PX - 8, bottom = screenY(cam, el.y), top = bottom - CAR_H;
  rect(g, colX(shaft.col) + COL_PX / 2 - 2, -2000, 4, top + 2000, COLORS.cable);
  rect(g, x - 4, top - 10, w + 8, CAR_H + 10, COLORS.car[el.kind]);
  rect(g, x + 4, top + 4, w - 8, CAR_H - 8, COLORS.carIn);
  return { x, w, top, bottom };
}

function drawCarFront(g, el, box, riding) {
  const open = doorOpen(el), half = (box.w - 8) / 2, panel = half * (1 - open);
  g.save(); g.globalAlpha = riding ? 0.4 : 1;
  rect(g, box.x + 4, box.top + 4, panel, CAR_H - 8, '#c7ccd9');
  rect(g, box.x + box.w - 4 - panel, box.top + 4, panel, CAR_H - 8, '#c7ccd9');
  g.restore();
  const lit = alignedFloor(el) !== null;           // "you can get out here" lamp
  g.fillStyle = lit ? '#2ec27e' : '#ffb020'; g.beginPath(); g.arc(box.x + box.w / 2, box.top - 22, 9, 0, Math.PI * 2); g.fill();
}

function drawPlayer(g, p, x, y) {
  drawStickman(g, { action: p.state === 'dead' ? 'idle' : p.state, phase: p.animPhase, facing: p.facing }, { x, y, scale: FIG_SCALE });
}

export function drawWorld(g, world, cam) {
  const b = world.building, p = world.player;
  g.save();
  g.beginPath(); g.rect(0, 0, W, GAME_H); g.clip();
  const sky = g.createLinearGradient(0, 0, 0, GAME_H); sky.addColorStop(0, COLORS.sky[0]); sky.addColorStop(1, COLORS.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, W, GAME_H);
  const lo = Math.max(0, Math.floor(cam.y - ANCHOR / FLOOR_PX - 1)), hi = Math.min(b.floors - 1, Math.ceil(cam.y + (GAME_H - ANCHOR) / FLOOR_PX + 1));
  for (let f = lo; f <= hi; f++) drawFloorBand(g, b, f, cam);
  const roof = screenY(cam, b.floors);
  rect(g, 0, roof, W, SLAB + 10, COLORS.slab);
  const ground = screenY(cam, 0) + SLAB;           // basement / ground below the exit floor
  if (ground < GAME_H) { rect(g, 0, ground, W, GAME_H - ground, '#3a3f52'); for (let x = 30; x < W; x += 160) rect(g, x, ground + 60, 90, 10, '#ffd56a'); }
  world.elevators.forEach((el, i) => {
    const shaft = b.shafts[i], riding = p.state === 'ride' && p.ridingShaft === shaft.id;
    const box = drawCarBack(g, el, shaft, cam);
    if (riding) drawPlayer(g, p, box.x + box.w / 2, box.bottom - 6);
    drawCarFront(g, el, box, riding);
  });
  if (p.state !== 'ride') drawPlayer(g, p, p.x, screenY(cam, p.floor) - jumpHeight(p));
  // HUD
  rect(g, 0, 0, W, 96, 'rgba(27,31,46,.72)');
  g.fillStyle = '#ffffff'; g.font = '900 46px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(`${t('hud.floor')} ${Math.round(p.floor)}`, 32, 50);
  g.restore();
}

function icon(g, name, b) {
  const s = b.r * 0.42;
  g.fillStyle = '#ffffff'; g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.lineCap = 'round'; g.lineJoin = 'round';
  const tri = (ax, ay, bx, by, cx, cy) => { g.beginPath(); g.moveTo(b.x + ax, b.y + ay); g.lineTo(b.x + bx, b.y + by); g.lineTo(b.x + cx, b.y + cy); g.closePath(); g.fill(); };
  if (name === 'LEFT') tri(-s, 0, s * 0.7, -s, s * 0.7, s);
  if (name === 'RIGHT') tri(s, 0, -s * 0.7, -s, -s * 0.7, s);
  if (name === 'UP') tri(0, -s, -s, s * 0.7, s, s * 0.7);
  if (name === 'DOWN') tri(0, s, -s, -s * 0.7, s, -s * 0.7);
  if (name === 'FIRE') { g.beginPath(); g.arc(b.x, b.y, s * 0.9, 0, Math.PI * 2); g.stroke(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.beginPath(); g.moveTo(b.x + dx * s * 0.5, b.y + dy * s * 0.5); g.lineTo(b.x + dx * s * 1.3, b.y + dy * s * 1.3); g.stroke(); } }
  if (name === 'JUMP') { for (const dy of [-s * 0.35, s * 0.45]) { g.beginPath(); g.moveTo(b.x - s, b.y + dy + s * 0.5); g.lineTo(b.x, b.y + dy - s * 0.5); g.lineTo(b.x + s, b.y + dy + s * 0.5); g.stroke(); } }
}

export function drawControls(g, layout, isPressed) {
  rect(g, 0, CONTROLS_TOP, W, 1920 - CONTROLS_TOP, '#1b1f2e');
  for (const [name, b] of Object.entries(layout)) {
    const on = isPressed(name);
    g.fillStyle = on ? 'rgba(255,194,61,.6)' : 'rgba(255,255,255,.08)';
    g.strokeStyle = on ? '#ffc23d' : 'rgba(255,255,255,.35)'; g.lineWidth = 5;
    g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill(); g.stroke();
    icon(g, name, b);
  }
}
