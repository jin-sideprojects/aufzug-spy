// Red doors hold the secret documents; collect them all, then reach the exit on floor 0.
import { exitOpen } from './missions.js';
import { startMinigame } from './minigame.js';
import { BTN } from './input.js';
import { COL_PX, DOOR_ENTER_TICKS, DOOR_REACH_PX, EXIT_REACH_PX, ARMOR_TICKS } from './constants.js';

const centre = (col) => col * COL_PX + COL_PX / 2;

export function createDocs(building) {
  return { total: building.doors.filter((d) => d.kind === 'red').length, collected: 0 };
}

// a blue door can be gone through (and sealed) unless it is sealed already or an enemy is just coming out of it
const emergingAt = (world, d) => world.enemies.some((e) => e.state === 'emerge' && e.floor === d.floor && Math.abs(e.x - centre(d.col)) <= DOOR_REACH_PX);
const enterable = (world, d) => (d.kind === 'red' && !d.used) || (d.kind === 'hidden' && d.revealed && !d.used)
  || (d.kind === 'blue' && !d.sealed && !emergingAt(world, d));

// Player pressed ▲ on a corridor: enter a door in reach. Red: a document. Revealed hidden door: bonus
// and the timed armor. Blue: sealed for good, no more enemies from it. Returns true if entered.
export function tryEnterDoor(world) {
  const p = world.player;
  const d = world.doors.find((d) => enterable(world, d) && d.floor === p.floor && Math.abs(p.x - centre(d.col)) <= DOOR_REACH_PX);
  if (!d) return false;
  if (d.kind === 'blue') {
    d.sealed = true;
    world.events.push({ type: 'doorSealed', floor: d.floor, col: d.col });
  } else if (d.kind === 'red') {
    d.used = true;
    world.docs.collected += 1;
    world.events.push({ type: 'docCollected', floor: d.floor, col: d.col });
  } else {
    d.used = true;
    world.events.push({ type: 'hiddenDoor', floor: d.floor, col: d.col });
    startMinigame(world);
  }
  Object.assign(p, { state: 'door', doorT: 0, vx: 0, jumpT: 0 });
  return true;
}

// inside a door: count down, then step back out where you went in
export function stepInDoor(p) {
  p.doorT += 1;
  if (p.doorT >= DOOR_ENTER_TICKS) { p.state = 'idle'; p.doorT = 0; }
}

export function checkEscape(world, cmd = 0) {
  const p = world.player, { exit } = world.building;
  if (!exitOpen(world)) return;                      // all documents and every mission
  if (p.state === 'ride' || p.state === 'door' || p.state === 'dead' || p.floor !== exit.floor) return;
  if (Math.abs(p.x - centre(exit.col)) > EXIT_REACH_PX) return;
  if (!((cmd & BTN.UP) & ~world.prevCmd)) return;
  world.status = 'won';
  world.events.push({ type: 'escape' });
}
