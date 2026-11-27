// Elevators: y in floors (0.0 = floor 0), vy in floors/s, 60 Hz steps.
// doors: closed → opening(DOOR_TICKS) → open → closing(DOOR_TICKS) → closed. Never moves while doors are not closed.
import { TICK_HZ, TUNING, DOOR_TICKS, AUTO_WAIT_TICKS } from './constants.js';

const DT = 1 / TICK_HZ;

export function createElevator(shaft) {
  return { shaftId: shaft.id, kind: shaft.kind, y: shaft.startFloor, vy: 0, doors: 'closed', doorT: 0, rider: null, dir: 1, waitT: 0 };
}

const nearest = (y) => Math.round(y);
const within = (y) => Math.abs(y - nearest(y)) <= TUNING.STOP_TOLERANCE + 1e-9;

export function alignedFloor(el) {
  return el.vy === 0 && within(el.y) ? nearest(el.y) : null;
}

function arrive(el) {
  el.y = nearest(el.y); el.vy = 0;
  el.doors = 'opening'; el.doorT = 0; el.waitT = 0;
}

// returns true if the doors were busy this tick (no movement)
function stepDoors(el, drive) {
  if (el.doors === 'opening' || el.doors === 'closing') {
    el.vy = 0;
    if (++el.doorT >= DOOR_TICKS) { el.doors = el.doors === 'opening' ? 'open' : 'closed'; el.doorT = 0; }
    return true;
  }
  if (el.doors === 'open') {
    el.vy = 0;
    const close = el.kind === 'auto' ? el.waitT >= AUTO_WAIT_TICKS - DOOR_TICKS : drive !== 0;
    if (close) { el.doors = 'closing'; el.doorT = 0; }
    return true;
  }
  return false;
}

// velocity toward target speed: ELEV_ACCEL to speed up, ELEV_BRAKE to slow down or reverse
function approach(v, target) {
  const slowing = v * target < 0 || Math.abs(target) < Math.abs(v);
  const rate = (slowing ? TUNING.ELEV_BRAKE : TUNING.ELEV_ACCEL) * DT;
  return v < target ? Math.min(target, v + rate) : Math.max(target, v - rate);
}

function stepManual(el, drive, shaft) {
  if (drive === 0 && el.vy === 0) { if (within(el.y)) arrive(el); return; }
  el.vy = approach(el.vy, drive * TUNING.ELEV_SPEED[el.kind]);
  el.y += el.vy * DT;
  if (el.y >= shaft.maxFloor) { el.y = shaft.maxFloor; el.vy = 0; }
  if (el.y <= shaft.minFloor) { el.y = shaft.minFloor; el.vy = 0; }
  if (drive === 0 && el.vy === 0 && within(el.y)) arrive(el);
}

function stepAuto(el, shaft) {
  if (el.vy === 0 && within(el.y)) {
    if (el.waitT === 0) { arrive(el); return; }          // just got here (or level start): open
    if (el.y >= shaft.maxFloor) el.dir = -1;             // waited: depart, reversing at the ends
    if (el.y <= shaft.minFloor) el.dir = 1;
    el.waitT = 0;
  }
  const target = el.dir > 0 ? Math.floor(el.y + 1e-9) + 1 : Math.ceil(el.y - 1e-9) - 1;
  const dist = Math.abs(target - el.y);
  const cap = Math.min(TUNING.ELEV_SPEED.auto, Math.sqrt(2 * TUNING.ELEV_BRAKE * dist));
  el.vy = el.dir * Math.min(cap, Math.abs(el.vy) + TUNING.ELEV_ACCEL * DT);
  el.y += el.vy * DT;
  if ((target - el.y) * el.dir <= 1e-9) arrive(el);
}

// drive: -1 | 0 | 1 from the rider (ignored by auto)
export function stepElevator(el, drive, shaft) {
  if (el.kind === 'auto' && el.doors !== 'closed') el.waitT += 1;
  if (stepDoors(el, drive)) return;
  if (el.kind === 'auto') stepAuto(el, shaft);
  else stepManual(el, drive, shaft);
}
