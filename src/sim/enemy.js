// Enemies: emerge from blue doors, patrol, and when they see the player on their floor,
// aim (high or low, chosen by world.rng and shown by the pose) and fire.
// They treat elevator cars as walls (riding is a later feature).
import { COL_PX, COLS, TICK_HZ, ENEMY_SPEED, ENEMY_EMERGE_TICKS, ENEMY_AIM_TICKS, ENEMY_SIGHT_PX, ENEMY_KEEP_PX, ENEMY_HIGH_SHOT,
  ENEMY_FIRE_COOLDOWN, ENEMY_SPAWN_TICKS, MAX_ENEMIES, DOORWAY_MARGIN_PX, SHOOT_POSE_TICKS } from './constants.js';
import { fireBullet } from './combat.js';

const X_MIN = COL_PX / 2, X_MAX = COLS * COL_PX - COL_PX / 2, HALF_ZONE = COL_PX / 2 + DOORWAY_MARGIN_PX;
const centre = (col) => col * COL_PX + COL_PX / 2;
export const enemyAlive = (e) => e.state !== 'dead';

export function createEnemy(world, { floor, x, facing = 1 }) {
  const e = { id: world.nextEnemyId++, floor, x, state: 'emerge', facing, cooldown: ENEMY_FIRE_COOLDOWN / 2, stateT: 0, aimHigh: true, deadT: 0, animPhase: 0 };
  world.enemies.push(e);
  return e;
}

export function stepSpawner(world) {
  if (world.spawnT > 0) { world.spawnT -= 1; return; }
  world.spawnT = world.rng.int(ENEMY_SPAWN_TICKS[0], ENEMY_SPAWN_TICKS[1]);
  const blue = world.doors.filter((d) => d.kind === 'blue');
  if (!blue.length || world.enemies.filter(enemyAlive).length >= MAX_ENEMIES) return;
  const near = blue.filter((d) => Math.abs(d.floor - Math.round(world.player.floor)) <= 2);
  const pool = near.length ? near : blue;
  const d = pool[world.rng.int(0, pool.length - 1)];
  const x = centre(d.col);
  const e = createEnemy(world, { floor: d.floor, x, facing: world.player.x < x ? -1 : 1 });
  world.events.push({ type: 'enemySpawn', id: e.id, floor: d.floor, x });
}

const playerVisibleTo = (world, e) => {
  const p = world.player;
  return p.state !== 'dead' && p.state !== 'door' && p.floor === e.floor && Math.abs(p.x - e.x) <= ENEMY_SIGHT_PX;
};

// would stepping to nx walk into a shaft column that has a car on this floor?
function blocked(world, e, nx) {
  if (nx < X_MIN || nx > X_MAX) return true;
  return world.building.shafts.some((s, i) => {
    const c = centre(s.col), el = world.elevators[i];
    return Math.abs(el.y - e.floor) < 1 && Math.abs(nx - c) < HALF_ZONE && Math.abs(e.x - c) >= HALF_ZONE;
  });
}

function walk(world, e, dir) {
  const nx = e.x + (dir * ENEMY_SPEED) / TICK_HZ;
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
        if (e.cooldown === 0) { e.state = 'aim'; e.stateT = 0; e.aimHigh = world.rng.next() < ENEMY_HIGH_SHOT; break; }
        if (Math.abs(dx) > ENEMY_KEEP_PX) walk(world, e, e.facing);
      } else walk(world, e, e.facing);
      break;
    case 'aim':
      if (sees) e.facing = dx < 0 ? -1 : 1;
      if (e.stateT >= ENEMY_AIM_TICKS) {
        fireBullet(world, { owner: 'enemy', floor: e.floor, x: e.x, facing: e.facing, high: e.aimHigh });
        e.cooldown = ENEMY_FIRE_COOLDOWN * (world.floors[e.floor]?.darkTicks > 0 ? 2 : 1);
        e.state = 'shoot'; e.stateT = 0;
      }
      break;
    case 'shoot':
      if (e.stateT >= SHOOT_POSE_TICKS) { e.state = 'walk'; e.stateT = 0; }
      break;
    default: break;
  }
}
