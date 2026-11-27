// Elevators: y in floors (0.0 = floor 0), vy in floors/s, 60 Hz steps.
// doors: closed → opening(DOOR_TICKS) → open → closing(DOOR_TICKS) → closed. Never moves while doors are not closed.
import { TICK_HZ, TUNING as DEFAULT_TUNING, DOOR_TICKS, AUTO_WAIT_TICKS, CALL_HOLD_TICKS, CALL_REFUSE_TICKS } from './constants.js';

const DT = 1 / TICK_HZ;

// The feel numbers in use. world.step() selects the world's frozen copy (world.tuning) every tick,
// so a replay always runs with the values it was recorded with.
let TUNING = DEFAULT_TUNING;
export function useTuning(t) { TUNING = t || DEFAULT_TUNING; }

export function createElevator(shaft) {
  return { shaftId: shaft.id, kind: shaft.kind, y: shaft.startFloor, vy: 0, doors: 'closed', doorT: 0, rider: null, dir: 1, waitT: 0,
    call: null, parked: false, holdT: -1, refuseT: 0, refuseFloor: -1, assist: null };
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
    if (el.holdT >= 0 && el.rider === null) el.holdT += 1;
    const hold = el.holdT >= CALL_HOLD_TICKS && el.rider === null;        // called, nobody came: close and park
    const close = el.kind === 'auto' ? el.waitT >= AUTO_WAIT_TICKS - DOOR_TICKS : drive !== 0 || el.call !== null || hold;
    if (hold) { el.parked = true; el.holdT = -1; }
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

// called: glide at CALL_SPEED (cargo: half) to the calling floor, then open and start the hold timer
function stepCalled(el) {
  const target = el.call.floor, dir = Math.sign(target - el.y);
  el.vy = dir * (el.call.speed ?? TUNING.CALL_SPEED * (el.kind === 'cargo' ? 0.5 : 1));
  el.y += el.vy * DT;
  if (dir === 0 || (target - el.y) * dir <= 1e-9) { el.y = target; arrive(el); el.call = null; el.holdT = 0; }
}

// Stop assist: on release, if a floor lies within STOP_ASSIST ahead of the car (and inside the shaft),
// brake exactly onto it instead of stopping wherever the brake ends. Further away: plain braking.
function chooseAssist(el, shaft) {
  const dir = Math.sign(el.vy), y = el.y;
  const ahead = dir > 0 ? Math.floor(y + 1e-9) + 1 : Math.ceil(y - 1e-9) - 1;
  const near = Math.abs(y - Math.round(y)) <= 1e-9 ? null : ahead;
  if (near === null || near < shaft.minFloor || near > shaft.maxFloor) return null;
  return Math.abs(near - y) <= TUNING.STOP_ASSIST ? near : null;
}

function stepAssist(el) {
  const dist = el.assist - el.y, dir = Math.sign(el.vy);
  if (dir === 0 || Math.sign(dist) !== dir || Math.abs(dist) < 1e-6) { el.y = el.assist; el.assist = null; arrive(el); return; }
  const a = (el.vy * el.vy) / (2 * Math.abs(dist));
  const v = el.vy - dir * a * DT;
  el.vy = Math.sign(v) === dir && Math.abs(v) > 1e-6 ? v : 0;   // float residue counts as stopped
  el.y += el.vy * DT;
  if (el.vy === 0 || (el.assist - el.y) * dir <= 1e-6) { el.y = el.assist; el.assist = null; arrive(el); }
}

function stepManual(el, drive, shaft) {
  if (el.call) { stepCalled(el); return; }
  if (drive !== 0) { el.parked = false; el.assist = null; }
  if (drive === 0 && el.vy !== 0 && el.assist === null) el.assist = chooseAssist(el, shaft) ?? -1;
  if (drive === 0 && el.assist !== null && el.assist >= 0) { stepAssist(el); return; }
  if (drive === 0 && el.vy === 0) { if (within(el.y) && !el.parked) arrive(el); return; }
  el.vy = approach(el.vy, drive * TUNING.ELEV_SPEED[el.kind]);
  el.y += el.vy * DT;
  if (el.y >= shaft.maxFloor) { el.y = shaft.maxFloor; el.vy = 0; }
  if (el.y <= shaft.minFloor) { el.y = shaft.minFloor; el.vy = 0; }
  if (el.vy === 0) el.assist = null;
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
  if (el.refuseT > 0) el.refuseT -= 1;
  if (el.kind === 'auto' && el.doors !== 'closed') el.waitT += 1;
  if (stepDoors(el, drive)) return;
  if (el.kind === 'auto') stepAuto(el, shaft);
  else stepManual(el, drive, shaft);
}

// A player at the doorway on `floor` presses ▲/▼. Returns 'ignored' | 'refused' | 'already' | 'opened' | 'accepted'.
export function refuseCall(el, floor) { el.refuseT = CALL_REFUSE_TICKS; el.refuseFloor = floor; return 'refused'; }

export function requestCall(el, floor, shaft) {
  if (el.kind === 'auto') return 'ignored';
  if (shaft && (floor < shaft.minFloor || floor > shaft.maxFloor)) return 'ignored';   // the shaft does not reach this floor
  const refuse = () => refuseCall(el, floor);
  if (el.rider !== null) return refuse();
  if (el.call) return el.call.floor === floor ? 'already' : refuse();
  if (alignedFloor(el) === floor) {
    if (el.doors === 'closing') {                         // closing in your face: open again from where they are
      el.doors = 'opening'; el.doorT = DOOR_TICKS - el.doorT; el.parked = false; el.holdT = 0;
      return 'opened';
    }
    if (el.doors !== 'closed') return 'already';
    el.parked = false; arrive(el); el.holdT = 0;          // parked right here: just open
    return 'opened';
  }
  if (el.vy !== 0) return refuse();
  el.call = { floor }; el.parked = false;
  return 'accepted';
}
