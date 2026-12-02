// Enemies: emerge from blue doors, patrol, and when they see the player on their floor,
// aim (high or low, chosen by world.rng and shown by the pose) and fire.
// Patrolling enemies board an empty car whose doors are open on their floor and ride toward the
// player's floor; when the doors open on the player's floor they step out already aiming.
// Any other car (closed, moving, occupied) is a wall to them.
import { COL_PX, COLS, TICK_HZ, ENEMY_SPEED, ENEMY_EMERGE_TICKS, ENEMY_AIM_TICKS, ENEMY_SIGHT_PX, ENEMY_KEEP_PX, ENEMY_HIGH_SHOT,
  ENEMY_FIRE_COOLDOWN, ENEMY_SPAWN_TICKS, MAX_ENEMIES, DOORWAY_MARGIN_PX, SHOOT_POSE_TICKS, ENEMY_RIDE_SPEED,
  DOOR_SPAWN_COOLDOWN, SPAWN_NEAR_FLOORS, SPAWN_MIN_PX, FAST_SPEED, FAST_AIM, SHIELD_SPEED,
  ALARM_SPAWN_FACTOR, ALARM_EXTRA_ENEMIES } from './constants.js';
import { alignedFloor, requestCall } from './elevator.js';
import { shaftStops, servesFloor } from './building.js';
import { fireBullet } from './combat.js';

const X_MIN = COL_PX / 2, X_MAX = COLS * COL_PX - COL_PX / 2, HALF_ZONE = COL_PX / 2 + DOORWAY_MARGIN_PX;
const centre = (col) => col * COL_PX + COL_PX / 2;
export const enemyAlive = (e) => e.state !== 'dead';
const canRide = (world, e) => world.difficulty.ridesElevators !== false && (world.alarmT > 0 ? e.id % 2 === 1 : e.id % 3 === 1);

// Variants: 'basic'; 'fast' walks FAST_SPEED× and aims FAST_AIM× as long; 'shield' walks
// SHIELD_SPEED× and its shield stops the player's shots from the front, except while it aims/fires.
export const VARIANTS = ['basic', 'fast', 'shield'];
export const shieldUp = (e) => e.variant === 'shield' && e.state !== 'aim' && e.state !== 'shoot' && e.state !== 'dead';
const speedOf = (world, e) => world.difficulty.speed * (e.variant === 'fast' ? FAST_SPEED : e.variant === 'shield' ? SHIELD_SPEED : 1);
const aimTicksOf = (world, e) => (e.variant === 'fast' ? Math.round(world.difficulty.aimTicks * FAST_AIM) : world.difficulty.aimTicks);

// the stage's variant mix; no world.rng draw when the stage has none (older stages replay unchanged)
function pickVariant(world) {
  const v = world.difficulty.variants;
  if (!v || !((v.fast || 0) + (v.shield || 0) > 0)) return 'basic';
  const r = world.rng.next();
  if (r < (v.fast || 0)) return 'fast';
  if (r < (v.fast || 0) + (v.shield || 0)) return 'shield';
  return 'basic';
}

export function createEnemy(world, { floor, x, facing = 1, variant = 'basic' }) {
  if (!VARIANTS.includes(variant)) throw new Error(`unknown enemy variant "${variant}"`);
  const e = { id: world.nextEnemyId++, variant, floor, x, state: 'emerge', facing, cooldown: Math.floor(world.difficulty.fireCooldown / 2), stateT: 0, aimHigh: true, deadT: 0, animPhase: 0, ridingShaft: null, dest: null };
  world.enemies.push(e);
  return e;
}

// Spawn rules (spread enemies over the building instead of one door next to the player):
// a door is usable if it rested DOOR_SPAWN_COOLDOWN since its last enemy, was not the last door
// used (when there is more than one), its floor has no live enemy outside a car, and it is not right beside the player.
// Doors within SPAWN_NEAR_FLOORS of the player are preferred; else any usable door; else skip.
// high or low shot. A smart enemy (difficulty.smart, normal/hard) sometimes counters the player's
// stance: low at a ducking hero, high at a jumping one (the aim pose still shows which). No extra
// world.rng draw when smart is off, so easy replays are unchanged.
function chooseAim(world) {
  const d = world.difficulty, p = world.player;
  if (d.smart && world.rng.next() < d.smart) {
    if (p.state === 'duck' || p.ducking) return false;
    if (p.state === 'jump') return true;
  }
  return world.rng.next() < d.highShot;
}

export function stepSpawner(world) {
  for (const d of world.doors) if (d.spawnRest > 0) d.spawnRest -= 1;
  if (world.spawnT > 0) { world.spawnT -= 1; return; }
  // alarm (cameras, lasers): sooner, more of them, from doors right around the player, several per floor
  const alarm = world.alarmT > 0;
  world.spawnT = world.rng.int(world.difficulty.spawnTicks[0], world.difficulty.spawnTicks[1]);
  if (alarm) world.spawnT = Math.max(1, Math.round(world.spawnT * ALARM_SPAWN_FACTOR));
  if (world.enemies.filter(enemyAlive).length >= world.difficulty.maxEnemies + (alarm ? ALARM_EXTRA_ENEMIES : 0)) return;
  const p = world.player, pf = Math.round(p.floor);
  const occupied = new Set(alarm ? [] : world.enemies.filter((e) => enemyAlive(e) && e.state !== 'ride').map((e) => e.floor));
  const usable = [], manyBlue = world.doors.filter((d) => d.kind === 'blue').length > 1;
  world.doors.forEach((d, i) => {
    if (d.kind !== 'blue' || d.sealed || d.spawnRest > 0 || (i === world.lastSpawnDoor && manyBlue) || occupied.has(d.floor)) return;
    if (d.floor === pf && Math.abs(centre(d.col) - p.x) < SPAWN_MIN_PX) return;
    usable.push(i);
  });
  const near = usable.filter((i) => Math.abs(world.doors[i].floor - pf) <= SPAWN_NEAR_FLOORS);
  const close = alarm ? usable.filter((i) => Math.abs(world.doors[i].floor - pf) <= 1) : [];
  const pool = close.length ? close : near.length ? near : usable;
  if (!pool.length) return;
  const di = pool[world.rng.int(0, pool.length - 1)], d = world.doors[di];
  d.spawnRest = DOOR_SPAWN_COOLDOWN; world.lastSpawnDoor = di;
  const x = centre(d.col);
  const e = createEnemy(world, { floor: d.floor, x, facing: p.x < x ? -1 : 1, variant: pickVariant(world) });
  world.events.push({ type: 'enemySpawn', id: e.id, floor: d.floor, x, door: di, variant: e.variant });
}

const playerVisibleTo = (world, e) => {
  const p = world.player;
  return p.state !== 'dead' && p.state !== 'door' && p.floor === e.floor && (world.alarmT > 0 || Math.abs(p.x - e.x) <= world.difficulty.sightPx);
};

// enemies walk freely back and forth regardless of elevator movement
function blocked(world, e, nx) {
  return nx < X_MIN || nx > X_MAX;
}

// floor an enemy rides to: the player's floor if this shaft reaches it, else another floor at random
function chooseDest(world, e, shaft, el) {
  if (el.call) return el.call.floor;
  const pf = Math.round(world.player.floor);
  if (pf !== e.floor && servesFloor(shaft, pf)) return pf;
  const floors = shaftStops(shaft).filter((f) => f !== e.floor);
  return floors[world.rng.int(0, floors.length - 1)];
}

// entering the doorway of an empty car that stands open on this floor → get in
function tryBoard(world, e, nx) {
  const { shafts } = world.building;
  for (let i = 0; i < shafts.length; i++) {
    const s = shafts[i], el = world.elevators[i], c = centre(s.col);
    if (Math.abs(nx - c) >= HALF_ZONE || Math.abs(e.x - c) < HALF_ZONE) continue;
    if (alignedFloor(el) !== e.floor || el.doors === 'closed' || el.rider !== null) continue;
    Object.assign(e, { state: 'ride', stateT: 0, ridingShaft: s.id, x: c, dest: chooseDest(world, e, s, el) });
    el.rider = 'enemy'; el.holdT = -1; el.parked = false;
    world.events.push({ type: 'enemyBoard', id: e.id, shaftId: s.id, floor: e.floor, dest: e.dest });
    return true;
  }
  return false;
}

function stepRide(world, e) {
  const i = world.building.shafts.findIndex((s) => s.id === e.ridingShaft), el = world.elevators[i], shaft = world.building.shafts[i];
  const c = centre(shaft.col), p = world.player;
  e.x = c; e.floor = el.y;
  const f = alignedFloor(el);
  if (f !== null && el.doors === 'open') {
    const playerHere = p.state !== 'dead' && p.state !== 'door' && p.floor === f;
    if (playerHere || f === e.dest) {                        // step out; face the player if they are right there
      let side = playerHere ? (p.x < c ? -1 : 1) : e.facing;
      let x = c + side * (HALF_ZONE + 1);
      if (x < X_MIN || x > X_MAX) { side = -side; x = c + side * (HALF_ZONE + 1); }
      Object.assign(e, { x, floor: f, facing: side, ridingShaft: null, dest: null, stateT: 0 });
      el.rider = null; el.holdT = 0;
      if (playerHere && e.cooldown === 0) { e.state = 'aim'; e.aimHigh = chooseAim(world); } else e.state = 'walk';
      world.events.push({ type: 'enemyExit', id: e.id, floor: f, faced: playerHere });
      return;
    }
  }
  if (el.kind !== 'auto' && !el.call && f !== e.dest && el.vy === 0 && (el.doors === 'open' || el.doors === 'closed')) {
    el.call = { floor: e.dest, speed: world.tuning.ELEV_SPEED[el.kind] * ENEMY_RIDE_SPEED, enemy: true };
  }
}

function walk(world, e, dir, canBoard = false) {
  const nx = e.x + (dir * speedOf(world, e)) / TICK_HZ;
  if (canBoard && canRide(world, e) && tryBoard(world, e, nx)) return;
  if (blocked(world, e, nx)) { e.facing = -dir; return; }
  e.x = nx; e.facing = dir;
  e.animPhase = (e.animPhase + 1 / (0.9 * TICK_HZ)) % 1;
}

function callForEnemy(el, shaft, floor) {
  if (el.kind === 'auto' || el.rider !== null || el.call || el.vy !== 0) return false;
  if (alignedFloor(el) === floor && el.doors !== 'closed') return false;
  const r = requestCall(el, floor, shaft);
  if (r === 'accepted' && el.call) el.call.enemy = true;
  return r === 'accepted' || r === 'opened';
}

// alarm: come for the player. Same floor → walk toward them; another floor → walk to the nearest shaft
// stopping here that also reaches the player's floor (else any shaft stopping here), call if manual, and ride it
function hunt(world, e) {
  const p = world.player, pf = Math.round(p.floor);
  if (pf === e.floor && p.state !== 'dead') { const dx = p.x - e.x; if (Math.abs(dx) > (world.difficulty.keepPx ?? ENEMY_KEEP_PX)) walk(world, e, dx < 0 ? -1 : 1); return; }
  if (!canRide(world, e)) { walk(world, e, e.facing, false); return; }
  const here = world.building.shafts.filter((s) => servesFloor(s, e.floor));
  const both = here.filter((s) => servesFloor(s, pf));
  const cands = both.length ? both : here;
  if (!cands.length) { walk(world, e, e.facing, true); return; }
  const s = cands.sort((a, b) => Math.abs(centre(a.col) - e.x) - Math.abs(centre(b.col) - e.x))[0];
  const i = world.building.shafts.indexOf(s), el = world.elevators[i], c = centre(s.col);
  const carOpen = alignedFloor(el) === e.floor && el.doors !== 'closed' && el.rider === null;
  if (carOpen) { walk(world, e, c === e.x ? e.facing : c < e.x ? -1 : 1, true); return; }
  const side = e.x < c ? -1 : 1;
  const waitX = Math.max(X_MIN, Math.min(X_MAX, c + side * (HALF_ZONE + 12)));
  if (Math.abs(e.x - waitX) > 4) walk(world, e, waitX < e.x ? -1 : 1, false);
  else {
    e.facing = -side;
    if (world.difficulty.ridesElevators !== false) callForEnemy(el, s, e.floor);
  }
}

function tryNormalCall(world, e) {
  if (!canRide(world, e) || e.stateT < 30) return false;
  const pf = Math.round(world.player.floor);
  if (pf === e.floor) return false;
  for (let i = 0; i < world.building.shafts.length; i++) {
    const s = world.building.shafts[i], el = world.elevators[i], c = centre(s.col);
    if (!servesFloor(s, e.floor) || !servesFloor(s, pf) || Math.abs(e.x - c) > HALF_ZONE + 20) continue;
    if (el.call?.enemy && el.call.floor === e.floor) { e.facing = c < e.x ? -1 : 1; return true; }
    if (Math.abs(e.x - c) >= HALF_ZONE && callForEnemy(el, s, e.floor)) { e.facing = c < e.x ? -1 : 1; return true; }
  }
  return false;
}

export function stepEnemy(world, e) {
  if (e.state === 'dead') { e.deadT += 1; return; }
  if (e.cooldown > 0) e.cooldown -= 1;
  e.stateT += 1;
  const sees = playerVisibleTo(world, e), dx = world.player.x - e.x;
  switch (e.state) {
    case 'emerge':
      if (e.stateT >= ENEMY_EMERGE_TICKS) { e.state = 'walk'; e.stateT = 0; }
      break;
    case 'walk':
      if (sees) {
        e.facing = dx < 0 ? -1 : 1;
        if (e.cooldown === 0) { e.state = 'aim'; e.stateT = 0; e.aimHigh = chooseAim(world); break; }
        if (Math.abs(dx) > (world.difficulty.keepPx ?? ENEMY_KEEP_PX)) walk(world, e, e.facing);
      } else if (world.alarmT > 0) hunt(world, e);
      else if (!tryNormalCall(world, e)) walk(world, e, e.facing, true);
      break;
    case 'ride':
      stepRide(world, e);
      break;
    case 'aim':
      if (sees) e.facing = dx < 0 ? -1 : 1;
      if (e.stateT >= aimTicksOf(world, e)) {
        fireBullet(world, { owner: 'enemy', floor: e.floor, x: e.x, facing: e.facing, high: e.aimHigh });
        e.cooldown = world.difficulty.fireCooldown * (world.floors[e.floor]?.darkTicks > 0 ? 2 : 1);
        e.state = 'shoot'; e.stateT = 0;
      }
      break;
    case 'shoot':
      if (e.stateT >= SHOOT_POSE_TICKS) { e.state = 'walk'; e.stateT = 0; }
      break;
    default: break;
  }
}
