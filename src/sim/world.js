// The whole game state advances only through step(world, cmd) at 60 Hz.
import { createRng } from './rng.js';
import { createBuilding } from './building.js';
import { dirY } from './input.js';
import { createElevator, stepElevator } from './elevator.js';
import { createPlayer, stepPlayer } from './player.js';
import { createDocs, checkEscape } from './docs.js';

export function createWorld(def, seed) {
  const building = createBuilding(def);
  return {
    stageId: def.id,
    tick: 0,
    status: 'playing',
    rng: createRng(seed),
    building,
    elevators: building.shafts.map(createElevator),
    player: createPlayer(building.spawn),
    doors: building.doors.map((d) => ({ ...d, used: false })),
    docs: createDocs(building),
    floors: Array.from({ length: building.floors }, () => ({ darkTicks: 0 })), // Task 8: shot-out lights darken a floor
    flashes: [],                                                                 // Task 7: muzzle flashes {floor, x, facing, ticks}
    prevCmd: 0,
    events: [],
  };
}

export function step(world, cmd) {
  if (world.status !== 'playing') return;
  world.tick += 1;
  world.events = [];
  world.elevators.forEach((el, i) => stepElevator(el, el.rider === 'player' ? dirY(cmd) : 0, world.building.shafts[i]));
  stepPlayer(world, cmd);
  checkEscape(world);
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
