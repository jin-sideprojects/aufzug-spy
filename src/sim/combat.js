// Bullets, hits, jump kicks, elevator crushing, deaths. All deterministic, fixed order:
// player first, then enemies in creation order.
import { COL_PX, TICK_HZ, FLOOR_PX, BULLET_SPEED, HIT_HALF_W, KICK_RANGE_PX, KICK_MIN_HEIGHT_PX, JUMP_CLEAR_PX, BODY_H, BULLET_H,
  CAR_H_FLOORS, DEATH_TICKS, ENEMY_REMOVE_TICKS, FLASH_TICKS, COLS } from './constants.js';
import { jumpHeight } from './player.js';

const centre = (col) => col * COL_PX + COL_PX / 2;

export function fireBullet(world, { owner, floor, x, facing, high }) {
  world.bullets.push({ floor, x: x + facing * 40, vx: facing * BULLET_SPEED, owner, high });
  world.flashes.push({ floor, x, facing, low: !high, ticks: FLASH_TICKS });
  world.events.push({ type: 'shot', owner, floor, x });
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
  e.state = 'dead'; e.deadT = 0;
  world.events.push({ type: 'enemyDown', id: e.id, cause });
}

// a car body standing in (or passing through) this floor at the bullet's height?
function carBlocks(world, b) {
  const h = b.floor + (b.high ? BULLET_H.high : BULLET_H.low);
  return world.building.shafts.some((s, i) => {
    const el = world.elevators[i];
    return Math.abs(b.x - centre(s.col)) < COL_PX / 2 && el.y <= h && h <= el.y + CAR_H_FLOORS;
  });
}

function playerHitBy(world, b) {
  const p = world.player;
  if (p.state === 'dead' || p.state === 'door' || p.floor !== b.floor || Math.abs(b.x - p.x) >= HIT_HALF_W) return false;
  if (b.high && p.state === 'duck') return false;
  if (!b.high && jumpHeight(p) >= JUMP_CLEAR_PX) return false;
  return true;
}

export function stepBullets(world) {
  const keep = [];
  for (const b of world.bullets) {
    b.x += b.vx / TICK_HZ;
    if (b.x < 0 || b.x > COLS * COL_PX || carBlocks(world, b)) continue;
    if (b.owner === 'player') {
      const e = world.enemies.find((e) => e.state !== 'dead' && e.floor === b.floor && Math.abs(b.x - e.x) < HIT_HALF_W);
      if (e) { killEnemy(world, e, 'shot'); continue; }
    } else if (playerHitBy(world, b)) { killPlayer(world, 'shot'); continue; }
    keep.push(b);
  }
  world.bullets = keep;
}

export function stepKicks(world) {
  const p = world.player;
  if (p.state !== 'jump' || jumpHeight(p) < KICK_MIN_HEIGHT_PX) return;
  for (const e of world.enemies) {
    if (e.state !== 'dead' && e.state !== 'emerge' && e.floor === p.floor && Math.abs(e.x - p.x) < KICK_RANGE_PX) killEnemy(world, e, 'kick');
  }
}

// any moving car overlapping someone standing in its shaft column crushes them
function crushedBy(el, shaft, floor, x, bottomPx, height) {
  if (el.vy === 0 || Math.abs(x - centre(shaft.col)) >= COL_PX / 2) return false;
  const lo = floor + bottomPx / FLOOR_PX, hi = lo + height;
  return el.y < hi && el.y + CAR_H_FLOORS > lo;
}

export function stepCrush(world) {
  const p = world.player;
  world.building.shafts.forEach((shaft, i) => {
    const el = world.elevators[i];
    if (!['dead', 'ride', 'door'].includes(p.state) && crushedBy(el, shaft, p.floor, p.x, jumpHeight(p), p.state === 'duck' ? BODY_H.duck : BODY_H.stand)) killPlayer(world, 'crush');
    for (const e of world.enemies) if (e.state !== 'dead' && crushedBy(el, shaft, e.floor, e.x, 0, BODY_H.stand)) killEnemy(world, e, 'crush');
  });
}

export function stepDeaths(world) {
  const p = world.player;
  if (p.state === 'dead') { p.deadT += 1; if (p.deadT >= DEATH_TICKS) world.status = 'lost'; }
  world.enemies = world.enemies.filter((e) => e.state !== 'dead' || e.deadT < ENEMY_REMOVE_TICKS);
}

export function stepFlashes(world) {
  for (const f of world.flashes) f.ticks -= 1;
  world.flashes = world.flashes.filter((f) => f.ticks > 0);
}
