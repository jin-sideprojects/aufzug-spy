// StageDef -> Building (validated plain data). Floor 0 = bottom (exit), floors-1 = roof.
import { COLS } from './constants.js';

const KINDS = ['manual', 'auto', 'cargo'];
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
    return { id: s.id, col: s.col, kind: s.kind, minFloor: s.minFloor, maxFloor: s.maxFloor, startFloor: s.startFloor };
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
  if (!def.spawn || !inFloor(def.spawn.floor) || !inCol(def.spawn.col)) fail('bad spawn');
  if (!def.exit || def.exit.floor !== 0 || !inCol(def.exit.col)) fail('exit must be on floor 0');
  return { id: def.id, floors, shafts, doors, lights, spawn: { ...def.spawn }, exit: { ...def.exit } };
}
