// Player state machine: idle / walk / jump / duck on a corridor, ride inside an elevator.
// Shaft columns: walkable when no car overlaps this floor; a car that is aligned here with
// doors not closed is boarded on entry; any other car blocks like a wall.
import { BOARD_REACH_PX, COL_PX, COLS, TICK_HZ, WALK_SPEED, JUMP_TICKS, JUMP_HEIGHT_PX, DOORWAY_MARGIN_PX, ANIM_SECONDS, DOOR_TICKS, LATE_BOARD_WINDOW, CALL_RANGE_PX } from './constants.js';
import { BTN, has, dirX, dirY } from './input.js';
import { alignedFloor, requestCall, refuseCall } from './elevator.js';
import { tryEnterDoor, stepInDoor } from './docs.js';
import { servesFloor } from './building.js';
import { fireBullet } from './combat.js';
import { PLAYER_FIRE_COOLDOWN, SHOOT_POSE_TICKS, RESPAWN_OFFSET_PX, RUN_FACTOR, CALL_PRESS_TICKS } from './constants.js';

const X_MIN = COL_PX / 2, X_MAX = COLS * COL_PX - COL_PX / 2;
const HALF_ZONE = COL_PX / 2 + DOORWAY_MARGIN_PX;
const shaftCenter = (shaft) => shaft.col * COL_PX + COL_PX / 2;

export function createPlayer(spawn) {
  return { floor: spawn.floor, x: spawn.col * COL_PX + COL_PX / 2, vx: 0, state: 'idle', facing: 1, ridingShaft: null, animPhase: 0, jumpT: 0, exitLock: false, doorT: 0, fireCd: 0, shootT: 0, deadT: 0, running: false, lastExit: null, ducking: false, armorT: 0, armorItem: false };
}

// parabola instead of sin: plain arithmetic is bit-identical on every JS engine (ghosts, replays)
export const jumpHeight = (p) => { if (p.state !== 'jump') return 0; const t = p.jumpT / JUMP_TICKS; return 4 * JUMP_HEIGHT_PX * t * (1 - t); };

function advanceAnim(p) {
  if (p.state === 'jump') { p.animPhase = p.jumpT / JUMP_TICKS; return; }
  const sec = p.state === 'walk' && p.running ? ANIM_SECONDS.run : ANIM_SECONDS[p.state];
  p.animPhase = (p.animPhase + 1 / (sec * TICK_HZ)) % 1;
}

export function respawnSpotOk(world, floor, x) {
  if (x < X_MIN || x > X_MAX) return false;
  return world.building.shafts.every((s) => floor < s.minFloor || floor > s.maxFloor || Math.abs(x - shaftCenter(s)) >= HALF_ZONE);
}

function board(world, p, el, shaft) {
  // checkpoint: just outside this doorway on the side you came from; if that spot is off the map or
  // inside another shaft serving this floor, the other side; if both are bad, keep the old checkpoint
  const side = p.x < shaftCenter(shaft) ? -1 : 1;
  for (const s of [side, -side]) {
    const x = shaftCenter(shaft) + s * (HALF_ZONE + RESPAWN_OFFSET_PX);
    if (respawnSpotOk(world, el.y, x)) { world.checkpoint = { floor: el.y, x, facing: -s }; break; }
  }
  p.state = 'ride'; p.ridingShaft = shaft.id; p.x = shaftCenter(shaft); p.vx = 0; p.floor = el.y;
  p.exitLock = true;                               // the ◀/▶ that walked you in must be released before it can walk you out
  el.rider = 'player'; el.holdT = -1; el.parked = false;
  const reboard = p.lastExit && p.lastExit.shaftId === shaft.id && p.lastExit.floor === el.y;   // stepped out and back in: no bonus
  if (!reboard && el.doors === 'closing' && el.doorT / DOOR_TICKS >= 1 - LATE_BOARD_WINDOW) world.events.push({ type: 'lateBoard', shaftId: shaft.id });
  p.lastExit = null;
}

function stepRide(world, p, cmd) {
  const i = world.building.shafts.findIndex((s) => s.id === p.ridingShaft);
  const el = world.elevators[i], shaft = world.building.shafts[i];
  p.floor = el.y; p.x = shaftCenter(shaft);
  p.ducking = el.kind === 'auto' && dirY(cmd) < 0;     // nothing to drive in an auto car: ▼ ducks
  const dx = dirX(cmd);
  if (dx) p.facing = dx;
  if (!dx) p.exitLock = false;
  const f = alignedFloor(el);
  if (dx && !p.exitLock && f !== null && el.doors === 'open') {      // step out
    el.rider = null;
    p.lastExit = { shaftId: shaft.id, floor: f };
    Object.assign(p, { state: 'walk', ridingShaft: null, exitLock: false, ducking: false, floor: f, x: shaftCenter(shaft) + dx * (HALF_ZONE + 1), vx: dx * WALK_SPEED });
  }
}

const openFor = (el, p) => alignedFloor(el) === p.floor && el.doors !== 'closed' && el.rider === null;

// move along the corridor, resolving shaft columns crossed on the way. An open car's doorway can be
// walked into; the player is pulled in only within BOARD_REACH_PX of the shaft centre (half the old
// pull, which was the whole doorway). Jumping past an open car never boards it. Any other car
// standing here blocks like a wall at the doorway edge.
function walkTo(world, p, nx) {
  const { shafts } = world.building;
  for (let i = 0; i < shafts.length; i++) {
    const shaft = shafts[i], el = world.elevators[i], c = shaftCenter(shaft);
    const inside = (x) => Math.abs(x - c) < HALF_ZONE;
    const entering = !inside(p.x) && (inside(nx) || Math.sign(nx - c) !== Math.sign(p.x - c));
    if (Math.abs(el.y - p.floor) >= 1) continue;                                          // no car on this floor
    if (openFor(el, p)) {
      if (p.state !== 'jump' && Math.abs(nx - c) < BOARD_REACH_PX) { board(world, p, el, shaft); return; }
      continue;                                                                            // in the doorway / jumping past
    }
    if (!entering) continue;
    nx = p.x < c ? c - HALF_ZONE : c + HALF_ZONE;                                          // blocked by the car
  }
  p.x = Math.min(X_MAX, Math.max(X_MIN, nx));
}

// standing in a doorway whose car is no longer open for us (doors shut, taken, leaving): step back
// out to the corridor edge, so the player is never left inside the shaft column
function leaveDoorway(world, p) {
  world.building.shafts.forEach((shaft, i) => {
    const el = world.elevators[i], c = shaftCenter(shaft);
    // only a car standing still at this floor with doors shut (or taken); a moving car keeps the
    // crush / push-out rules
    if (Math.abs(p.x - c) >= HALF_ZONE || el.vy !== 0 || Math.abs(el.y - p.floor) > 0.06 || openFor(el, p)) return;
    p.x = p.x < c ? c - HALF_ZONE : c + HALF_ZONE;
  });
}

// index of a callable (non-auto) shaft whose doorway the player stands in front of, or -1
function callableShaftAt(world, p) {
  if (!Number.isInteger(p.floor)) return -1;
  return world.building.shafts.findIndex((s) => s.kind !== 'auto' && servesFloor(s, p.floor)
    && Math.abs(p.x - shaftCenter(s)) <= HALF_ZONE + CALL_RANGE_PX);
}

// FIRE (held = auto-fire every PLAYER_FIRE_COOLDOWN). Low shot while ducking. From a car only with doors open.
function stepFire(world, p, cmd) {
  if (p.fireCd > 0) p.fireCd -= 1;
  if (p.shootT > 0) p.shootT -= 1;
  if (!has(cmd, BTN.FIRE) || p.fireCd > 0) return;
  if (p.state === 'ride') {
    const i = world.building.shafts.findIndex((s) => s.id === p.ridingShaft), el = world.elevators[i];
    if (el.doors !== 'open' || alignedFloor(el) === null) return;
    fireBullet(world, { owner: 'player', floor: alignedFloor(el), x: p.x + p.facing * 20, facing: p.facing, high: true });
  } else if (['idle', 'walk', 'duck', 'jump'].includes(p.state)) {
    fireBullet(world, { owner: 'player', floor: p.floor, x: p.x, facing: p.facing, high: p.state !== 'duck', up: p.state === 'jump' });
  } else return;
  p.fireCd = PLAYER_FIRE_COOLDOWN; p.shootT = SHOOT_POSE_TICKS;
}

export function stepPlayer(world, cmd) {
  const p = world.player;
  if (p.state === 'dead') return;
  if (p.armorT > 0) p.armorT -= 1;
  stepPlayerMove(world, p, cmd);
  stepFire(world, p, cmd);
}

function stepPlayerMove(world, p, cmd) {
  if (p.state === 'ride') { stepRide(world, p, cmd); advanceAnim(p); return; }
  if (p.state === 'door') { stepInDoor(p); advanceAnim(p); return; }
  if (p.state !== 'jump') leaveDoorway(world, p);
  const pressedUp = (cmd & BTN.UP) & ~world.prevCmd;
  if (pressedUp && p.state !== 'jump' && tryEnterDoor(world)) { advanceAnim(p); return; } // a red door beats calling an elevator
  const dx = dirX(cmd), pressedJump = has(cmd, BTN.JUMP) && !has(world.prevCmd, BTN.JUMP);
  if (dx) p.facing = dx;
  // in front of a shaft, ▲/▼ call the elevator instead of ducking
  const callIdx = p.state === 'jump' ? -1 : callableShaftAt(world, p);
  const pressedUpDown = (cmd & (BTN.UP | BTN.DOWN)) & ~world.prevCmd;
  if (callIdx >= 0 && pressedUpDown) {
    const shaft = world.building.shafts[callIdx];
    const inColumn = Math.abs(p.x - shaftCenter(shaft)) < HALF_ZONE;          // standing in the shaft: a call would crush you
    const el = world.elevators[callIdx], btn = pressedUpDown & BTN.UP ? 'up' : 'down';
    const r = inColumn ? refuseCall(el, p.floor) : requestCall(el, p.floor, shaft);
    // which arrow was pressed (display only; ▲ and ▼ make the same call)
    if (r !== 'ignored') el.callPress = { floor: p.floor, btn, t: CALL_PRESS_TICKS };
    if (r === 'accepted') el.call.btn = btn;
    if (r === 'accepted' || r === 'opened') world.events.push({ type: 'call', shaftId: shaft.id, floor: p.floor });
    if (r === 'refused') world.events.push({ type: 'callRefused', shaftId: shaft.id, floor: p.floor });
  }
  const wantsDuck = dirY(cmd) < 0 && callIdx < 0;
  if (p.state === 'jump') {
    p.jumpT += 1;
    if (p.jumpT >= JUMP_TICKS) { p.state = 'idle'; p.jumpT = 0; }
  } else if (pressedJump) {
    p.state = 'jump'; p.jumpT = 1;
  } else if (wantsDuck) {
    p.state = 'duck';
  } else {
    p.state = dx ? 'walk' : 'idle';
  }
  p.running = p.state === 'walk' && has(cmd, BTN.RUN);
  p.vx = p.state === 'duck' ? 0 : dx * WALK_SPEED * (has(cmd, BTN.RUN) ? RUN_FACTOR : 1);
  if (p.vx) walkTo(world, p, p.x + p.vx / TICK_HZ);
  advanceAnim(p);
}
