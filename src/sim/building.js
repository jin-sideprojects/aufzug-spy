// StageDef -> Building (validated plain data). Floor 0 = bottom (exit), floors-1 = roof.
import { COLS, COL_PX, DOORWAY_MARGIN_PX, CALL_RANGE_PX } from './constants.js';
import { ITEM_KINDS } from './items.js';
import { validateMissions } from './missions.js';

const KINDS = ['manual', 'auto', 'cargo'];

// Floors a shaft's car stops at: its optional "stops" list (express shaft), else every floor of its range.
// Elsewhere it only passes through: no doors, no calls, no boarding.
export const shaftStops = (s) => s.stops ?? Array.from({ length: s.maxFloor - s.minFloor + 1 }, (_, i) => s.minFloor + i);
export const servesFloor = (s, f) => f >= s.minFloor && f <= s.maxFloor && (!s.stops || s.stops.includes(f));
const fail = (msg) => { throw new Error(`stage: ${msg}`); };
const isInt = Number.isInteger;

export function createBuilding(def) {
  const { floors } = def;
  if (!isInt(floors) || floors < 2) fail('floors must be an integer >= 2');
  const inFloor = (f) => isInt(f) && f >= 0 && f < floors;
  const inCol = (c) => isInt(c) && c >= 0 && c < COLS;
  const ids = new Set();
  const shafts = (def.shafts || []).map((s) => {
    if (ids.has(s.id)) fail(`duplicate shaft id ${s.id}`);
    ids.add(s.id);
    if (!KINDS.includes(s.kind)) fail(`shaft ${s.id}: bad kind ${s.kind}`);
    if (!inCol(s.col)) fail(`shaft ${s.id}: col out of range`);
    if (!inFloor(s.minFloor) || !inFloor(s.maxFloor) || s.minFloor >= s.maxFloor) fail(`shaft ${s.id}: bad floor range`);
    if (!isInt(s.startFloor) || s.startFloor < s.minFloor || s.startFloor > s.maxFloor) fail(`shaft ${s.id}: startFloor out of range`);
    const out = { id: s.id, col: s.col, kind: s.kind, minFloor: s.minFloor, maxFloor: s.maxFloor, startFloor: s.startFloor };
    if (s.stops !== undefined) {
      const st = s.stops;
      if (!Array.isArray(st) || st.length < 2 || !st.every(isInt)) fail(`shaft ${s.id}: stops must be a list of floors`);
      if (st.some((f, i) => i > 0 && f <= st[i - 1])) fail(`shaft ${s.id}: stops must be ascending`);
      if (st[0] !== s.minFloor || st[st.length - 1] !== s.maxFloor) fail(`shaft ${s.id}: stops must start at minFloor and end at maxFloor`);
      if (!st.includes(s.startFloor)) fail(`shaft ${s.id}: startFloor must be one of its stops`);
      out.stops = [...st];
    }
    return out;
  });
  const doors = (def.doors || []).map((d) => {
    if (!inFloor(d.floor) || !inCol(d.col) || !['red', 'blue', 'hidden'].includes(d.kind)) fail(`bad door ${JSON.stringify(d)}`);
    // a hidden door shows up when its floor's light is shot down, so that floor needs a light
    if (d.kind === 'hidden' && !(def.lights || []).some((l) => l.floor === d.floor)) fail(`hidden door on floor ${d.floor} needs a light on that floor`);
    return { floor: d.floor, col: d.col, kind: d.kind };
  });
  const lights = (def.lights || []).map((l) => {
    if (!inFloor(l.floor) || !inCol(l.col)) fail(`bad light ${JSON.stringify(l)}`);
    return { floor: l.floor, col: l.col };
  });
  // items: off every shaft column serving that floor, and outside a manual/cargo call range (there ▼
  // calls the car instead of ducking, so the item could never be picked up)
  const seenItem = new Set();
  const items = (def.items || []).map((it) => {
    const bad = (why) => fail(`bad item ${JSON.stringify(it)}: ${why}`);
    if (!inFloor(it.floor) || !inCol(it.col)) bad('out of range');
    if (!ITEM_KINDS[it.kind]) bad('unknown kind');
    const key = `${it.floor}:${it.col}`;
    if (seenItem.has(key)) bad('duplicate');
    seenItem.add(key);
    const x = it.col * COL_PX + COL_PX / 2;
    for (const s of shafts) {
      if (!servesFloor(s, it.floor)) continue;
      const d = Math.abs(x - (s.col * COL_PX + COL_PX / 2)), half = COL_PX / 2 + DOORWAY_MARGIN_PX;
      if (d < half) bad('inside a shaft');
      if (s.kind !== 'auto' && d <= half + CALL_RANGE_PX) bad(`in shaft ${s.id}'s call range`);
    }
    return { floor: it.floor, col: it.col, kind: it.kind };
  });
  // bombs: off shaft columns and the columns beside a shaft serving that floor (where you step out of a
  // car or respawn), off doors, exit, spawn and items, one per spot
  const seenBomb = new Set();
  const bombs = (def.bombs || []).map((bm) => {
    const bad = (why) => fail(`bad bomb ${JSON.stringify(bm)}: ${why}`);
    if (!inFloor(bm.floor) || !inCol(bm.col)) bad('out of range');
    const key = `${bm.floor}:${bm.col}`;
    if (seenBomb.has(key)) bad('duplicate');
    seenBomb.add(key);
    for (const s of shafts) if (servesFloor(s, bm.floor) && Math.abs(bm.col - s.col) <= 1) bad(`at shaft ${s.id}`);
    for (const s of shafts) if (bm.col === s.col && bm.floor >= s.minFloor && bm.floor <= s.maxFloor) bad(`in shaft ${s.id}'s column`);
    if (doors.some((d) => d.floor === bm.floor && d.col === bm.col)) bad('on a door');
    if (items.some((i) => i.floor === bm.floor && i.col === bm.col)) bad('on an item');
    if (def.exit && def.exit.floor === bm.floor && def.exit.col === bm.col) bad('on the exit');
    if (def.spawn && def.spawn.floor === bm.floor && def.spawn.col === bm.col) bad('on the spawn');
    return { floor: bm.floor, col: bm.col };
  });
  const missions = validateMissions(def.missions || [], doors, fail);
  if (!def.spawn || !inFloor(def.spawn.floor) || !inCol(def.spawn.col)) fail('bad spawn');
  if (!def.exit || def.exit.floor !== 0 || !inCol(def.exit.col)) fail('exit must be on floor 0');
  return { id: def.id, floors, shafts, doors, lights, items, bombs, missions, spawn: { ...def.spawn }, exit: { ...def.exit } };
}
