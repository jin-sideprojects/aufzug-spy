// The whole game state advances only through step(world, cmd) at 60 Hz.
import { createRng } from './rng.js';
import { createBuilding } from './building.js';
import { dirY } from './input.js';
import { createElevator, stepElevator, useTuning } from './elevator.js';
import { createPlayer, stepPlayer } from './player.js';
import { createDocs, checkEscape } from './docs.js';
import { stepEnemy, stepSpawner } from './enemy.js';
import { stepBullets, stepKicks, stepCrush, stepDeaths, stepFlashes, stepLights } from './combat.js';
import { ENEMY_SPAWN_TICKS, LIVES, STAGE_SECONDS, COL_PX, TUNING } from './constants.js';
import { stepScore } from './score.js';
import { createItems, stepItems } from './items.js';
import { createBombs, stepBombs } from './bombs.js';
import { createMissions, stepMissions } from './missions.js';
import { stepMinigame } from './minigame.js';
import { createHazards, stepHazards } from './hazards.js';
import { stepSecurity } from './cameras.js';
import { worldDifficulty } from './difficulty.js';

export function rankForStage(stageId) {
  const m = /^stage(\d+)$/.exec(stageId || '');
  const n = m ? Number(m[1]) : 1;
  return Math.max(1, Math.floor((n - 1) / 10) + 1);
}

export function createWorld(def, seed) {
  const building = createBuilding(def);
  const rng = createRng(seed);
  const difficulty = worldDifficulty(def.difficulty);
  const timeLimit = (building.missions || []).find((m) => m.type === 'time')?.seconds ?? STAGE_SECONDS;
  const rank = rankForStage(def.id);
  return {
    stageId: def.id,
    stageSeed: seed,
    agentRank: rank,
    cosmeticTier: rank,
    tick: 0,
    status: 'playing',
    rng,
    difficulty,
    tuning: JSON.parse(JSON.stringify(TUNING)),   // frozen elevator feel values (hashed)
    building,
    elevators: building.shafts.map(createElevator),
    player: createPlayer(building.spawn),
    doors: building.doors.map((d) => ({ ...d, used: false, spawnRest: 0, ...(d.kind === 'hidden' ? { revealed: false } : {}), ...(d.kind === 'blue' ? { sealed: false } : {}) })),
    lastSpawnDoor: -1,
    docs: createDocs(building),
    items: createItems(building),
    bombs: createBombs(building),
    hazards: createHazards(building),
    alarmT: 0,                                   // round 5: ticks of alarm left (cameras, lasers)
    missions: createMissions(building),
    minigame: null,
    lights: building.lights.map((l) => ({ ...l, state: 'hanging', fallT: 0 })),
    floors: Array.from({ length: building.floors }, () => ({ darkTicks: 0 })), // Task 8: shot-out lights darken a floor
    flashes: [],                                                                 // muzzle flashes {floor, x, facing, low, ticks}
    enemies: [],
    nextEnemyId: 1,
    spawnT: rng.int(difficulty.spawnTicks[0], difficulty.spawnTicks[1]),
    bullets: [],
    prevCmd: 0,
    lives: LIVES,
    score: 0,
    timeLimit,
    timeLeft: timeLimit,
    checkpoint: { floor: building.spawn.floor, x: building.spawn.col * COL_PX + COL_PX / 2, facing: 1 },
    events: [],
  };
}

export function step(world, cmd) {
  if (world.status !== 'playing') return;
  useTuning(world.tuning);
  world.tick += 1;
  world.events = [];
  stepFlashes(world);
  stepLights(world);
  if (world.minigame) {
    stepMinigame(world, cmd);
    checkEscape(world, cmd);
    stepScore(world);
    stepMissions(world);
    world.prevCmd = cmd;
    return;
  }
  world.elevators.forEach((el, i) => stepElevator(el, el.rider === 'player' ? dirY(cmd) : 0, world.building.shafts[i]));
  stepPlayer(world, cmd);
  stepItems(world);
  stepBombs(world);
  stepSecurity(world);
  stepHazards(world);
  stepSpawner(world);
  for (const e of world.enemies) stepEnemy(world, e);
  stepBullets(world);
  stepCrush(world);
  stepKicks(world);
  stepDeaths(world);
  checkEscape(world, cmd);
  stepScore(world);
  stepMissions(world);
  world.prevCmd = cmd;
}

// ---- hashing: key-sorted JSON -> FNV-1a 32-bit, 8 hex chars ----
function sortedJson(v) {
  if (Array.isArray(v)) return `[${v.map(sortedJson).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined && typeof v[k] !== 'function')
      .map((k) => `${JSON.stringify(k)}:${sortedJson(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}
export function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
export const worldHash = (world) => fnv1a(sortedJson(world));
