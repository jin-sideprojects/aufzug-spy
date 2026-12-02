// Stage missions. A stage lists missions; the exit (green lobby door) opens only when every red-door
// document is collected AND every mission is satisfied. Kinds:
//   seal   {count} any N blue doors sealed, or {doors:[{floor,col}]} those doors   — achieve ('done')
//   hidden {}       go through the hidden door                                        — achieve
//   noHit  {allow}  hits so far ≤ allow (shots incl. armor-blocked, bombs, crushes)   — keep (fails)
//   time   {seconds} escape while timeLeft ≥ seconds                                  — keep (fails)
// state: pending → done (achieve kinds) | failed (keep kinds; ends the stage at once: missionFailed).
import { STAGE_SECONDS } from './constants.js';

export const MISSION_TYPES = ['seal', 'hidden', 'noHit', 'time'];
const ACHIEVE = new Set(['seal', 'hidden']);
const isInt = Number.isInteger;

// building.js: validated, normalised copies
export function validateMissions(list = [], doors, fail) {
  const blue = doors.filter((d) => d.kind === 'blue');
  return list.map((m) => {
    const bad = (why) => fail(`bad mission ${JSON.stringify(m)}: ${why}`);
    if (!MISSION_TYPES.includes(m.type)) bad('unknown type');
    if (m.type === 'seal') {
      if (m.doors) {
        if (!Array.isArray(m.doors) || !m.doors.length) bad('doors must be a non-empty list');
        for (const d of m.doors) if (!blue.some((b) => b.floor === d.floor && b.col === d.col)) bad(`no blue door at ${d.floor}:${d.col}`);
        return { type: 'seal', doors: m.doors.map((d) => ({ floor: d.floor, col: d.col })) };
      }
      if (!isInt(m.count) || m.count < 1 || m.count > blue.length) bad(`count must be 1..${blue.length}`);
      return { type: 'seal', count: m.count };
    }
    if (m.type === 'hidden') {
      if (!doors.some((d) => d.kind === 'hidden')) bad('the stage has no hidden door');
      return { type: 'hidden' };
    }
    if (m.type === 'noHit') {
      if (!isInt(m.allow) || m.allow < 0) bad('allow must be an integer ≥ 0');
      return { type: 'noHit', allow: m.allow };
    }
    if (!isInt(m.seconds) || m.seconds < 1 || m.seconds >= STAGE_SECONDS) bad(`seconds must be 1..${STAGE_SECONDS - 1}`);
    return { type: 'time', seconds: m.seconds };
  });
}

const targetOf = (m) => (m.type === 'seal' ? (m.doors ? m.doors.length : m.count) : m.type === 'hidden' ? 1 : m.type === 'noHit' ? m.allow : m.seconds);
export const createMissions = (building) => (building.missions || []).map((m) => ({ ...m, state: 'pending', progress: m.type === 'time' ? m.seconds : 0, target: targetOf(m) }));

function sealedCount(world, m) {
  if (m.doors) return m.doors.filter((t) => world.doors.some((d) => d.kind === 'blue' && d.sealed && d.floor === t.floor && d.col === t.col)).length;
  return world.doors.filter((d) => d.kind === 'blue' && d.sealed).length;
}

export function stepMissions(world) {
  if (world.status !== 'playing') return;
  world.missions.forEach((m, index) => {
    if (m.state !== 'pending') return;
    if (m.type === 'seal') m.progress = Math.min(m.target, sealedCount(world, m));
    else if (m.type === 'hidden') m.progress = world.doors.some((d) => d.kind === 'hidden' && d.used) ? 1 : 0;
    else if (m.type === 'noHit') m.progress += world.events.filter((e) => e.type === 'playerDown' || e.type === 'armorBlock').length;
    else m.progress = world.timeLeft;
    if (ACHIEVE.has(m.type) && m.progress >= m.target) { m.state = 'done'; world.events.push({ type: 'missionDone', index, mission: m.type }); }
    const failed = (m.type === 'noHit' && m.progress > m.allow) || (m.type === 'time' && m.progress <= 0);
    if (failed && world.status === 'playing') {
      m.state = 'failed'; world.status = 'lost';
      if (m.type === 'time') world.player.state = 'dead';
      world.events.push({ type: 'missionFailed', index, mission: m.type });
    }
  });
}

export const missionsComplete = (world) => (world.missions || []).every((m) => (ACHIEVE.has(m.type) ? m.state === 'done' : m.state !== 'failed'));
export const exitOpen = (world) => world.docs.collected >= world.docs.total && missionsComplete(world);
