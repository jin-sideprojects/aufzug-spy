// Auto-elevator waits per stage. "Auto-only" floors are those the spawn cannot reach with manual and
// cargo cars alone (corridors span the whole width, so a floor is one node). For every auto shaft that
// serves auto-only floors it reports the worst wait to board and the worst door-to-door trip between
// a transfer floor (where the car meets another shaft) and the auto-only floors it serves, in both directions.
// Usage: node tools/autowait.mjs [stage01,stage02,...]
import fs from 'node:fs';
import { createElevator, stepElevator, alignedFloor, useTuning } from '../src/sim/elevator.js';
import { TUNING, TICK_HZ } from '../src/sim/constants.js';

const names = (process.argv[2] || Array.from({ length: 10 }, (_, i) => `stage${String(i + 1).padStart(2, '0')}`).join(',')).split(',');
useTuning(JSON.parse(JSON.stringify(TUNING)));

function reach(def, kinds) {
  const seen = new Set([def.spawn.floor]), queue = [def.spawn.floor];
  while (queue.length) {
    const f = queue.shift();
    for (const s of def.shafts) if (kinds.includes(s.kind) && f >= s.minFloor && f <= s.maxFloor) {
      for (let g = s.minFloor; g <= s.maxFloor; g++) if (!seen.has(g)) { seen.add(g); queue.push(g); }
    }
  }
  return seen;
}

// boardable[floor] = sorted ticks when the car stands at that floor with doors not closed, over `cycles` laps
function timeline(shaft) {
  const el = createElevator(shaft), lap = Math.ceil(2 * (shaft.maxFloor - shaft.minFloor) * (1 / TUNING.ELEV_SPEED.auto + 2) * TICK_HZ);
  const open = new Map();
  for (let t = 0; t < lap * 4; t++) {
    stepElevator(el, 0, shaft);
    const f = alignedFloor(el);
    if (f !== null && el.doors !== 'closed') { if (!open.has(f)) open.set(f, []); open.get(f).push(t); }
  }
  return { open, lap };
}

const next = (arr, t) => { for (const x of arr) if (x >= t) return x; return Infinity; };
const secs = (ticks) => (ticks / TICK_HZ).toFixed(1);

const rows = [];
for (const name of names) {
  const def = JSON.parse(fs.readFileSync(new URL(`../stages/${name}.json`, import.meta.url), 'utf8'));
  const noAuto = reach(def, ['manual', 'cargo']);
  const autoOnly = [];
  for (let f = 0; f < def.floors; f++) if (!noAuto.has(f)) autoOnly.push(f);
  const needs = new Set([...def.doors.filter((d) => d.kind === 'red').map((d) => d.floor), def.exit.floor]);
  if (!autoOnly.length) { rows.push({ name, all: 'none', shaft: '-', autoOnly: '-', needed: '-', wait: '-', trip: '-' }); continue; }
  for (const s of def.shafts.filter((s) => s.kind === 'auto')) {
    const served = autoOnly.filter((f) => f >= s.minFloor && f <= s.maxFloor);
    if (!served.length) continue;
    // transfer floors: where this car meets another shaft (manual, cargo or another auto)
    const transfers = []; for (let f = s.minFloor; f <= s.maxFloor; f++) if (def.shafts.some((o) => o !== s && f >= o.minFloor && f <= o.maxFloor)) transfers.push(f);
    const { open, lap } = timeline(s);
    const start = lap;                                  // measure on a settled lap
    let worstWait = 0, worstTrip = 0, worstPair = '';
    for (let t = start; t < start + lap; t++) {
      for (const f of [...served, ...transfers]) worstWait = Math.max(worstWait, next(open.get(f) || [], t) - t);
      for (const a of transfers) for (const b of served) for (const [x, y] of [[a, b], [b, a]]) {
        const board = next(open.get(x) || [], t), arrive = next((open.get(y) || []).filter((u) => u > board), board);
        if (arrive - t > worstTrip) { worstTrip = arrive - t; worstPair = `${x}→${y}`; }
      }
    }
    rows.push({ name, all: `${autoOnly[0]}-${autoOnly[autoOnly.length - 1]} (${autoOnly.length}), docs ${[...needs].filter((f) => autoOnly.includes(f) && f !== def.exit.floor).sort((a, b) => b - a).join(',')}${autoOnly.includes(def.exit.floor) ? ' + exit' : ''}`, shaft: `${s.id} auto ${s.minFloor}-${s.maxFloor}`, autoOnly: `${served[0]}-${served[served.length - 1]} (${served.length})`,
      needed: served.filter((f) => needs.has(f)).join(',') || 'none', transfer: transfers.join(',') || 'none',
      wait: secs(worstWait), trip: `${secs(worstTrip)} (${worstPair})` });
  }
}
console.log('| stage | floors unreachable without autos | auto shaft | its auto-only floors | docs/exit there | transfer floors | worst wait to board (s) | worst door-to-door (s) |');
console.log('|---|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.name} | ${r.all} | ${r.shaft} | ${r.autoOnly} | ${r.needed} | ${r.transfer ?? '-'} | ${r.wait} | ${r.trip} |`);
