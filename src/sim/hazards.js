// Jump hazards on a corridor (round 5), besides the bombs:
//   shock  electrified floor plate, live SHOCK_ON of every SHOCK_CYCLE ticks: touching it while live kills
//   drone  patrol drone rolling between two columns: running into it kills; jump over it
//   laser  ankle-height tripwire: breaking it sets off the alarm (no death) and it rests LASER_REST ticks;
//          the employee keycard lets you walk through
// Their motion is a function of world.tick (no state), so replays and stills are exact. Armor does not
// help, enemies are not affected; a respawn turns the lasers back on.
import { COL_PX, SHOCK_HALF_W, SHOCK_CYCLE, SHOCK_ON, SHOCK_CLEAR_PX, DRONE_SPEED, DRONE_HALF_W, DRONE_CLEAR_PX,
  LASER_HALF_W, LASER_CLEAR_PX, LASER_REST, TICK_HZ } from './constants.js';
import { jumpHeight } from './player.js';
import { killPlayer } from './combat.js';
import { raiseAlarm } from './cameras.js';

export const HAZARD_KINDS = ['shock', 'drone', 'laser'];
const centre = (col) => col * COL_PX + COL_PX / 2;
const EXPOSED = ['idle', 'walk', 'duck', 'jump'];

export const createHazards = (building) => (building.hazards || []).map((h) => ({ ...h, ...(h.kind === 'laser' ? { rest: 0 } : {}) }));

export const shockOn = (h, tick) => (tick + h.col * 37) % SHOCK_CYCLE < SHOCK_ON;

export function droneX(h, tick) {
  const a = centre(h.from), b = centre(h.to), len = Math.abs(b - a), dir = Math.sign(b - a);
  const k = (tick * DRONE_SPEED / TICK_HZ) % (2 * len);
  return k < len ? a + dir * k : b - dir * (k - len);
}

export function stepHazards(world) {
  for (const h of world.hazards) if (h.kind === 'laser' && h.rest > 0) h.rest -= 1;
  const p = world.player;
  if (!EXPOSED.includes(p.state)) return;
  const jh = jumpHeight(p);
  for (const h of world.hazards) {
    if (h.floor !== p.floor) continue;
    if (h.kind === 'shock' && jh < SHOCK_CLEAR_PX && shockOn(h, world.tick) && Math.abs(p.x - centre(h.col)) < SHOCK_HALF_W) {
      world.events.push({ type: 'shocked', floor: h.floor, col: h.col });
      killPlayer(world, 'shock');
      return;
    }
    if (h.kind === 'drone' && jh < DRONE_CLEAR_PX && Math.abs(p.x - droneX(h, world.tick)) < DRONE_HALF_W) {
      world.events.push({ type: 'droneHit', floor: h.floor, x: droneX(h, world.tick) });
      killPlayer(world, 'drone');
      return;
    }
    if (h.kind === 'laser' && h.rest === 0 && !(p.cardT > 0) && jh < LASER_CLEAR_PX && Math.abs(p.x - centre(h.col)) < LASER_HALF_W) {
      h.rest = LASER_REST;
      world.events.push({ type: 'laserTrip', floor: h.floor, col: h.col });
      raiseAlarm(world, 'laser');
    }
  }
}

export function rearmHazards(world) { for (const h of world.hazards) if (h.kind === 'laser') h.rest = 0; }
