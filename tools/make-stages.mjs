// Authoring tool for stages 02-10: shaft layouts are written by hand below; door and light columns
// are placed with a seeded rng (same output every run). Writes stages/stageNN.json.
// Usage: node tools/make-stages.mjs            (stage01 is hand-made and never touched)
// After running, check with `npm test` and `node tools/botrun.mjs stageNN 1,2,3,...`.
import fs from 'node:fs';
import { createRng } from '../src/sim/rng.js';
import { servesFloor } from '../src/sim/building.js';

const COLS = 12;
const M = (id, col, kind, minFloor, maxFloor, startFloor = maxFloor, stops) => ({ id, col, kind, minFloor, maxFloor, startFloor, ...(stops ? { stops } : {}) });
const range = (a, b, skip = []) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((f) => !skip.includes(f));

// curve: floors 16→20, shafts 3→4, cargo from stage 3, more autos/cargo later, docs 5→7.
// Round 3: every floor is reachable with manual/cargo cars alone (autos are shortcuts, never the only
// way: tools/autowait.mjs measured 25-38 s worst waits); one hidden door (on a lit floor) and 1-2 armor items.
// Round 4: missions per stage; stages 6 and 9 are single-transfer puzzles — an express shaft passes the
// spur floors, and only a short cargo spur (meeting the rest at ONE transfer floor) stops there. The hidden
// door and the blue door to seal sit on those spur floors.
const STAGES = [
  { n: 2, floors: 16, theme: 'office', difficulty: 'easy', free: true, reds: 5, missions: [{ type: 'seal', count: 1 }],
    shafts: [M('A', 2, 'manual', 9, 15), M('C', 6, 'auto', 4, 12, 8), M('B', 9, 'manual', 0, 9, 8)] },
  { n: 3, floors: 16, theme: 'hotel', difficulty: 'normal', free: true, reds: 6, missions: [{ type: 'hidden' }],
    shafts: [M('A', 2, 'manual', 10, 15), M('K', 6, 'cargo', 0, 11, 11), M('C', 9, 'auto', 0, 7, 4)] },
  { n: 4, floors: 17, theme: 'hotel', difficulty: 'normal', reds: 6, missions: [{ type: 'seal', count: 2 }],
    shafts: [M('A', 1, 'manual', 11, 16), M('C', 5, 'auto', 6, 13, 10), M('K', 8, 'cargo', 0, 8, 8), M('B', 10, 'manual', 3, 11, 5)] },
  { n: 5, floors: 17, theme: 'broadcast', difficulty: 'standard', reds: 6, missions: [{ type: 'time', seconds: 150 }],
    shafts: [M('A', 2, 'auto', 10, 16, 13), M('B', 5, 'manual', 5, 16), M('K', 7, 'cargo', 0, 7), M('C', 10, 'auto', 2, 10, 6)] },
  // puzzle: B (express) passes 4-5; only cargo spur K (3-5) stops there; transfer floor 3
  { n: 6, floors: 18, theme: 'broadcast', difficulty: 'standard', reds: 6, missions: [{ type: 'hidden' }, { type: 'sealSpur' }], spur: { floors: [4, 5], hidden: 4, seal: 5 },
    shafts: [M('A', 2, 'manual', 10, 17), M('C', 4, 'auto', 8, 15, 12), M('B', 7, 'manual', 0, 10, 10, range(0, 10, [4, 5])), M('K', 10, 'cargo', 3, 5, 3)] },
  { n: 7, floors: 18, theme: 'bank', difficulty: 'hard', reds: 6, missions: [{ type: 'noHit', allow: 2 }],
    shafts: [M('A', 1, 'auto', 11, 17, 14), M('B', 4, 'auto', 4, 13, 9), M('C', 7, 'manual', 0, 8), M('K', 10, 'cargo', 8, 17, 16)] },
  { n: 8, floors: 19, theme: 'bank', difficulty: 'hard', reds: 7, missions: [{ type: 'seal', count: 2 }, { type: 'time', seconds: 120 }],
    shafts: [M('A', 2, 'manual', 13, 18), M('C', 5, 'auto', 7, 15, 11), M('K', 8, 'cargo', 2, 13, 10), M('B', 10, 'manual', 0, 6)] },
  // puzzle: A (express) passes 13-14; only cargo spur K (12-14) stops there; transfer floor 12
  { n: 9, floors: 19, theme: 'lab', difficulty: 'elite', reds: 7, missions: [{ type: 'hidden' }, { type: 'sealSpur' }], spur: { floors: [13, 14], hidden: 13, seal: 14 },
    shafts: [M('A', 2, 'manual', 8, 18, 18, range(8, 18, [13, 14])), M('B', 4, 'auto', 3, 10, 6), M('C', 7, 'manual', 0, 8), M('K', 10, 'cargo', 12, 14, 12)] },
  { n: 10, floors: 20, theme: 'hq', difficulty: 'elite', reds: 7, missions: [{ type: 'noHit', allow: 2 }, { type: 'seal', count: 2 }],
    shafts: [M('A', 1, 'manual', 14, 19), M('C', 4, 'auto', 8, 16, 12), M('K', 7, 'cargo', 0, 14, 12), M('B', 10, 'auto', 0, 7, 3)] },
];

function build(s) {
  const rng = createRng(1000 + s.n);
  const top = s.floors - 1, shaftCols = new Set(s.shafts.map((x) => x.col));
  const used = new Map();                         // floor -> Set(col)
  const take = (floor, col) => { if (!used.has(floor)) used.set(floor, new Set()); used.get(floor).add(col); };
  const spawn = { floor: top, col: 0 }, exit = { floor: 0, col: 11 };
  take(spawn.floor, spawn.col); take(exit.floor, exit.col);
  const freeCol = (floor, avoid = new Set()) => {
    const cols = [];
    for (let c = 0; c < COLS; c++) if (!shaftCols.has(c) && !used.get(floor)?.has(c) && !avoid.has(c)) cols.push(c);
    return cols[rng.int(0, cols.length - 1)];
  };
  const doors = [];
  // documents spread evenly between the roof and the ground floor
  for (let k = 0; k < s.reds; k++) {
    let floor = Math.max(1, Math.min(top - 1, Math.round(top - 1 - ((top - 2) * k) / (s.reds - 1)) + rng.int(-1, 0)));
    while (s.spur?.floors.includes(floor)) floor += 1;           // documents stay off the spur floors
    const col = freeCol(floor); take(floor, col); doors.push({ floor, col, kind: 'red' });
  }
  // blue doors every 2-3 floors from just under the roof down to the ground, never on a document
  // floor (bot soak runs: a blue door beside a document was where most deaths happened)
  const redFloors = new Set(doors.map((d) => d.floor)), blueFloors = new Set();
  for (let f = top - 2; f >= 0; f -= rng.int(2, 3)) {
    let g = f;
    for (const t of [f, f - 1, f + 1]) if (t >= 0 && t < top && !redFloors.has(t) && !blueFloors.has(t)) { g = t; break; }
    if (redFloors.has(g) || blueFloors.has(g)) continue;
    blueFloors.add(g);
    // not beside a shaft that stops on this floor (where the player stands waiting for a car)
    const avoid = new Set(g === 0 ? [10, 11] : []);
    for (const x of s.shafts) if (servesFloor(x, g)) { avoid.add(x.col - 1); avoid.add(x.col + 1); }
    const col = freeCol(g, avoid) ?? freeCol(g); take(g, col); doors.push({ floor: g, col, kind: 'blue' });
  }
  // puzzle: the blue door to seal sits on its spur floor (not beside the spur shaft)
  if (s.spur && !blueFloors.has(s.spur.seal)) {
    const g = s.spur.seal, avoid = new Set();
    for (const x of s.shafts) if (servesFloor(x, g)) { avoid.add(x.col - 1); avoid.add(x.col + 1); }
    const col = freeCol(g, avoid) ?? freeCol(g); take(g, col); doors.push({ floor: g, col, kind: 'blue' }); blueFloors.add(g);
  }
  doors.sort((a, b) => b.floor - a.floor || a.col - b.col);
  const lights = [];
  for (let f = top - 1; f >= 1; f -= rng.int(2, 3)) {
    const cols = [];
    for (let c = 0; c < COLS; c++) if (!shaftCols.has(c)) cols.push(c);
    lights.push({ floor: f, col: cols[rng.int(0, cols.length - 1)] });
  }
  // hidden door: on a floor with a light, not a document floor nor the ground floor, not under the lamp
  if (s.spur && !lights.some((l) => l.floor === s.spur.hidden)) {     // the spur's hidden door needs a lamp to shoot
    const cols = []; for (let c = 0; c < COLS; c++) if (!shaftCols.has(c)) cols.push(c);
    lights.push({ floor: s.spur.hidden, col: cols[rng.int(0, cols.length - 1)] });
    lights.sort((a, b) => b.floor - a.floor);
  }
  const hiddenFloors = lights.map((l) => l.floor).filter((f) => f > 0 && f < top && !redFloors.has(f));
  const hf = s.spur ? s.spur.hidden : hiddenFloors[rng.int(0, hiddenFloors.length - 1)];
  const hcol = freeCol(hf, new Set(lights.filter((l) => l.floor === hf).map((l) => l.col)));
  take(hf, hcol); doors.push({ floor: hf, col: hcol, kind: 'hidden' });
  doors.sort((a, b) => b.floor - a.floor || a.col - b.col);
  // armor items: 1 (stages 2-5) or 2 (6-10), one per half of the building; off shaft columns, out of
  // manual/cargo call ranges (the neighbouring columns), not on a door
  const items = [], halves = s.n >= 6 ? [[Math.ceil(top / 2), top - 1], [1, Math.floor(top / 2)]] : [[1, top - 1]];
  for (const [a, b] of halves) {
    const f = rng.int(a, b), avoid = new Set();
    for (const x of s.shafts) if (servesFloor(x, f) && x.kind !== 'auto') { avoid.add(x.col - 1); avoid.add(x.col + 1); }
    const col = freeCol(f, avoid);
    if (col === undefined) continue;
    take(f, col); items.push({ floor: f, col, kind: 'armor' });
  }
  // corridor bombs (jump over them): 3 (stages 2-4), 4 (5-7), 5 (8-10). First on document floors,
  // between the red door and a shaft serving that floor (the walk you must make), then anywhere legal.
  // Legal: not on a shaft column or beside a shaft serving the floor, not on a door/item/spawn/exit.
  const nBombs = s.n <= 4 ? 3 : s.n <= 7 ? 4 : 5, bombs = [];
  const legal = (f, c) => c >= 0 && c < COLS && !used.get(f)?.has(c) && !shaftCols.has(c)
    && !s.shafts.some((x) => servesFloor(x, f) && Math.abs(x.col - c) <= 1);
  const reds = doors.filter((d) => d.kind === 'red');
  for (let k = 0, guard = 0; bombs.length < nBombs && guard < 200; guard++, k++) {
    let f, cands = [];
    if (k < reds.length * 4) {
      const d = reds[rng.int(0, reds.length - 1)]; f = d.floor;
      if (bombs.some((b) => b.floor === f)) continue;
      for (const x of s.shafts) if (servesFloor(x, f)) {
        const lo = Math.min(x.col, d.col), hi = Math.max(x.col, d.col);
        for (let c = lo + 1; c < hi; c++) if (legal(f, c)) cands.push(c);
      }
    } else {
      f = rng.int(1, top - 1);
      if (bombs.some((b) => b.floor === f)) continue;
      for (let c = 0; c < COLS; c++) if (legal(f, c)) cands.push(c);
    }
    if (!cands.length) continue;
    const c = cands[rng.int(0, cands.length - 1)];
    take(f, c); bombs.push({ floor: f, col: c });
  }
  bombs.sort((a, b) => b.floor - a.floor || a.col - b.col);
  // ---- round 5 (own rng, so everything above stays exactly as before) ----
  const r5 = createRng(5000 + s.n);
  const pick = (arr) => arr[r5.int(0, arr.length - 1)];
  // security cameras: 1 (stages 2-4), 2 (5-7), 3 (8-10), on document floors. The light rests on the red
  // door and sweeps 3 columns away from the side a shaft serving that floor comes in from.
  const nCams = s.n <= 4 ? 1 : s.n <= 7 ? 2 : 3, cameras = [];
  const camCands = [];
  for (const d of reds) for (const dir of [1, -1]) {
    const to = d.col + 3 * dir;
    if (to < 0 || to >= COLS) continue;
    if (!s.shafts.some((x) => servesFloor(x, d.floor) && Math.sign(x.col - d.col) === -dir)) continue;
    camCands.push({ floor: d.floor, from: d.col, to });
  }
  while (cameras.length < nCams && camCands.length) {
    const c = pick(camCands);
    camCands.splice(camCands.indexOf(c), 1);
    if (!cameras.some((k) => k.floor === c.floor)) cameras.push(c);
  }
  cameras.sort((a, b) => b.floor - a.floor);
  // jump hazards: shock plates, patrol drones, ankle lasers (same spot rules as the bombs), first on the
  // walk between a document's red door and a shaft serving that floor, then anywhere on floors 1..top-1
  const hazards = [];
  const walkCols = (f) => { const out = []; for (const d of reds.filter((r) => r.floor === f)) for (const x of s.shafts) if (servesFloor(x, f)) { for (let c = Math.min(x.col, d.col) + 1; c < Math.max(x.col, d.col); c++) if (legal(f, c)) out.push(c); } return out; };
  const anyCols = (f) => { const out = []; for (let c = 0; c < COLS; c++) if (legal(f, c)) out.push(c); return out; };
  const want = [['shock', 1 + (s.n >= 6 ? 1 : 0)], ['laser', 1 + (s.n >= 7 ? 1 : 0)], ['drone', (s.n >= 3 ? 1 : 0) + (s.n >= 8 ? 1 : 0)]];
  for (const [kind, n] of want) {
    for (let k = 0, guard = 0; k < n && guard < 300; guard++) {
      const onWalk = guard < 100, f = onWalk ? pick(reds).floor : r5.int(1, top - 1);
      if (hazards.some((h) => h.floor === f) || bombs.some((b) => b.floor === f)) continue;
      if (kind === 'drone') {
        // a 3-column patrol where there is room, else 2 columns
        const runsOf = (len) => { const r = []; for (let c = 0; c + len - 1 < COLS; c++) if (Array.from({ length: len }, (_, i) => legal(f, c + i)).every(Boolean)) r.push(c); return r; };
        const len = runsOf(3).length ? 3 : 2, runs = runsOf(len);
        const ok = onWalk ? runs.filter((c) => walkCols(f).some((w) => w >= c && w < c + len)) : runs;
        if (!ok.length) continue;
        const c = pick(ok); for (let i = 0; i < len; i++) take(f, c + i);
        hazards.push({ kind, floor: f, from: c, to: c + len - 1 });
      } else {
        const cands = onWalk ? walkCols(f) : anyCols(f);
        if (!cands.length) continue;
        const c = pick(cands); take(f, c); hazards.push({ kind, floor: f, col: c });
      }
      k += 1;
    }
  }
  // the employee keycard: at an end of a corridor, behind a shock plate (hard to get)
  const cardSpots = [];
  for (let f = 1; f < top; f++) {
    if (reds.some((d) => d.floor === f) || hazards.some((h) => h.floor === f)) continue;
    for (const [c, g] of [[0, 1], [0, 2], [11, 10], [11, 9]]) if (legal(f, c) && legal(f, g)) cardSpots.push({ f, c, g });
  }
  const cs = pick(cardSpots);
  take(cs.f, cs.c); take(cs.f, cs.g);
  items.push({ floor: cs.f, col: cs.c, kind: 'card' });
  hazards.push({ kind: 'shock', floor: cs.f, col: cs.g });
  hazards.sort((a, b) => b.floor - a.floor || (a.col ?? a.from) - (b.col ?? b.from));
  const id = `stage${String(s.n).padStart(2, '0')}`;
  const out = { id, floors: s.floors, difficulty: s.difficulty, theme: s.theme };
  if (s.free) out.free = true;
  const sealDoor = s.spur && doors.find((d) => d.kind === 'blue' && d.floor === s.spur.seal);
  const missions = (s.missions || []).map((m) => (m.type === 'sealSpur' ? { type: 'seal', doors: [{ floor: sealDoor.floor, col: sealDoor.col }] } : m));
  Object.assign(out, { shafts: s.shafts, doors, lights, items, bombs, hazards, cameras, missions, spawn, exit });
  return out;
}

// one object per line inside arrays, like the hand-made stage01.json
const fmt = (o) => JSON.stringify(o, null, 2).replace(/\{\n\s+([^{}\[\]]*?)\n\s+\}/g, (m, body) => `{ ${body.split(/,\n\s+/).join(', ')} }`);

for (const s of STAGES) {
  const def = build(s);
  fs.writeFileSync(new URL(`../stages/${def.id}.json`, import.meta.url), `${fmt(def)}\n`);
  console.log(`${def.id}: ${def.floors} floors, ${def.shafts.length} shafts, ${def.doors.filter((d) => d.kind === 'red').length} docs, ${def.doors.filter((d) => d.kind === 'blue').length} blue, ${def.lights.length} lights, hidden on ${def.doors.find((d) => d.kind === 'hidden').floor}, items ${def.items.map((i) => `${i.floor}:${i.col}`).join(' ')}, bombs ${def.bombs.map((b) => `${b.floor}:${b.col}`).join(' ')}, cams ${def.cameras.map((c) => `${c.floor}:${c.from}>${c.to}`).join(' ')}, hazards ${def.hazards.map((h) => `${h.kind[0]}${h.floor}:${h.col ?? `${h.from}-${h.to}`}`).join(' ')}`);
}
