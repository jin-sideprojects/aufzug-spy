// Enemies: emerge from blue doors, patrol, and when they see the player on their floor,
// aim (high or low, chosen by world.rng and shown by the pose) and fire.
// Patrolling enemies board an empty car whose doors are open on their floor and ride toward the
// player's floor; when the doors open on the player's floor they step out already aiming.
// Any other car (closed, moving, occupied) is a wall to them.
import { COL_PX, COLS, TICK_HZ, ENEMY_SPEED, ENEMY_EMERGE_TICKS, ENEMY_AIM_TICKS, ENEMY_SIGHT_PX, ENEMY_KEEP_PX, ENEMY_HIGH_SHOT,
  ENEMY_FIRE_COOLDOWN, ENEMY_SPAWN_TICKS, MAX_ENEMIES, DOORWAY_MARGIN_PX, SHOOT_POSE_TICKS, ENEMY_RIDE_SPEED, TUNING } from './constants.js';
import { alignedFloor } from './elevator.js';
import { fireBullet } from './combat.js';

const X_MIN = COL_PX / 2, X_MAX = COLS * COL_PX - COL_PX / 2, HALF_ZONE = COL_PX / 2 + DOORWAY_MARGIN_PX;
const centre = (col) => col * COL_PX + COL_PX / 2;
export const enemyAlive = (e) => e.state !== 'dead';

export function createEnemy(world, { floor, x, facing = 1 }) {
  const e = { id: world.nextEnemyId++, floor, x, state: 'emerge', facing, cooldown: world.difficulty.fireCooldown / 2, stateT: 0, aimHigh: true, deadT: 0, animPhase: 0, ridingShaft: null, dest: null };
  world.enemies.push(e);
  return e;
}

export function stepSpawner(world) {
  if (world.spawnT > 0) { world.spawnT -= 1; return; }
  world.spawnT = world.rng.int(world.difficulty.spawnTicks[0], world.difficulty.spawnTicks[1]);
  const blue = world.doors.filter((d) => d.kind === 'blue');
  if (!blue.length || world.enemies.filter(enemyAlive).length >= world.difficulty.maxEnemies) return;
  const near = blue.filter((d) => Math.abs(d.floor - Math.round(world.player.floor)) <= 2);
  const pool = near.length ? near : blue;
  const d = pool[world.rng.int(0, pool.length - 1)];
  const x = centre(d.col);
  const e = createEnemy(world, { floor: d.floor, x, facing: world.player.x < x ? -1 : 1 });
  world.events.push({ type: 'enemySpawn', id: e.id, floor: d.floor, x });
}

const playerVisibleTo = (world, e) => {
  const p = world.player;
  return p.state !== 'dead' && p.state !== 'door' && p.floor === e.floor && Math.abs(p.x - e.x) <= world.difficulty.sightPx;
};

// would stepping to nx walk into a shaft column that has a car on this floor?
function blocked(world, e, nx) {
  if (nx < X_MIN || nx > X_MAX) return true;
  return world.building.shafts.some((s, i) => {
    const c = centre(s.col), el = world.elevators[i];
    return Math.abs(el.y - e.floor) < 1 && Math.abs(nx - c) < HALF_ZONE && Math.abs(e.x - c) >= HALF_ZONE;
  });
}

// floor an enemy rides to: the player's floor if this shaft reaches it, else another floor at random
function chooseDest(world, e, shaft, el) {
  if (el.call) return el.call.floor;
  const pf = Math.round(world.player.floor);
  if (pf !== e.floor && pf >= shaft.minFloor && pf <= shaft.maxFloor) return pf;
  const floors = [];
  for (let f = shaft.minFloor; f <= shaft.maxFloor; f++) if (f !== e.floor) floors.push(f);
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
      if (playerHere && e.cooldown === 0) { e.state = 'aim'; e.aimHigh = world.rng.next() < world.difficulty.highShot; } else e.state = 'walk';
      world.events.push({ type: 'enemyExit', id: e.id, floor: f, faced: playerHere });
      return;
    }
  }
  if (el.kind !== 'auto' && !el.call && f !== e.dest && el.vy === 0 && (el.doors === 'open' || el.doors === 'closed')) {
    el.call = { floor: e.dest, speed: TUNING.ELEV_SPEED[el.kind] * ENEMY_RIDE_SPEED, enemy: true };
  }
}

function walk(world, e, dir, canBoard = false) {
  const nx = e.x + (dir * world.difficulty.speed) / TICK_HZ;
  if (canBoard && world.difficulty.ridesElevators !== false && tryBoard(world, e, nx)) return;
  if (blocked(world, e, nx)) { e.facing = -dir; return; }
  e.x = nx; e.facing = dir;
  e.animPhase = (e.animPhase + 1 / (0.9 * TICK_HZ)) % 1;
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
        if (e.cooldown === 0) { e.state = 'aim'; e.stateT = 0; e.aimHigh = world.rng.next() < world.difficulty.highShot; break; }
        if (Math.abs(dx) > ENEMY_KEEP_PX) walk(world, e, e.facing);
      } else walk(world, e, e.facing, true);
      break;
    case 'ride':
      stepRide(world, e);
      break;
    case 'aim':
      if (sees) e.facing = dx < 0 ? -1 : 1;
      if (e.stateT >= world.difficulty.aimTicks) {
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
