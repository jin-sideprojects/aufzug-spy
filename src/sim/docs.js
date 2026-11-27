// Red doors hold the secret documents; collect them all, then reach the exit on floor 0.
import { COL_PX, DOOR_ENTER_TICKS, DOOR_REACH_PX, EXIT_REACH_PX, ARMOR_TICKS } from './constants.js';

const centre = (col) => col * COL_PX + COL_PX / 2;

export function createDocs(building) {
  return { total: building.doors.filter((d) => d.kind === 'red').length, collected: 0 };
}

const enterable = (d) => (d.kind === 'red' && !d.used) || (d.kind === 'hidden' && d.revealed && !d.used);

// Player pressed ▲ on a corridor: enter a door in reach. Red: a document. Revealed hidden door: bonus
// and the timed armor. Returns true if entered.
export function tryEnterDoor(world) {
  const p = world.player;
  const d = world.doors.find((d) => enterable(d) && d.floor === p.floor && Math.abs(p.x - centre(d.col)) <= DOOR_REACH_PX);
  if (!d) return false;
  d.used = true;
  if (d.kind === 'red') {
    world.docs.collected += 1;
    world.events.push({ type: 'docCollected', floor: d.floor, col: d.col });
  } else {
    p.armorT = ARMOR_TICKS;
    world.events.push({ type: 'hiddenDoor', floor: d.floor, col: d.col });
  }
  Object.assign(p, { state: 'door', doorT: 0, vx: 0, jumpT: 0 });
  return true;
}

// inside a door: count down, then step back out where you went in
export function stepInDoor(p) {
  p.doorT += 1;
  if (p.doorT >= DOOR_ENTER_TICKS) { p.state = 'idle'; p.doorT = 0; }
}

export function checkEscape(world) {
  const p = world.player, { exit } = world.building;
  if (world.docs.collected < world.docs.total) return;
  if (p.state === 'ride' || p.state === 'door' || p.state === 'dead' || p.floor !== exit.floor) return;
  if (Math.abs(p.x - centre(exit.col)) > EXIT_REACH_PX) return;
  world.status = 'won';
  world.events.push({ type: 'escape' });
}
