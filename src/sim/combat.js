// Bullets, hits, jump kicks, elevator crushing, deaths. All deterministic, fixed order:
// player first, then enemies in creation order.
import { COL_PX, TICK_HZ, FLOOR_PX, BULLET_SPEED, HIT_HALF_W, KICK_RANGE_PX, KICK_MIN_HEIGHT_PX, JUMP_CLEAR_PX, BODY_H, BULLET_H,
  CAR_H_FLOORS, DEATH_TICKS, ENEMY_SPAWN_TICKS, DOORWAY_MARGIN_PX, ENEMY_REMOVE_TICKS, FLASH_TICKS, COLS, LIGHT_FALL_TICKS, DARK_TICKS, LIGHT_HIT_PX, LIGHT_CRUSH_PX } from './constants.js';
import { jumpHeight } from './player.js';
import { shieldUp } from './enemy.js';
import { rearmBombs } from './bombs.js';

const centre = (col) => col * COL_PX + COL_PX / 2;

// up: fired mid-jump — such a bullet can hit a hanging ceiling light on its floor
// ox: the shooter's x, kept for the first step only, so a target standing between the shooter and the
// muzzle (point-blank) is hit too instead of the bullet appearing past it
export function fireBullet(world, { owner, floor, x, facing, high, up = false }) {
  world.bullets.push({ floor, x: x + facing * 40, vx: facing * BULLET_SPEED, owner, high, up, ox: x });
  world.flashes.push({ floor, x, facing, low: !high, ticks: FLASH_TICKS });
  world.events.push({ type: 'shot', owner, floor, x });
}

// a shot that would hit the player: the timed armor (hidden door) blocks it first and is not used
// up; otherwise a carried armor item blocks it and is gone. Crushing is never blocked.
function armorAbsorbs(world) {
  const p = world.player;
  const source = p.armorT > 0 ? 'timed' : p.armorItem ? 'item' : null;
  if (!source) return false;
  if (source === 'item') p.armorItem = false;
  world.events.push({ type: 'armorBlock', source, floor: Math.round(p.floor), x: p.x });
  return true;
}

export function killPlayer(world, cause) {
  const p = world.player;
  if (p.state === 'dead') return;
  if (p.state === 'ride') {
    const i = world.building.shafts.findIndex((s) => s.id === p.ridingShaft);
    if (i >= 0) world.elevators[i].rider = null;
  }
  Object.assign(p, { state: 'dead', deadT: 0, vx: 0, ridingShaft: null });
  world.events.push({ type: 'playerDown', cause });
}

export function killEnemy(world, e, cause) {
  if (e.state === 'dead') return;
  if (e.state === 'ride') {                       // the car is free again and stops driving the dead enemy's trip
    const i = world.building.shafts.findIndex((s) => s.id === e.ridingShaft);
    if (i >= 0) {
      const el = world.elevators[i];
      el.rider = null;
      if (el.call?.enemy) el.call = null;          // moving: the stop assist brings it to the nearest floor and opens
      if (el.doors === 'open') el.holdT = 0;       // standing open: stays open for the player
    }
    e.ridingShaft = null;
  }
  e.state = 'dead'; e.deadT = 0;
  world.events.push({ type: 'enemyDown', id: e.id, cause });
}

// a car body standing in (or passing through) this floor at the bullet's height?
function carBlocks(world, b) {
  const h = b.floor + (b.up ? BULLET_H.up : b.high ? BULLET_H.high : BULLET_H.low);
  return world.building.shafts.some((s, i) => {
    const el = world.elevators[i];
    return el.doors !== 'open' && Math.abs(b.x - centre(s.col)) < COL_PX / 2 && el.y <= h && h <= el.y + CAR_H_FLOORS; // open doors let shots into the car
  });
}

// is a target at tx under the bullet: within HIT_HALF_W, or (first step) between the shooter and the bullet
function under(b, tx) {
  if (Math.abs(b.x - tx) < HIT_HALF_W) return true;
  if (b.ox === undefined) return false;
  const d = Math.sign(b.vx);
  return (tx - b.ox) * d > 0 && (b.x - tx) * d >= 0;
}

function playerHitBy(world, b) {
  const p = world.player;
  if (p.state === 'dead' || p.state === 'door' || p.floor !== b.floor || !under(b, p.x)) return false;
  if (b.high && (p.state === 'duck' || p.ducking)) return false;
  if (!b.high && jumpHeight(p) >= JUMP_CLEAR_PX) return false;
  return true;
}

export function stepBullets(world) {
  const keep = [];
  for (const b of world.bullets) {
    b.x += b.vx / TICK_HZ;
    if (b.x < 0 || b.x > COLS * COL_PX || carBlocks(world, b)) continue;
    if (b.owner === 'player' && b.up) {
      const l = world.lights.find((l) => l.state === 'hanging' && l.floor === b.floor && Math.abs(b.x - centre(l.col)) < LIGHT_HIT_PX);
      if (l) { l.state = 'falling'; l.fallT = 0; world.events.push({ type: 'lightShot', floor: l.floor, col: l.col }); continue; }
    }
    if (b.owner === 'player' && !b.up) {                      // a jump-shot flies over the enemies' heads
      const e = world.enemies.find((e) => e.state !== 'dead' && e.floor === b.floor && under(b, e.x));
      if (e && shieldUp(e) && Math.sign(b.vx) === -e.facing) { world.events.push({ type: 'shieldBlock', id: e.id, floor: b.floor, x: b.x }); continue; }
      if (e) { killEnemy(world, e, 'shot'); continue; }
    } else if (playerHitBy(world, b)) { if (!armorAbsorbs(world)) killPlayer(world, 'shot'); continue; }
    b.ox = undefined;
    keep.push(b);
  }
  world.bullets = keep;
}

export function stepKicks(world) {
  const p = world.player;
  if (p.state !== 'jump' || jumpHeight(p) < KICK_MIN_HEIGHT_PX) return;
  for (const e of world.enemies) {
    if (e.state !== 'dead' && e.state !== 'emerge' && e.state !== 'ride' && e.floor === p.floor && Math.abs(e.x - p.x) < KICK_RANGE_PX) killEnemy(world, e, 'kick');
  }
}

// any moving car overlapping someone standing in its shaft column crushes them
function crushedBy(el, shaft, floor, x, bottomPx, height) {
  if (el.vy === 0 || Math.abs(x - centre(shaft.col)) >= COL_PX / 2) return false;
  const lo = floor + bottomPx / FLOOR_PX, hi = lo + height;
  return el.y < hi && el.y + CAR_H_FLOORS > lo;
}

// A car coming DOWN onto someone crushes them; a car coming UP shoves them out to the nearest
// corridor side. Same rule for the player and enemies (an enemy dies only under a descending car).
export function stepCrush(world) {
  const p = world.player;
  world.building.shafts.forEach((shaft, i) => {
    const el = world.elevators[i];
    if (!['dead', 'ride', 'door'].includes(p.state) && crushedBy(el, shaft, p.floor, p.x, jumpHeight(p), p.state === 'duck' ? BODY_H.duck : BODY_H.stand)) {
      if (el.vy < 0) killPlayer(world, 'crush'); else pushOut(world, p, shaft);
    }
    for (const e of world.enemies) {
      if (e.state === 'dead' || e.state === 'ride' || !crushedBy(el, shaft, e.floor, e.x, 0, BODY_H.stand)) continue;
      if (el.vy < 0) killEnemy(world, e, 'crush'); else pushEnemyOut(world, e, shaft);
    }
  });
}

function pushEnemyOut(world, e, shaft) {
  const c = centre(shaft.col), half = COL_PX / 2 + DOORWAY_MARGIN_PX + 1, xMin = COL_PX / 2, xMax = COLS * COL_PX - COL_PX / 2;
  let side = e.x < c ? -1 : e.x > c ? 1 : -(e.facing || 1);
  if (c + side * half < xMin || c + side * half > xMax) side = -side;
  e.x = c + side * half;
  world.events.push({ type: 'enemyPushed', id: e.id, shaftId: shaft.id, x: e.x });
}

function pushOut(world, p, shaft) {
  const c = centre(shaft.col), half = COL_PX / 2 + DOORWAY_MARGIN_PX + 1, xMin = COL_PX / 2, xMax = COLS * COL_PX - COL_PX / 2;
  let side = p.x < c ? -1 : p.x > c ? 1 : -(p.facing || 1);
  let x = c + side * half;
  if (x < xMin || x > xMax) { side = -side; x = c + side * half; }      // shaft at the building edge: other side
  p.x = x;
  world.events.push({ type: 'playerPushed', shaftId: shaft.id, x });
}

export function stepDeaths(world) {
  const p = world.player;
  if (p.state === 'dead') { p.deadT += 1; if (p.deadT >= DEATH_TICKS) loseLife(world); }
  world.enemies = world.enemies.filter((e) => e.state !== 'dead' || e.deadT < ENEMY_REMOVE_TICKS);
}

export function stepFlashes(world) {
  for (const f of world.flashes) f.ticks -= 1;
  world.flashes = world.flashes.filter((f) => f.ticks > 0);
}

// floors relight over time; a falling light lands after LIGHT_FALL_TICKS, takes out enemies
// under it and darkens its floor for DARK_TICKS
export function stepLights(world) {
  for (const f of world.floors) if (f.darkTicks > 0) f.darkTicks -= 1;
  for (const l of world.lights) {
    if (l.state !== 'falling') continue;
    l.fallT += 1;
    if (l.fallT < LIGHT_FALL_TICKS) continue;
    l.state = 'broken';
    world.floors[l.floor].darkTicks = DARK_TICKS;
    world.events.push({ type: 'lightDown', floor: l.floor, col: l.col });
    for (const d of world.doors) if (d.kind === 'hidden' && d.floor === l.floor && !d.revealed) {   // the dark shows the hidden door, for good
      d.revealed = true;
      world.events.push({ type: 'hiddenReveal', floor: d.floor, col: d.col });
    }
    for (const e of world.enemies) if (e.state !== 'dead' && e.floor === l.floor && Math.abs(e.x - centre(l.col)) < LIGHT_CRUSH_PX) killEnemy(world, e, 'light');
  }
}

// after the death animation: next life at the checkpoint (documents and used doors stay),
// or game over. The floor is cleared of enemies and bullets so the restart is fair.
function loseLife(world) {
  world.lives -= 1;
  if (world.lives <= 0) { world.lives = 0; world.status = 'lost'; return; }
  const cp = world.checkpoint, p = world.player;
  Object.assign(p, { state: 'idle', floor: cp.floor, x: cp.x, facing: cp.facing, vx: 0, deadT: 0, jumpT: 0, doorT: 0, fireCd: 0, shootT: 0, ridingShaft: null, exitLock: false, ducking: false, armorT: 0, armorItem: false });
  world.enemies = []; world.bullets = []; world.flashes = [];
  rearmBombs(world);                              // the bombs are planted again
  for (const el of world.elevators) {            // cars the removed enemies were riding/driving are free again
    if (el.rider === 'enemy') el.rider = null;
    if (el.call?.enemy) el.call = null;
  }
  world.spawnT = world.rng.int(world.difficulty.spawnTicks[0], world.difficulty.spawnTicks[1]);
  world.events.push({ type: 'respawn', floor: cp.floor, x: cp.x });
}
