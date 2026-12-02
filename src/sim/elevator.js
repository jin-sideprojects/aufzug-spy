// Elevators: y in floors (0.0 = floor 0), vy in floors/s, 60 Hz steps.
// doors: closed → opening(DOOR_TICKS) → open → closing(DOOR_TICKS) → closed. Never moves while doors are not closed.
import { TICK_HZ, TUNING as DEFAULT_TUNING, DOOR_TICKS, AUTO_WAIT_TICKS, CALL_HOLD_TICKS, CALL_REFUSE_TICKS } from './constants.js';

const DT = 1 / TICK_HZ;

// The feel numbers in use. world.step() selects the world's frozen copy (world.tuning) every tick,
// so a replay always runs with the values it was recorded with.
let TUNING = DEFAULT_TUNING;
export function useTuning(t) { TUNING = t || DEFAULT_TUNING; }

export function createElevator(shaft) {
  return { ...(shaft.stops ? { stops: [...shaft.stops] } : {}), shaftId: shaft.id, kind: shaft.kind, y: shaft.startFloor, vy: 0, doors: 'closed', doorT: 0, rider: null, dir: 1, waitT: 0,
    call: null, parked: false, holdT: -1, refuseT: 0, refuseFloor: -1, assist: null, press: null, callPress: null };
}

const nearest = (y) => Math.round(y);
const within = (y) => Math.abs(y - nearest(y)) <= TUNING.STOP_TOLERANCE + 1e-9;

// express shafts (el.stops) only stop at listed floors
const isStop = (el, f) => !el.stops || el.stops.includes(f);
const stopsOf = (el, shaft) => el.stops ?? Array.from({ length: shaft.maxFloor - shaft.minFloor + 1 }, (_, i) => shaft.minFloor + i);
// next stop strictly beyond y in direction dir (null at the end of the shaft)
function nextStop(el, shaft, y, dir) {
  const list = stopsOf(el, shaft);
  return dir > 0 ? list.find((f) => f > y + 1e-9) ?? null : [...list].reverse().find((f) => f < y - 1e-9) ?? null;
}
const nearestStop = (el, shaft, y) => stopsOf(el, shaft).reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));

export function alignedFloor(el) {
  return el.vy === 0 && within(el.y) && isStop(el, nearest(el.y)) ? nearest(el.y) : null;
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
    const autoFree = el.kind === 'auto' && el.rider !== 'player';
    const close = autoFree ? el.waitT >= AUTO_WAIT_TICKS - DOOR_TICKS : drive !== 0 || el.call !== null || hold;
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

// A car never stops between floors. On release it carries on to the next floor (stop) AHEAD: the first
// one at or beyond where plain braking would end, so it never slides back to a floor it just passed.
// (TUNING.STOP_ASSIST is no longer used for this; kept so old replays/tune panels still load.)
function chooseAssist(el, shaft) {
  const dir = Math.sign(el.vy), stopAt = el.y + dir * (el.vy * el.vy) / (2 * TUNING.ELEV_BRAKE);
  const list = stopsOf(el, shaft);
  const ahead = dir > 0 ? list.find((f) => f >= stopAt - 1e-9) : [...list].reverse().find((f) => f <= stopAt + 1e-9);
  return ahead ?? (dir > 0 ? shaft.maxFloor : shaft.minFloor);
}
const SNAP_BACK_SPEED = 0.8;   // floors/s: gliding back to a floor the car slid past

function stepAssist(el) {
  const dist = el.assist - el.y, dir = Math.sign(el.vy);
  if (Math.abs(dist) < 1e-6) { el.y = el.assist; el.assist = null; arrive(el); return; }
  if (dir !== 0 && Math.sign(dist) !== dir) {                 // slid past it: brake normally first
    el.vy = approach(el.vy, 0); el.y += el.vy * DT; return;
  }
  if (dir === 0) {                                             // stopped beyond it: glide back slowly
    const step = Math.sign(dist) * SNAP_BACK_SPEED * DT;
    if (Math.abs(step) >= Math.abs(dist)) { el.y = el.assist; el.assist = null; arrive(el); } else el.y += step;
    return;
  }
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
  if (drive === 0 && el.vy === 0) {
    if (within(el.y) && isStop(el, nearest(el.y))) { if (!el.parked) arrive(el); return; }
    el.assist = nearestStop(el, shaft, el.y); el.parked = false; stepAssist(el); return;   // between floors: glide to the nearest
  }
  el.vy = approach(el.vy, drive * TUNING.ELEV_SPEED[el.kind]);
  el.y += el.vy * DT;
  if (el.y >= shaft.maxFloor) { el.y = shaft.maxFloor; el.vy = 0; }
  if (el.y <= shaft.minFloor) { el.y = shaft.minFloor; el.vy = 0; }
  if (el.vy === 0) el.assist = null;
  if (drive === 0 && el.vy === 0 && within(el.y) && isStop(el, nearest(el.y))) arrive(el);
}

function stepAuto(el, shaft) {
  if (el.vy === 0 && within(el.y) && isStop(el, nearest(el.y))) {
    if (el.waitT === 0) { arrive(el); return; }          // just got here (or level start): open
    if (el.y >= shaft.maxFloor) el.dir = -1;             // waited: depart, reversing at the ends
    if (el.y <= shaft.minFloor) el.dir = 1;
    el.waitT = 0;
  }
  const target = el.stops ? nextStop(el, shaft, el.y, el.dir) ?? (el.dir > 0 ? shaft.maxFloor : shaft.minFloor) : el.dir > 0 ? Math.floor(el.y + 1e-9) + 1 : Math.ceil(el.y - 1e-9) - 1;
  const dist = Math.abs(target - el.y);
  const cap = Math.min(TUNING.ELEV_SPEED.auto, Math.sqrt(2 * TUNING.ELEV_BRAKE * dist));
  el.vy = el.dir * Math.min(cap, Math.abs(el.vy) + TUNING.ELEV_ACCEL * DT);
  el.y += el.vy * DT;
  if ((target - el.y) * el.dir <= 1e-9) arrive(el);
}

// drive: -1 | 0 | 1 from the rider (ignored by auto)
// Short press (≤ TAP_TICKS, door closing time included) = exactly one floor in that direction,
// done as a constant-speed trip; taps chain (each adds a floor). A longer hold drives by hand.
function trackPress(el, drive, shaft) {
  if (drive !== 0) {
    if (!el.press || el.press.dir !== drive) {
      const from = el.call?.tap ? el.call.floor : alignedFloor(el) ?? (drive > 0 ? Math.floor(el.y + 1e-9) : Math.ceil(el.y - 1e-9));
      el.press = { dir: drive, ticks: 0, from };
    }
    if (el.call?.tap) el.call = null;                 // back to hand control while held
    el.press.ticks += 1;
    return;
  }
  if (!el.press) return;
  const p = el.press; el.press = null;
  const target = el.stops ? nextStop(el, shaft, p.from, p.dir) : p.from + p.dir;   // a tap = the next floor the car stops at
  if (p.ticks <= TUNING.TAP_TICKS && target !== null && target >= shaft.minFloor && target <= shaft.maxFloor) {
    el.call = { floor: target, speed: TUNING.ELEV_SPEED[el.kind], tap: true }; el.assist = null;
  }
}

export function stepElevator(el, drive, shaft) {
  if (el.refuseT > 0) el.refuseT -= 1;
  if (el.callPress && el.callPress.t > 0) el.callPress.t -= 1;   // call-arrow display (el.press is the rider's tap)
  const playerDriving = el.rider === 'player';
  if (playerDriving) trackPress(el, drive, shaft);
  if (el.kind === 'auto' && !playerDriving && el.doors !== 'closed') el.waitT += 1;
  if (stepDoors(el, drive)) return;
  if (el.kind === 'auto' && !playerDriving) stepAuto(el, shaft);
  else stepManual(el, drive, shaft);
}

// A player at the doorway on `floor` presses ▲/▼. Returns 'ignored' | 'refused' | 'already' | 'opened' | 'accepted'.
export function refuseCall(el, floor) { el.refuseT = CALL_REFUSE_TICKS; el.refuseFloor = floor; return 'refused'; }

export function requestCall(el, floor, shaft) {
  if (el.kind === 'auto') return 'ignored';
  if (shaft && (floor < shaft.minFloor || floor > shaft.maxFloor)) return 'ignored';   // the shaft does not reach this floor
  if (!isStop(el, floor)) return 'ignored';                                             // express: passes this floor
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
  const dist = Math.abs(floor - el.y), base = TUNING.CALL_SPEED * (el.kind === 'cargo' ? 0.5 : 1);
  el.call = { floor, speed: base * (1 + Math.max(0, dist - 1) * 0.35) }; el.parked = false;
  return 'accepted';
}
