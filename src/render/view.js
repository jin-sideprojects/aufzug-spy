// Draws the building, elevators, player, HUD and on-screen buttons in logical px.
// Reads the world only; the camera is render-side state (never part of the sim).
// Every colour comes from the active theme (src/render/theme.js).
// Unlit floors (world.floors[f].darkTicks > 0): dark theme → black band, only silhouettes
// and muzzle flashes; light theme → the floor is dimmed with an overlay.
import { BULLET_H, FLOOR_PX, COL_PX, COLS, DOOR_TICKS, ENEMY_EMERGE_TICKS, LIGHT_FALL_TICKS, DOOR_ENTER_TICKS } from '../sim/constants.js';
import { alignedFloor } from '../sim/elevator.js';
import { jumpHeight } from '../sim/player.js';
import { shieldUp } from '../sim/enemy.js';
import { drawStickman, muzzlePoint, enemyOutfit, heroOutfit } from './stickman.js';
import { getTheme, getStage } from './theme.js';
import { drawScenery } from './scenery.js';
import { createShatter } from './shatter.js';
import { CONTROLS_TOP } from '../input/layout.js';
import { t } from '../i18n/index.js';
import { SETTINGS_LAYOUT, SETTINGS_ENTRY, INTRO_ENTRY } from '../game/settingsScreen.js';
import { nextStage } from '../game/stages.js';
import { exitOpen } from '../sim/missions.js';
import { servesFloor } from '../sim/building.js';
import { shockOn, droneX } from '../sim/hazards.js';
import { cameraSpot } from '../sim/cameras.js';
import { roundRect, fitFont, drawButton, drawHintBubble, HINT_BUBBLE, PROMO_CUSTOMIZE_BTN, TITLE_MAP_BTN, TITLE_CUSTOMIZE_BTN, drawCustomize, drawStageSelect, stageSelectModel } from './ui.js';
import { drawMinigame } from './minigame.js';

// 'stage03' -> 3 (null for proto / test stages)
// HUD row 2, centre: timed armor seconds (blinking in the last 5 s) and the carried armor item
export const ARMOR_BLINK_TICKS = 300;
function drawArmorHud(g, T, p) {
  const timed = p.armorT > 0, item = p.armorItem;
  if (!timed && !item) return;
  const label = timed ? `${t('hud.armor')} ${Math.ceil(p.armorT / 60)}` : '';
  g.font = `900 38px ${T.font}`; g.textBaseline = 'middle';
  const tw = timed ? g.measureText(label).width : 0, iw = item ? 40 : 0, gap = timed && item ? 16 : 0;
  let x = W / 2 - (tw + iw + gap) / 2;
  if (item) { drawShieldIcon(g, x + 20, 76, 15, T.armor.item, T.armor.mark); x += iw + gap; }
  if (timed && (p.armorT > ARMOR_BLINK_TICKS || Math.floor(p.armorT / 10) % 2 === 0)) { g.fillStyle = T.armor.hud; g.textAlign = 'left'; g.fillText(label, x, 80); }
}

// mission chips under the HUD bar: pending white, done green with ✓, failed red
export function missionLabel(m) {
  if (m.type === 'seal') {
    const fl = m.doors?.length ? ` ${m.doors.map((d) => `F${d.floor}`).join(',')}` : '';
    return `${t('mission.seal')}${fl} ${m.progress}/${m.target ?? m.count}`;
  }
  if (m.type === 'hidden') return t('mission.hidden');
  if (m.type === 'noHit') return m.allow === 0 ? t('mission.noHit') : `${t('mission.hits')} ${m.progress}/${m.allow}`;
  return `${t('mission.time')} ${formatTime(m.seconds)}`;
}
function drawMissionChips(g, T, world) {
  const ms = world.missions || [];
  if (!ms.length) return;
  rect(g, 0, 112, W, 46, T.mission.bar);
  g.font = `900 30px ${T.font}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  const labels = ms.map((m) => (m.state === 'done' ? `✓ ${missionLabel(m)}` : missionLabel(m)));
  const widths = labels.map((l) => g.measureText(l).width), gap = 36, total = widths.reduce((a, b) => a + b, 0) + gap * (ms.length - 1);
  let x = Math.max(16, (W - total) / 2);
  ms.forEach((m, i) => {
    g.fillStyle = m.state === 'done' ? T.mission.done : m.state === 'failed' ? T.mission.failed : T.mission.pending;
    g.fillText(labels[i], x, 135); x += widths[i] + gap;
  });
}

// stage01 hints for the first HINT_TICKS: where to show which icon bubble (floor + x + px above the floor)
export const HINT_TICKS = 90 * 60;
export function hintSpots(world) {
  const p = world.player, out = [];
  if (world.stageId !== 'stage01' || world.tick >= HINT_TICKS || ['dead', 'door'].includes(p.state)) return out;
  const f = Math.round(p.floor), clampX = (x) => Math.min(W - HINT_BUBBLE.w / 2, Math.max(HINT_BUBBLE.w / 2, x));
  if (p.state !== 'ride') {
    const near = world.building.shafts.map((s, i) => ({ s, el: world.elevators[i], d: Math.abs(p.x - (colX(s.col) + COL_PX / 2)) }))
      .filter(({ s, el, d }) => s.kind !== 'auto' && servesFloor(s, f) && d <= 300 && !(Math.round(el.y) === f && el.vy === 0 && el.doors === 'open'))
      .sort((a, b) => a.d - b.d)[0];
    if (near) out.push({ kind: 'call', floor: f, x: clampX(colX(near.s.col) + COL_PX / 2 - 12), up: 236 });   // under the ceiling, clear of the call panel
  }
  const lamp = (world.lights || []).find((l) => l.floor === f && l.state === 'hanging' && Math.abs(colX(l.col) + COL_PX / 2 - p.x) <= 520);
  if (lamp) { const lx = colX(lamp.col) + COL_PX / 2; out.push({ kind: 'lamp', floor: f, x: clampX(lx + (p.x < lx ? -120 : 120)), up: 236 }); }
  const bomb = (world.bombs || []).find((b) => b.armed && b.floor === f && Math.abs(colX(b.col) + COL_PX / 2 - p.x) <= 420);
  if (bomb) out.push({ kind: 'bomb', floor: f, x: clampX(colX(bomb.col) + COL_PX / 2), up: 112 });
  return out;
}

export const stageNumber = (id) => { const m = /^stage(\d+)$/.exec(id || ''); return m ? Number(m[1]) : null; };

export const GAME_H = CONTROLS_TOP;        // 1440: game area height
const W = COLS * COL_PX;                   // 1080
const ANCHOR = GAME_H * 0.44;              // player's floor line sits here (more floors visible below: we go down)
const SLAB = 26;
export const UP_SHOT_PX = Math.round(BULLET_H.up * FLOOR_PX);   // jump-shot height = lamp shade height
const CAR_H = FLOOR_PX * 0.86;
const FIG_SCALE = 0.82;

export function createCamera(world) { return { y: world.player.floor }; }
export function updateCamera(cam, world, dtSec) {
  const target = Math.min(world.building.floors - 1, Math.max(0, world.player.floor));
  cam.y += (target - cam.y) * (1 - Math.exp(-dtSec * 7));
  if (Math.abs(target - cam.y) < 1e-4) cam.y = target;
}

const screenY = (cam, fl) => ANCHOR + (cam.y - fl) * FLOOR_PX;
export const floorY = screenY;   // for render-side effects (fx.js)
const colX = (c) => c * COL_PX;
const doorOpen = (el) => (el.doors === 'open' ? 1 : el.doors === 'opening' ? el.doorT / DOOR_TICKS : el.doors === 'closing' ? 1 - el.doorT / DOOR_TICKS : 0);
export const isFloorDark = (world, f) => (world.floors?.[f]?.darkTicks ?? 0) > 0;
const silhouetteMode = (T) => T.darkFloor.mode === 'silhouette';

function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function neon(g, T, color) { if (T.glow.neon > 0) { g.shadowBlur = T.glow.neon; g.shadowColor = color; } }
function noNeon(g) { g.shadowBlur = 0; }

function drawFloorBand(g, T, world, f, cam) {
  const b = world.building;
  const yF = screenY(cam, f), yC = screenY(cam, f + 1) + SLAB;
  if (isFloorDark(world, f) && silhouetteMode(T)) {           // lights out: nothing but the dark
    rect(g, 0, yC, W, yF - yC, T.darkFloor.band);
    rect(g, 0, yF, W, SLAB, T.darkFloor.silhouette);
    return;
  }
  rect(g, 0, yC, W, yF - yC, f % 2 ? T.wallA : T.wallB);
  rect(g, 0, yF - 70, W, 70, T.trim);
  neon(g, T, T.trimLine); rect(g, 0, yF - 72, W, 3, T.trimLine); noNeon(g);
  drawScenery(g, T, getStage(), b, world.doors || b.doors, f, yC, yF, cam.y, ANCHOR);
  const shaftsHere = b.shafts.filter((s) => f >= s.minFloor && f <= s.maxFloor);
  for (const s of shaftsHere) {                     // open shaft behind the corridor (only where it runs)
    rect(g, colX(s.col) + 2, yC, COL_PX - 4, yF - yC, T.shaft);
    rect(g, colX(s.col) + 22, yC, 3, yF - yC, T.cable); rect(g, colX(s.col) + COL_PX - 25, yC, 3, yF - yC, T.cable);
    if (!servesFloor(s, f)) for (let k = 1; k <= 5; k++) rect(g, colX(s.col) + 4, yF - k * 38, COL_PX - 8, 5, T.shaftBar);   // express: passes this floor
  }
  for (const d of (world.doors || b.doors).filter((d) => d.floor === f && d.kind !== 'hidden')) {   // hidden doors: drawHiddenDoors
    const x = colX(d.col) + COL_PX / 2 - 38, fill = d.kind === 'red' ? T.door.red : T.door.blue;
    rect(g, x - 6, yF - 202, 88, 202, T.door.frame);
    if (d.kind === 'blue' && d.sealed) { drawSealedDoor(g, T, x, yF); continue; }
    if (d.used) {                                   // emptied: door swung open, dark room behind
      rect(g, x, yF - 196, 76, 196, T.door.used);
      neon(g, T, fill); rect(g, x, yF - 196, 14, 196, fill); noNeon(g);
      continue;
    }
    neon(g, T, fill); rect(g, x, yF - 196, 76, 196, fill); noNeon(g);
    rect(g, x + 8, yF - 188, 60, 3, T.door.frame); rect(g, x + 8, yF - 108, 60, 3, T.door.frame);   // panel lines
    g.fillStyle = T.door.knob; g.beginPath(); g.arc(x + 62, yF - 98, 5, 0, Math.PI * 2); g.fill();
    if (d.kind === 'red') drawFloppy(g, T, x + 38, yF - 150, 34);           // secret documents inside
    if (d.kind === 'blue' && (world.missions || []).some((m) => m.type === 'seal' && m.doors?.some((t) => t.floor === d.floor && t.col === d.col))) {
      g.fillStyle = T.sealedDoor.lock; g.fillRect(x + 26, yF - 156, 24, 20);
      g.strokeStyle = T.sealedDoor.lock; g.lineWidth = 4; g.beginPath(); g.arc(x + 38, yF - 156, 8, Math.PI, 0); g.stroke();
    }
  }
  if (b.exit.floor === f) {
    const x = colX(b.exit.col) + COL_PX / 2, open = !world.docs || exitOpen(world);   // documents and missions
    const exitC = open ? T.exit.fill : T.exit.locked;
    neon(g, T, exitC); rect(g, x - 42, yF - 210, 84, 210, exitC); noNeon(g);
    g.fillStyle = exitC; g.font = `900 26px ${T.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t('hud.exit'), x, yF - 232);
  }
  for (const l of (world.lights || b.lights).filter((l) => l.floor === f)) drawLight(g, T, l, yC, yF);
  rect(g, 0, yF, W, SLAB, T.slab);
  neon(g, T, T.slabTop); rect(g, 0, yF, W, 4, T.slabTop); noNeon(g);
  for (const s of shaftsHere) rect(g, colX(s.col) + 2, yF + 8, COL_PX - 4, SLAB - 12, T.shaft); // grated threshold over the shaft
  g.fillStyle = T.floorNum; g.font = `900 34px ${T.font}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText(String(f), 12, yF - 14);
}

// floppy disk icon (the secret documents), centred at x,y
export function drawFloppy(g, T, x, y, s) {
  rect(g, x - s / 2, y - s / 2, s, s, T.doc.floppy);
  rect(g, x - s * 0.28, y - s / 2, s * 0.5, s * 0.34, T.doc.shutter);
  rect(g, x - s * 0.34, y + s * 0.06, s * 0.68, s * 0.36, T.doc.label);
}

// hanging: lamp + light cone; falling: drops (accelerating), dark; broken: shards on the floor
// Hidden doors: nothing until the floor's light is shot down; then a gold-framed door with a star,
// drawn above the darkness layer so it reads on a dark floor in both themes. Used: a faint outline.
function drawHiddenDoors(g, T, world, cam, lo, hi, frameOnly) {
  for (const d of world.doors || []) {
    if (d.kind !== 'hidden' || !d.revealed || d.floor < lo || d.floor > hi) continue;
    const yF = screenY(cam, d.floor), x = colX(d.col) + COL_PX / 2 - 38;
    if (frameOnly && (d.used || !isFloorDark(world, d.floor))) continue;
    if (d.used) { g.strokeStyle = T.hiddenDoor.used; g.lineWidth = 4; g.strokeRect(x - 4, yF - 200, 84, 200); continue; }
    if (!frameOnly) rect(g, x, yF - 196, 76, 196, T.hiddenDoor.fill);
    g.save(); neon(g, T, T.hiddenDoor.frame); g.strokeStyle = T.hiddenDoor.frame; g.lineWidth = 6; g.strokeRect(x - 4, yF - 200, 84, 200); g.restore();
    drawStar(g, x + 38, yF - 130, 22, T.hiddenDoor.star);
  }

}

// floor items: a glowing pad with the item's icon bobbing above it (hidden on a pitch-dark floor)
function drawCardIcon(g, T, x, y) {
  rect(g, x - 20, y - 13, 40, 26, T.card.body);
  rect(g, x - 15, y - 5, 10, 8, T.hud.text);
  rect(g, x - 1, y - 4, 15, 4, T.hud.text);
}
export const ITEM_ICONS = {
  armor: (g, T, x, y) => drawShieldIcon(g, x, y, 20, T.armor.item, T.armor.mark),
  card: (g, T, x, y) => drawCardIcon(g, T, x, y),
};
function drawItems(g, T, world, cam, lo, hi) {
  for (const it of world.items || []) {
    if (it.taken || it.floor < lo || it.floor > hi) continue;
    if (silhouetteMode(T) && isFloorDark(world, it.floor)) continue;
    const x = it.x !== undefined ? it.x : colX(it.col) + COL_PX / 2;
    const yF = screenY(cam, it.floor), bob = Math.round(Math.sin((world.tick || 0) / 12) * 4);
    const glow = it.kind === 'card' ? T.card.glow : T.armor.itemGlow;
    const neonC = it.kind === 'card' ? T.card.body : T.armor.item;
    g.fillStyle = glow; g.beginPath(); g.ellipse(x, yF - 6, 34, 9, 0, 0, Math.PI * 2); g.fill();
    g.save(); neon(g, T, neonC); ITEM_ICONS[it.kind](g, T, x, yF - 44 + bob); g.restore();
  }
}

function drawHazards(g, T, world, cam, lo, hi) {
  const tick = world.tick || 0;
  for (const h of world.hazards || []) {
    if (h.floor < lo || h.floor > hi) continue;
    if (silhouetteMode(T) && isFloorDark(world, h.floor)) continue;
    const yF = screenY(cam, h.floor);
    if (h.kind === 'shock') {
      const x = colX(h.col) + 8;
      rect(g, x, yF - 8, COL_PX - 16, 8, T.hazard.plate);
      if (shockOn(h, tick)) {
        g.strokeStyle = T.hazard.spark; g.lineWidth = 3;
        g.beginPath();
        for (let i = 0; i < 4; i++) {
          const sx = x + 10 + i * 18, sy = yF - 12 - ((i + Math.floor(tick / 3)) % 2) * 14;
          if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy);
        }
        g.stroke();
      }
    } else if (h.kind === 'drone') {
      const dx = droneX(h, tick);
      g.fillStyle = T.hazard.drone;
      g.beginPath(); g.ellipse(dx, yF - 18, 22, 12, 0, 0, Math.PI * 2); g.fill();
      rect(g, dx - 10, yF - 32, 20, 4, T.hazard.drone);
    } else if (h.kind === 'laser') {
      const x = colX(h.col) + COL_PX / 2;
      rect(g, x - 34, yF - 26, 8, 26, T.hazard.post);
      rect(g, x + 26, yF - 26, 8, 26, T.hazard.post);
      if (!(h.rest > 0)) rect(g, x - 26, yF - 18, 52, 4, T.hazard.laser);
    }
  }
}

function drawCameras(g, T, world, cam, lo, hi) {
  const tick = world.tick || 0;
  const beamC = (world.alarmT || 0) > 0 ? T.camera.alarmBeam : T.camera.beam;
  for (const cm of world.building.cameras || []) {
    if (cm.floor < lo || cm.floor > hi) continue;
    const yF = screenY(cam, cm.floor), yC = screenY(cam, cm.floor + 1) + SLAB;
    const cx = (colX(cm.from) + colX(cm.to)) / 2 + COL_PX / 2;
    rect(g, cx - 16, yC, 32, 18, T.camera.body);
    if (isFloorDark(world, cm.floor)) continue;
    const sx = cameraSpot(cm, tick);
    g.fillStyle = beamC;
    g.beginPath();
    g.moveTo(cx, yC + 16);
    g.lineTo(sx - 56, yF);
    g.lineTo(sx + 56, yF);
    g.closePath();
    g.fill();
  }
}

// a blue door the player went through: grey-blue, two crossed steel plates and a padlock
function drawSealedDoor(g, T, x, yF) {
  const S = T.sealedDoor;
  rect(g, x, yF - 196, 76, 196, S.fill);
  g.strokeStyle = S.plate; g.lineWidth = 16; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(x + 6, yF - 186); g.lineTo(x + 70, yF - 10); g.moveTo(x + 70, yF - 186); g.lineTo(x + 6, yF - 10); g.stroke();
  for (const [bx, by] of [[x + 12, yF - 176], [x + 64, yF - 176], [x + 12, yF - 20], [x + 64, yF - 20]]) { g.fillStyle = S.bolt; g.beginPath(); g.arc(bx, by, 4, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = S.lock; g.lineWidth = 5; g.beginPath(); g.arc(x + 38, yF - 108, 11, Math.PI, 0); g.stroke();
  rect(g, x + 24, yF - 108, 28, 24, S.lock);
}

// Glowing ▲▼ plate on the doorway frame (just inside the shaft column, where a player standing at the
// doorway never covers it), on every floor a manual/cargo car stops at, at hand height under the call
// panel. Side: the frame facing the corridor side without a door/exit/shaft.
// Dim normally, the pressed arrow lit (while its call is alive or for CALL_PRESS_TICKS), red while refused.
export const ARROW_PLATE = { w: 24, h: 66, top: 150 };
export function callArrowSpot(world, shaft, f) {
  const taken = (c) => c < 0 || c >= COLS || world.building.shafts.some((s) => s.col === c)
    || (world.doors || world.building.doors).some((d) => d.floor === f && d.col === c) || (world.building.exit.floor === f && world.building.exit.col === c);
  const right = !taken(shaft.col + 1) || taken(shaft.col - 1);
  return { x: right ? colX(shaft.col) + COL_PX - 2 - ARROW_PLATE.w : colX(shaft.col) + 2, side: right ? 1 : -1 };
}
function drawCallArrows(g, T, world, cam, lo, hi) {
  world.building.shafts.forEach((s, i) => {
    if (s.kind === 'auto') return;
    const el = world.elevators[i];
    for (let f = Math.max(lo, s.minFloor); f <= Math.min(hi, s.maxFloor); f++) {
      if (!servesFloor(s, f)) continue;                // express: no call on a pass-through floor
      const { x } = callArrowSpot(world, s, f), y = screenY(cam, f) - ARROW_PLATE.top;
      rect(g, x, y, ARROW_PLATE.w, ARROW_PLATE.h, T.call.plate);
      const refused = el.refuseT > 0 && el.refuseFloor === f;
      const pressed = el.callPress && el.callPress.floor === f && el.callPress.t > 0 ? el.callPress.btn : null;
      const held = el.call && !el.call.enemy && el.call.floor === f ? el.call.btn : null;
      for (const btn of ['up', 'down']) {
        const color = refused && pressed === btn ? T.call.refused : held === btn || pressed === btn ? T.call.arrowLit : T.call.arrowDim;
        const cx = x + ARROW_PLATE.w / 2, cy = y + (btn === 'up' ? 18 : 48), d = btn === 'up' ? -1 : 1;
        g.save(); if (color !== T.call.arrowDim) neon(g, T, color);
        g.fillStyle = color; g.beginPath(); g.moveTo(cx, cy + d * 9); g.lineTo(cx - 9, cy - d * 7); g.lineTo(cx + 9, cy - d * 7); g.closePath(); g.fill(); g.restore();
      }
    }
  });
}

// corridor bombs: a squat black bomb with a yellow band, a fuse and a blinking red light; on a
// pitch-dark floor (dark theme) only the blinking light shows
function drawBombs(g, T, world, cam, lo, hi) {
  const blinkOn = Math.floor((world.tick || 0) / 8) % 2 === 0;
  for (const bm of world.bombs || []) {
    if (!bm.armed || bm.floor < lo || bm.floor > hi) continue;
    const x = colX(bm.col) + COL_PX / 2, yF = screenY(cam, bm.floor), hidden = silhouetteMode(T) && isFloorDark(world, bm.floor);
    if (!hidden) {
      g.fillStyle = T.bomb.body; g.beginPath(); g.ellipse(x, yF - 17, 22, 17, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = T.bomb.rim; g.lineWidth = 2; g.stroke();
      rect(g, x - 22, yF - 20, 44, 6, T.bomb.band);
      g.strokeStyle = T.bomb.fuse; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 6, yF - 32); g.quadraticCurveTo(x + 14, yF - 46, x + 22, yF - 42); g.stroke();
    }
    if (blinkOn) {
      g.fillStyle = T.bomb.glow; g.beginPath(); g.arc(x - 6, yF - 26, 10, 0, Math.PI * 2); g.fill();
      g.save(); neon(g, T, T.bomb.led); g.fillStyle = T.bomb.led; g.beginPath(); g.arc(x - 6, yF - 26, 4, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
}

function drawStar(g, x, y, r, color) {
  g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

function drawLight(g, T, l, yC, yF) {
  const x = colX(l.col) + COL_PX / 2;
  const shade = (dy) => { g.fillStyle = T.lamp.shade; g.beginPath(); g.moveTo(x - 30, yC + 58 + dy); g.lineTo(x + 30, yC + 58 + dy); g.lineTo(x + 14, yC + 32 + dy); g.lineTo(x - 14, yC + 32 + dy); g.closePath(); g.fill(); };
  if (l.state === 'broken') {
    for (const [dx, w] of [[-34, 16], [-6, 22], [24, 14]]) { g.fillStyle = T.lamp.shade; g.beginPath(); g.moveTo(x + dx, yF); g.lineTo(x + dx + w, yF); g.lineTo(x + dx + w * 0.4, yF - 9); g.closePath(); g.fill(); }
    rect(g, x - 2, yC, 4, 14, T.lamp.cord);
    return;
  }
  if (l.state === 'falling') { const k = Math.min(1, (l.fallT ?? 0) / LIGHT_FALL_TICKS); shade(k * k * (yF - yC - 58)); rect(g, x - 2, yC, 4, 14, T.lamp.cord); return; }
  rect(g, x - 2, yC, 4, 34, T.lamp.cord);
  shade(0);
  g.fillStyle = T.lamp.cone; g.beginPath(); g.moveTo(x - 30, yC + 58); g.lineTo(x + 30, yC + 58); g.lineTo(x + 120, yF); g.lineTo(x - 120, yF); g.closePath(); g.fill();
}

function carBox(el, shaft, cam) {
  const x = colX(shaft.col) + 4, w = COL_PX - 8, bottom = screenY(cam, el.y);
  return { x, w, top: bottom - CAR_H, bottom };
}

function drawCarBack(g, T, el, box, dark, topY) {
  rect(g, box.x + box.w / 2 - 2, topY, 4, Math.max(0, box.top - topY), dark ? T.darkFloor.silhouette : T.cable);
  if (!dark) {                                      // pulley at the top of the shaft
    g.fillStyle = T.car.pulley; g.beginPath(); g.arc(box.x + box.w / 2, topY, 16, 0, Math.PI * 2); g.fill();
    rect(g, box.x + 6, topY - 4, box.w - 12, 8, T.car.pulley);
  }
  if (dark) {                                       // silhouette car: black body, faint outline
    rect(g, box.x - 4, box.top - 10, box.w + 8, CAR_H + 10, T.darkFloor.silhouette);
    g.strokeStyle = T.darkFloor.rim; g.lineWidth = 3; g.strokeRect(box.x - 4, box.top - 10, box.w + 8, CAR_H + 10);
    return;
  }
  neon(g, T, T.car[el.kind]); rect(g, box.x - 4, box.top - 10, box.w + 8, CAR_H + 10, T.car[el.kind]); noNeon(g);
  rect(g, box.x + 4, box.top + 4, box.w - 8, CAR_H - 8, T.car.interior);
  rect(g, box.x + 12, box.top + 8, box.w - 24, 6, T.car.light);                 // ceiling light
}

function drawCarFront(g, T, el, box, riding, dark) {
  if (dark) return;
  const open = doorOpen(el), half = (box.w - 8) / 2, panel = half * (1 - open);
  g.save(); g.globalAlpha = riding ? 0.4 : 1;
  rect(g, box.x + 4, box.top + 4, panel, CAR_H - 8, T.car.panel);
  rect(g, box.x + box.w - 4 - panel, box.top + 4, panel, CAR_H - 8, T.car.panel);
  g.restore();
  const lit = alignedFloor(el) !== null;           // "you can get out here" lamp + floor indicator
  rect(g, box.x + box.w / 2 - 30, box.top - 40, 60, 28, T.car.indicator);
  g.fillStyle = lit ? T.car.lampOk : T.car.lampWait; g.beginPath(); g.arc(box.x + box.w / 2 - 16, box.top - 26, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = T.car.digit; g.font = `900 22px ${T.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(Math.round(el.y)), box.x + box.w / 2 + 10, box.top - 26);
}

const GREY_TICKS = 12;                     // 0.2 s grey, then the figure breaks into blocks

function drawShatter(g, x, y, seed, deadT) {
  const t = (deadT - GREY_TICKS) / 60;
  for (const b of createShatter(x, y, seed).at(t)) {
    if (b.alpha <= 0) continue;
    g.save(); g.globalAlpha *= b.alpha; g.translate(b.x, b.y); g.rotate(b.rot);
    g.fillStyle = b.color; g.fillRect(-b.size / 2, -b.size / 2, b.size, b.size); g.restore();
  }
}

// a figure that may be dead: grey for GREY_TICKS, then grey blocks
function drawFigureState(g, T, { action, phase, facing, x, y, dark, role, dead, deadT, seed, alpha, outfit, shield, cosmeticTier }) {
  if (dead && deadT >= GREY_TICKS) { drawShatter(g, x, y, seed, deadT); return; }
  drawStickman(g, { action: dead ? 'fall' : action, phase, facing }, { x, y, scale: FIG_SCALE, role, alpha, outfit, cosmeticTier: role === 'hero' ? (cosmeticTier ?? 1) : undefined, loadout: role === 'hero' ? outfit?.loadout : undefined, silhouette: dark && !dead, tint: dead ? T.dead.tint : undefined });
  if (shield === 'up' && !dead && !dark) rect(g, x + facing * 26 - 8, y - 150, 16, 120, T.enemy.shield);   // shield agent guarding
  else if (shield === 'down' && !dead && !dark) rect(g, x - facing * 22 - 8, y - 110, 16, 80, T.enemy.shield); // slung on the back while it aims/fires
}

function playerAction(p) {
  if (p.state === 'ride' && p.ducking) return 'duck';
  if (p.state === 'walk' && p.running && !(p.shootT > 0)) return 'run';
  if (p.shootT > 0 && p.state !== 'jump' && p.state !== 'ride') return p.state === 'duck' ? 'shootLow' : 'shoot';
  return p.state;
}

// heater-shield icon (armor item on the floor, on the chest, in the HUD)
export function drawShieldIcon(g, x, y, s, fill, mark) {
  g.fillStyle = fill; g.beginPath();
  g.moveTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x + s, y); g.quadraticCurveTo(x + s, y + s * 0.8, x, y + s * 1.3); g.quadraticCurveTo(x - s, y + s * 0.8, x - s, y); g.closePath(); g.fill();
  g.strokeStyle = mark; g.lineWidth = Math.max(2, s * 0.18); g.beginPath(); g.moveTo(x, y - s * 0.6); g.lineTo(x, y + s * 0.8); g.moveTo(x - s * 0.55, y - s * 0.1); g.lineTo(x + s * 0.55, y - s * 0.1); g.stroke();
}

// timed armor: a glowing outline around the body (blinks in the last 5 s); armor item: shield on the chest
function drawArmor(g, T, p, x, y) {
  if (p.state === 'dead') return;
  if (p.armorT > 0 && (p.armorT > ARMOR_BLINK_TICKS || Math.floor(p.armorT / 10) % 2 === 0)) {
    g.save(); g.strokeStyle = T.armor.glow; g.lineWidth = 8; neon(g, T, T.armor.glow);
    g.beginPath(); g.ellipse(x, y - (p.state === 'duck' ? 70 : 105), 62, p.state === 'duck' ? 80 : 118, 0, 0, Math.PI * 2); g.stroke(); g.restore();
  }
  if (p.armorItem) drawShieldIcon(g, x - p.facing * 4, y - (p.state === 'duck' ? 88 : 128), 13, T.armor.item, T.armor.mark);
}

function drawPlayer(g, p, x, y, dark, alpha, cosmeticTier = 1, loadout) {
  drawFigureState(g, getTheme(), { alpha, action: playerAction(p), phase: p.state === 'jump' ? p.animPhase : p.shootT > 0 ? 1 - p.shootT / 10 : p.animPhase,
    facing: p.facing, x, y, dark, role: 'hero', dead: p.state === 'dead', deadT: p.deadT, seed: Math.round(p.x) * 31 + Math.round(p.floor), cosmeticTier, outfit: loadout ? { ...heroOutfit(getTheme(), loadout), loadout } : undefined });
  drawArmor(g, getTheme(), p, x, y);
}

const ENEMY_ACTION = { emerge: 'idle', walk: 'walk', aim: 'shoot', shoot: 'shoot', dead: 'idle' };
function drawEnemy(g, T, world, cam, e) {
  const action = (e.state === 'aim' || e.state === 'shoot') && !e.aimHigh ? 'shootLow' : ENEMY_ACTION[e.state];
  drawFigureState(g, T, { action, phase: e.state === 'shoot' ? e.stateT / 10 : e.state === 'aim' ? 0.3 : e.animPhase, facing: e.facing,
    x: e.x, y: screenY(cam, e.floor), dark: silhouetteMode(T) && isFloorDark(world, e.floor), role: 'enemy',
    dead: e.state === 'dead', deadT: e.deadT, seed: e.id * 7919, alpha: e.state === 'emerge' ? Math.min(1, e.stateT / ENEMY_EMERGE_TICKS) : undefined,
    outfit: e.variant === 'fast' ? { ...enemyOutfit(T), color: T.enemy.fast, legs: T.enemy.fast } : undefined, shield: e.variant === 'shield' ? (shieldUp(e) ? 'up' : 'down') : false });
}

function drawBullet(g, T, world, cam, b) {
  if (silhouetteMode(T) && isFloorDark(world, b.floor)) return;   // in the dark only the muzzle flash shows
  const y = screenY(cam, b.floor) - (b.up ? UP_SHOT_PX : b.high ? 141 : 92);
  g.fillStyle = b.owner === 'player' ? T.bullet.player : T.bullet.enemy;
  neon(g, T, g.fillStyle); g.fillRect(b.x - 13, y - 2.5, 26, 5); noNeon(g);
}

// Call panel beside the shaft on the calling floor: lamp + the car's current floor + direction.
// A refused call blinks the lamp red on the floor where it was pressed.
function drawCallPanel(g, T, cam, el, shaft) {
  const blinkOn = el.refuseT > 0 && Math.floor(el.refuseT / 6) % 2 === 0;
  const showCall = !!el.call && !el.call.enemy;   // enemy-driven trips light no call lamp
  if (!showCall && !blinkOn) return;
  const floor = showCall ? el.call.floor : el.refuseFloor;
  const right = shaft.col < COLS - 1, x = right ? colX(shaft.col) + COL_PX + 6 : colX(shaft.col) - 62, y = screenY(cam, floor) - 250;
  rect(g, x, y, 56, 92, T.call.panel);
  g.strokeStyle = T.call.frame; g.lineWidth = 2; g.strokeRect(x, y, 56, 92);
  const lamp = showCall ? T.call.lamp : T.call.refused;
  neon(g, T, lamp); g.fillStyle = lamp; g.beginPath(); g.arc(x + 28, y + 20, 11, 0, Math.PI * 2); g.fill(); noNeon(g);
  if (!showCall) return;
  const up = el.y < floor;                          // car is below → coming up
  g.fillStyle = T.call.digit; g.beginPath();
  if (up) { g.moveTo(x + 28, y + 40); g.lineTo(x + 18, y + 50); g.lineTo(x + 38, y + 50); } else { g.moveTo(x + 28, y + 50); g.lineTo(x + 18, y + 40); g.lineTo(x + 38, y + 40); }
  g.closePath(); g.fill();
  g.font = `900 30px ${T.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(Math.round(el.y)), x + 28, y + 74);
}

function drawFlash(g, T, cam, fl) {
  const m = muzzlePoint({ action: fl.low ? 'shootLow' : 'shoot', phase: 0, facing: fl.facing }, { x: fl.x, y: screenY(cam, fl.floor), scale: FIG_SCALE });
  const glow = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, 90);
  glow.addColorStop(0, T.darkFloor.flashGlow); glow.addColorStop(1, T.darkFloor.flashFade);
  g.fillStyle = glow; g.beginPath(); g.arc(m.x, m.y, 90, 0, Math.PI * 2); g.fill();
  g.fillStyle = T.darkFloor.flash; g.beginPath();                  // star-shaped core
  for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = i % 2 ? 9 : 26; g.lineTo(m.x + Math.cos(a) * r * (fl.facing || 1), m.y + Math.sin(a) * r * 0.7); }
  g.closePath(); g.fill();
}

export function drawWorld(g, world, cam, opts = {}) {
  const T = getTheme(), b = world.building, p = world.player;
  const silMode = silhouetteMode(T);
  g.save();
  g.beginPath(); g.rect(0, 0, W, GAME_H); g.clip();
  const sky = g.createLinearGradient(0, 0, 0, GAME_H); sky.addColorStop(0, T.sky[0]); sky.addColorStop(1, T.sky[1]);
  g.fillStyle = sky; g.fillRect(0, 0, W, GAME_H);
  const lo = Math.max(0, Math.floor(cam.y - ANCHOR / FLOOR_PX - 1)), hi = Math.min(b.floors - 1, Math.ceil(cam.y + (GAME_H - ANCHOR) / FLOOR_PX + 1));
  for (let f = lo; f <= hi; f++) drawFloorBand(g, T, world, f, cam);
  drawHiddenDoors(g, T, world, cam, lo, hi, false);   // behind the figures, over the dark floor
  drawCameras(g, T, world, cam, lo, hi);
  drawItems(g, T, world, cam, lo, hi);
  drawHazards(g, T, world, cam, lo, hi);
  drawBombs(g, T, world, cam, lo, hi);
  rect(g, 0, screenY(cam, b.floors), W, SLAB + 10, T.roof);
  const ground = screenY(cam, 0) + SLAB;           // basement / ground below the exit floor
  if (ground < GAME_H) { rect(g, 0, ground, W, GAME_H - ground, T.ground.fill); for (let x = 30; x < W; x += 160) rect(g, x, ground + 60, 90, 10, T.ground.stripe); }
  world.elevators.forEach((el, i) => {
    const shaft = b.shafts[i], riding = p.state === 'ride' && p.ridingShaft === shaft.id;
    const dark = silMode && isFloorDark(world, Math.round(el.y));
    const box = carBox(el, shaft, cam);
    drawCarBack(g, T, el, box, dark, screenY(cam, shaft.maxFloor + 1) + SLAB + 18);
    if (riding) drawPlayer(g, p, box.x + box.w / 2, box.bottom - 6, dark, undefined, world.cosmeticTier ?? 1, opts.loadout);
    const rider = (world.enemies || []).find((e) => e.state === 'ride' && e.ridingShaft === shaft.id);
    if (rider) drawStickman(g, { action: 'idle', phase: 0, facing: rider.facing }, { x: box.x + box.w / 2, y: box.bottom - 6, scale: FIG_SCALE, role: 'enemy', silhouette: dark });
    drawCarFront(g, T, el, box, riding || !!rider, dark);
  });
  drawCallArrows(g, T, world, cam, lo, hi);        // on the shaft frame, over the cars, never behind the player
  for (const e of world.enemies || []) if (e.state !== 'ride') drawEnemy(g, T, world, cam, e);
  if (p.state === 'door') {                        // slipping into the doorway and back out
    const k = Math.min(p.doorT, DOOR_ENTER_TICKS - p.doorT) / 8;
    if (k < 1) drawPlayer(g, p, p.x, screenY(cam, p.floor), false, 1 - k, world.cosmeticTier ?? 1, opts.loadout);
  }
  if (p.state !== 'ride' && p.state !== 'door') drawPlayer(g, p, p.x, screenY(cam, p.floor) - jumpHeight(p), silMode && isFloorDark(world, Math.round(p.floor)), undefined, world.cosmeticTier ?? 1, opts.loadout);
  if (!silMode) {                                   // light theme: dim unlit floors over everything on them
    for (let f = lo; f <= hi; f++) if (isFloorDark(world, f)) rect(g, 0, screenY(cam, f + 1) + SLAB, W, screenY(cam, f) - screenY(cam, f + 1), T.darkFloor.band);
  }
  if (!silMode) drawHiddenDoors(g, T, world, cam, lo, hi, true);   // light theme: the glowing frame shows through the dim band
  for (const bl of world.bullets || []) drawBullet(g, T, world, cam, bl);
  world.elevators.forEach((el, i) => drawCallPanel(g, T, cam, el, b.shafts[i]));
  for (const fl of world.flashes || []) drawFlash(g, T, cam, fl);
  for (const h of hintSpots(world)) drawHintBubble(g, T, h.x, screenY(cam, h.floor) - h.up, h.kind, world.tick);
  // HUD
  rect(g, 0, 0, W, 112, T.hud.bar);
  g.fillStyle = T.hud.text; g.font = `900 38px ${T.font}`; g.textBaseline = 'middle';
  g.textAlign = 'left'; g.fillText(`${t('hud.floor')} ${Math.round(p.floor)}`, 28, 34);
  if (world.docs) { g.textAlign = 'center'; g.fillText(`${t('hud.docs')} ${world.docs.collected}/${world.docs.total}`, W / 2, 34); }
  if (world.score !== undefined) { g.textAlign = 'right'; g.fillText(`${t('hud.score')} ${world.score}`, W - 28, 34); }
  if (world.lives !== undefined) { g.textAlign = 'left'; g.fillText(`${t('hud.lives')} ${world.lives}`, 28, 80); }
  if (world.timeLeft !== undefined) { g.textAlign = 'right'; g.fillText(formatTime(world.timeLeft), W - 28, 80); }
  drawArmorHud(g, T, p);
  if ((p.cardT || 0) > 0 && (p.cardT > ARMOR_BLINK_TICKS || Math.floor(p.cardT / 10) % 2 === 0)) {
    g.fillStyle = T.card.body; g.font = `900 32px ${T.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`${t('hud.card')} ${Math.ceil(p.cardT / 60)}`, W * 0.72, 80);
  }
  if ((world.alarmT || 0) > 0 && Math.floor((world.tick || 0) / 8) % 2 === 0) {
    g.strokeStyle = T.alarm.edge; g.lineWidth = 18; g.strokeRect(9, 9, W - 18, GAME_H - 18);
    g.fillStyle = T.camera.alarmBeam; g.font = `900 34px ${T.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t('hud.alarm'), W * 0.28, 80);
  }
  drawMissionChips(g, T, world);
  drawMinigame(g, world, { loadout: opts.loadout, cosmeticTier: world.cosmeticTier ?? 1 });
  g.restore();
}

// Extra figure on a floor (dev stills now; enemies reuse this path in Task 7).
export function drawActor(g, world, cam, a) {
  const T = getTheme();
  drawStickman(g, { action: a.action, phase: a.phase ?? 0, facing: a.facing }, { x: a.x, y: screenY(cam, a.floor), scale: FIG_SCALE, role: a.role, tint: a.tint, silhouette: silhouetteMode(T) && isFloorDark(world, a.floor) });
}

export const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// title / clear / fail overlays on top of the game area (play draws nothing)
// escape: the hero's getaway car pulls out of the parking garage and drives off to the right
function drawEscape(g, T, ms) {
  const roadY = GAME_H * 0.86;
  rect(g, 0, roadY, W, GAME_H - roadY, T.escape.road);
  for (let x = ((ms * 0.6) % 160) - 160; x < W; x += 160) rect(g, W - x - 80, roadY + 60, 80, 8, T.ground.stripe);
  const cx = -220 + Math.min(1, ms / 2600) ** 2 * (W + 440);
  rect(g, cx, roadY - 70, 200, 50, T.escape.car);
  rect(g, cx + 40, roadY - 108, 110, 42, T.escape.car);
  rect(g, cx + 54, roadY - 100, 40, 28, T.escape.glass); rect(g, cx + 100, roadY - 100, 40, 28, T.escape.glass);
  drawStickman(g, { action: 'ride', phase: 0, facing: 1 }, { x: cx + 74, y: roadY - 40, scale: 0.34, role: 'hero' });
  for (const wx of [cx + 40, cx + 160]) { g.fillStyle = T.escape.wheel; g.beginPath(); g.arc(wx, roadY - 18, 22, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = T.escape.light; g.beginPath(); g.moveTo(cx + 200, roadY - 60); g.lineTo(cx + 420, roadY - 90); g.lineTo(cx + 420, roadY - 20); g.closePath(); g.save(); g.globalAlpha *= 0.25; g.fill(); g.restore();
}

// menu button: neon panel, label shrunk to fit the box (long translations)
function button(g, T, r, label, size = 40) { drawButton(g, T, r, label, { size }); }

// ms: time since the scene started (escape drive-off animation)
export function drawScene(g, scene, world, settings = {}, ms = 0) {
  if (scene === 'play') return;
  const T = getTheme();
  rect(g, 0, 0, W, GAME_H, T.banner.bg);
  const line = (txt, y, size, color) => { fitFont(g, T, txt, W - 80, size); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W / 2, y, W - 80); };
  if (scene === 'title') {
    const canContinue = ((settings.progress?.highestUnlockedLevel ?? 1) > 1) || ((settings.progress?.cleared?.length ?? 0) > 0);
    drawStickman(g, { action: 'shoot', phase: 0.6, facing: 1 }, { x: W / 2 - 40, y: GAME_H * 0.3, scale: 1.1, role: 'hero', cosmeticTier: settings.cosmeticTier ?? world.cosmeticTier ?? 1, loadout: settings.loadout });
    drawFloppy(g, T, W / 2 + 120, GAME_H * 0.24, 46);
    line(t('title.name'), GAME_H * 0.38, 76, T.banner.text);
    if (stageNumber(world.stageId)) line(`${t('hud.stage')} ${stageNumber(world.stageId)}`, GAME_H * 0.47, 54, T.hud.text);
    line(canContinue ? `${t('title.continue')} (${t('title.tap')})` : t('title.tap'), GAME_H * 0.56, 38, T.hud.text);
    button(g, T, TITLE_MAP_BTN, t('select.map'), 34);
    button(g, T, SETTINGS_ENTRY, t('title.settings'), 34);
    button(g, T, INTRO_ENTRY, t('title.intro'), 34);
    button(g, T, TITLE_CUSTOMIZE_BTN, t('custom.entry'), 34);
    return;
  }
  if (scene === 'select') {
    const curN = stageNumber(world.stageId) ?? 1;
    drawStageSelect(g, T, stageSelectModel(settings.progress ?? {}, {
      page: settings.selectPage ?? Math.floor((curN - 1) / 10),
      selected: settings.selectSelected ?? curN,
      seed: settings.selectSeed ?? 1,
    }));
    return;
  }
  if (scene === 'customize') {
    drawCustomize(g, T, {
      loadout: settings.loadout ?? {},
      drawHero: (hx, hy) => drawStickman(g, { action: 'idle', phase: (ms % 1200) / 1200, facing: 1 }, { x: hx, y: hy, scale: 1.25, role: 'hero', cosmeticTier: settings.cosmeticTier ?? world.cosmeticTier ?? 1, loadout: settings.loadout }),
    });
    return;
  }
  if (scene === 'promotion') {
    rect(g, 0, 0, W, GAME_H, T.ui.screen);              // opaque backdrop: prevents world bleed-through/double exposure
    const n = stageNumber(world.stageId) ?? 10;
    const rank = settings.nextRank ?? Math.floor(n / 10) + 1;
    const gearKey = `promo.gear.${Math.min(5, rank)}`;
    const P = T.promo, tMs = settings.promoLoop ? (ms % 3200) : Math.min(3200, ms), tSec = tMs / 1000;
    const tierColors = [T.cosmetic.tie, T.cosmetic.trim, T.cosmetic.vest, T.cosmetic.goggle, T.cosmetic.holo];
    const accent = tierColors[(rank - 1) % tierColors.length];
    // scrolling arcade grid + rising light streaks
    g.strokeStyle = P.grid; g.lineWidth = 2;
    const scrollY = (tMs * 0.08) % 80;
    for (let y = 260 + scrollY; y < GAME_H - 360; y += 80) { g.beginPath(); g.moveTo(60, y); g.lineTo(W - 60, y); g.stroke(); }
    for (let x = 120; x < W; x += 140) { g.beginPath(); g.moveTo(x, 260); g.lineTo(x, GAME_H - 360); g.stroke(); }
    g.fillStyle = P.streak;
    for (let i = 0; i < 8; i++) { const sx = 120 + i * 120, sy = GAME_H - 400 - ((tMs * 0.35 + i * 170) % 900); g.fillRect(sx, sy, 4, 80); }
    // vertical spotlight cone
    g.fillStyle = P.beam;
    g.beginPath(); g.moveTo(W / 2 - 120, 260); g.lineTo(W / 2 + 120, 260); g.lineTo(W / 2 + 300, 940); g.lineTo(W / 2 - 300, 940); g.closePath(); g.fill();
    // rotating & expanding rings
    const cx = W / 2, cy = 670, rBase = 170 + Math.sin(tSec * Math.PI) * 18;
    g.save(); g.strokeStyle = accent; g.lineWidth = 5;
    g.beginPath(); g.arc(cx, cy, rBase, tSec * 2, tSec * 2 + Math.PI * 1.4); g.stroke();
    g.strokeStyle = P.ring; g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, rBase + 28, -tSec * 1.5, -tSec * 1.5 + Math.PI * 1.2); g.stroke(); g.restore();
    // animated corner brackets
    g.strokeStyle = P.bracket; g.lineWidth = 6;
    for (const [bx, by, dx, dy] of [[60, 100, 1, 1], [W - 60, 100, -1, 1], [60, 1340, 1, -1], [W - 60, 1340, -1, -1]]) {
      g.beginPath(); g.moveTo(bx, by + dy * 48); g.lineTo(bx, by); g.lineTo(bx + dx * 48, by); g.stroke();
    }
    // 3-phase timeline: 0..0.8s equip punch, 0.8..2.0s promo pose, 2.0..3.2s badge stamp & confetti
    const punch = tSec < 0.8 ? 1 + Math.sin((tSec / 0.8) * Math.PI) * 0.22 : 1;
    if (tSec < 0.8) {
      g.fillStyle = accent;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + tSec * 4, dist = tSec * 220; g.fillRect(cx + Math.cos(a) * dist - 5, cy + Math.sin(a) * dist - 5, 10, 10); }
    }
    const poseMap = ['salute', 'inspect', 'victory', 'salute', 'victory'];
    const poseAction = tSec < 0.8 ? 'jump' : poseMap[(rank - 1) % poseMap.length];
    drawStickman(g, { action: poseAction, phase: (tMs % 1000) / 1000, facing: 1 }, { x: cx, y: 840, scale: 1.25 * punch, role: 'hero', cosmeticTier: rank, loadout: settings.loadout });
    if (tSec >= 2.0) {
      const k = Math.min(1, (tSec - 2.0) / 0.25), stScale = 1.6 - 0.6 * k;
      g.save(); g.translate(cx, 895); g.scale(stScale, stScale);
      rect(g, -170, -34, 340, 68, P.badge);
      g.strokeStyle = P.stamp; g.lineWidth = 5; g.strokeRect(-170, -34, 340, 68);
      fitFont(g, T, `${t('promo.agent')}${rank}`, 310, 40);
      g.fillStyle = P.stamp; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${t('promo.agent')}${rank}`, 0, 0);
      g.restore();
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, d = (tSec - 2.0) * 280;
        g.fillStyle = P.confetti[i % P.confetti.length];
        g.fillRect(cx + Math.cos(a) * d - 6, cy - 80 + Math.sin(a) * d - 6, 12, 12);
      }
    }
    // high-contrast semi-transparent backdrop behind info block
    g.save(); roundRect(g, 90, 990, W - 180, 325, 24); g.fillStyle = T.panel.bg; g.fill();
    g.strokeStyle = T.ui.btnEdge; g.lineWidth = 3; g.stroke(); g.restore();
    line(t('promo.title'), 155, 68, T.banner.text);
    line(`LV.${Math.max(1, rank - 1)} → LV.${rank}`, 225, 48, accent);
    line(`${t('promo.gear')}: ${t(gearKey)}`, 1040, 40, accent);
    line(t('promo.bonus'), 1110, 32, T.hud.text);
    line(`${t('promo.next')} ${n + 1}`, 1185, 38, T.hud.text);
    line(t('promo.skip'), 1270, 30, T.ui.dim);
    button(g, T, PROMO_CUSTOMIZE_BTN, t('custom.entry'), 34);
    return;
  }
  if (scene === 'settings') {
    const L = SETTINGS_LAYOUT;
    line(t('settings.title'), 230, 72, T.banner.text);
    button(g, T, L.tiltToggle, `${t('settings.tilt')}: ${t(settings.tilt ? 'settings.on' : 'settings.off')}`);
    if (settings.tiltDenied) line(t('settings.tiltDenied'), L.tiltToggle.y + L.tiltToggle.h + 30, 30, T.call.refused);
    line(`${t('settings.sensitivity')} ×${settings.tiltSensitivity ?? 1}`, L.sensDown.y + L.sensDown.h / 2, 36, T.hud.text);
    button(g, T, L.sensDown, '−', 64); button(g, T, L.sensUp, '+', 64);
    button(g, T, L.calibrate, t('settings.calibrate'), 34);
    button(g, T, L.difficulty, `${t('settings.difficulty')}: ${t(`difficulty.${['normal', 'hard'].includes(settings.difficulty) ? settings.difficulty : 'easy'}`)}`);
    button(g, T, L.controlsSide, `${t('settings.controls')}: ${t(settings.controlsSide === 'right' ? 'settings.controlsRight' : 'settings.controlsLeft')}`);
    button(g, T, L.muteToggle, `${t('settings.sound')}: ${t(settings.muted ? 'settings.off' : 'settings.on')}`);
    button(g, T, L.back, t('settings.back'));
    return;
  }
  if (scene === 'clear') drawEscape(g, T, ms);
  line(t(scene === 'clear' ? 'clear.title' : 'fail.title'), GAME_H * 0.34, 84, scene === 'clear' ? T.banner.text : T.call.refused);
  const failedM = scene === 'fail' && (world.missions || []).find((m) => m.state === 'failed');
  if (failedM) line(`${t('mission.failed')} ${missionLabel(failedM)}`, GAME_H * 0.41, 40, T.call.refused);
  line(`${t('hud.score')} ${world.score}`, GAME_H * 0.48, 54, T.hud.text);
  if (scene === 'clear') line(`${t('result.timeLeft')} ${formatTime(world.timeLeft)}`, GAME_H * 0.56, 40, T.hud.text);
  const n = stageNumber(world.stageId);
  if (n) line(`${t('hud.stage')} ${n}`, GAME_H * 0.27, 44, T.hud.text);
  const more = scene === 'clear' && nextStage(world.stageId);
  if (scene === 'clear' && n && !more) line(t('clear.final'), GAME_H * 0.63, 40, T.banner.text);
  line(t(more ? 'clear.next' : 'result.again'), GAME_H * 0.7, 36, T.hud.text);
}

// button icons, sized from the button radius and kept inside it: ◀▶▲▼ rounded arrows, FIRE a pistol in
// a sight ring, JUMP a double chevron over a ground line
function icon(g, T, name, b, on) {
  const s = b.r * 0.42, col = on ? T.controls.iconOn : T.controls.icon;
  g.fillStyle = col; g.strokeStyle = col; g.lineWidth = Math.max(6, b.r * 0.1); g.lineCap = 'round'; g.lineJoin = 'round';
  const tri = (ax, ay, bx, by, cx, cy) => { g.beginPath(); g.moveTo(b.x + ax, b.y + ay); g.lineTo(b.x + bx, b.y + by); g.lineTo(b.x + cx, b.y + cy); g.closePath(); g.fill(); g.stroke(); };
  if (name === 'LEFT') tri(-s, 0, s * 0.65, -s * 0.9, s * 0.65, s * 0.9);
  if (name === 'RIGHT') tri(s, 0, -s * 0.65, -s * 0.9, -s * 0.65, s * 0.9);
  if (name === 'UP') tri(0, -s, -s * 0.9, s * 0.65, s * 0.9, s * 0.65);
  if (name === 'DOWN') tri(0, s, -s * 0.9, -s * 0.65, s * 0.9, -s * 0.65);
  if (name === 'FIRE') {
    g.lineWidth = Math.max(4, b.r * 0.05);
    g.beginPath(); g.arc(b.x, b.y, s * 1.35, 0, Math.PI * 2); g.stroke();                       // sight ring
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.beginPath(); g.moveTo(b.x + dx * s * 1.15, b.y + dy * s * 1.15); g.lineTo(b.x + dx * s * 1.6, b.y + dy * s * 1.6); g.stroke(); }
    rect(g, b.x - s * 0.85, b.y - s * 0.42, s * 1.7, s * 0.42, col);                             // barrel + slide
    rect(g, b.x - s * 0.75, b.y - s * 0.05, s * 0.42, s * 0.8, col);                              // grip
    rect(g, b.x - s * 0.33, b.y + s * 0.05, s * 0.3, s * 0.12, col);                              // trigger guard
  }
  if (name === 'JUMP') {
    g.lineWidth = Math.max(7, b.r * 0.11);
    for (const dy of [-s * 0.55, s * 0.15]) { g.beginPath(); g.moveTo(b.x - s * 0.85, b.y + dy + s * 0.45); g.lineTo(b.x, b.y + dy - s * 0.4); g.lineTo(b.x + s * 0.85, b.y + dy + s * 0.45); g.stroke(); }
    g.lineWidth = Math.max(4, b.r * 0.05); g.beginPath(); g.moveTo(b.x - s, b.y + s * 0.95); g.lineTo(b.x + s, b.y + s * 0.95); g.stroke();
  }
}

export function drawControls(g, layout, isPressed) {
  const T = getTheme();
  rect(g, 0, CONTROLS_TOP, W, 1920 - CONTROLS_TOP, T.controls.bg);
  neon(g, T, T.controls.edge); rect(g, 0, CONTROLS_TOP, W, 3, T.controls.edge); noNeon(g);   // neon edge of the pad area
  for (const [name, b] of Object.entries(layout)) {
    const on = isPressed(name);
    // outer ring (neon and thicker when held), disk pressed in a little, faint inner rim, icon
    g.strokeStyle = on ? T.controls.onStroke : T.controls.stroke; g.lineWidth = on ? 7 : 4;
    if (on) neon(g, T, T.controls.onStroke);
    g.beginPath(); g.arc(b.x, b.y, b.r - 4, 0, Math.PI * 2); g.stroke();
    noNeon(g);
    g.fillStyle = on ? T.controls.onFill : T.controls.fill;
    g.beginPath(); g.arc(b.x, b.y, b.r - (on ? 16 : 10), 0, Math.PI * 2); g.fill();
    g.strokeStyle = T.controls.inner; g.lineWidth = 2;
    g.beginPath(); g.arc(b.x, b.y, b.r - 22, 0, Math.PI * 2); g.stroke();
    icon(g, T, name, b, on);
  }
}
