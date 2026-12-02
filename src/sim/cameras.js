// Security cameras (round 5). A ceiling camera's light spot sweeps a corridor between two columns:
// it rests CAM_DWELL_TICKS on `from` (always a red door), travels at CAM_SPEED to `to`, rests, comes back.
// The motion is a function of world.tick. Standing in the light (corridor, lit floor, no keycard) sets off
// the alarm: for ALARM_TICKS enemies come sooner and in greater numbers and hunt the player (enemy.js).
// Timing promise: while the spot is away from the door, there is time to slip from just outside the light
// into the door, grab the documents and get back out (cameraWindow ≥ DOOR_RUN_TICKS + 1 s; stage tests).
import { COL_PX, TICK_HZ, WALK_SPEED, CAM_SPEED, CAM_DWELL_TICKS, CAM_SEE_PX, ALARM_TICKS, ALARM_FIRST_SPAWN,
  DOOR_ENTER_TICKS, DOOR_REACH_PX } from './constants.js';

const centre = (col) => col * COL_PX + COL_PX / 2;
const SEEN_STATES = ['idle', 'walk', 'duck', 'jump'];
const step = CAM_SPEED / TICK_HZ;

const travelTicks = (cam) => Math.abs(cam.to - cam.from) * COL_PX / step;
export const cameraPeriod = (cam) => 2 * travelTicks(cam) + 2 * CAM_DWELL_TICKS;

export function cameraSpot(cam, tick) {
  const a = centre(cam.from), b = centre(cam.to), dir = Math.sign(b - a), T = travelTicks(cam), D = CAM_DWELL_TICKS;
  const k = tick % cameraPeriod(cam);
  if (k < D) return a;
  if (k < D + T) return a + dir * (k - D) * step;
  if (k < 2 * D + T) return b;
  return b - dir * (k - 2 * D - T) * step;
}

// hide just outside the light at the door (CAM_SEE_PX + 1 away), walk into door reach, spend the time
// inside, walk back out: ticks spent exposed next to the door
const WALK_PER_TICK = WALK_SPEED / TICK_HZ;
export const DOOR_RUN_TICKS = 2 * Math.ceil((CAM_SEE_PX + 1 - DOOR_REACH_PX) / WALK_PER_TICK) + DOOR_ENTER_TICKS;

// longest stretch (ticks, cyclic) the spot stays at least CAM_SEE_PX away from the door at `from`
export function cameraWindow(cam) {
  const P = cameraPeriod(cam), door = centre(cam.from);
  let best = 0, run = 0;
  for (let t = 0; t < 2 * P; t++) {
    run = Math.abs(cameraSpot(cam, t) - door) >= CAM_SEE_PX ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return Math.min(best, P);
}

export function raiseAlarm(world, source) {
  const fresh = !(world.alarmT > 0);
  world.alarmT = ALARM_TICKS;
  if (!fresh) return;
  world.spawnT = Math.min(world.spawnT, ALARM_FIRST_SPAWN);
  world.events.push({ type: 'alarm', source, floor: Math.round(world.player.floor) });
}

// once per tick: alarm and keycard count down, then every camera looks
export function stepSecurity(world) {
  if (world.alarmT > 0) world.alarmT -= 1;
  const p = world.player;
  if (p.cardT > 0) { p.cardT -= 1; return; }
  if (!SEEN_STATES.includes(p.state)) return;
  for (const cam of world.building.cameras) {
    if (cam.floor !== p.floor || world.floors[cam.floor]?.darkTicks > 0) continue;
    if (Math.abs(p.x - cameraSpot(cam, world.tick)) < CAM_SEE_PX) { raiseAlarm(world, 'camera'); return; }
  }
}
