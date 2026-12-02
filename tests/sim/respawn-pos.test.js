import { test, expect } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { COL_PX, COLS } from '../../src/sim/constants.js';

const HALF_ZONE = 55, X_MIN = COL_PX / 2, X_MAX = COLS * COL_PX - COL_PX / 2;
const centre = (c) => c * COL_PX + COL_PX / 2;
const shaft = (id, col, min = 0, max = 2) => ({ id, col, kind: 'manual', minFloor: min, maxFloor: max, startFloor: 2 });
// board shaft `target` on floor 2 walking from x0 toward it; returns the checkpoint
function boardFrom(shafts, target, x0) {
  const def = { ...mini, shafts, doors: [], lights: [], spawn: { floor: 2, col: 0 } };
  const w = createWorld(def, 1); w.spawnT = 1e9;
  w.elevators.forEach((el, i) => { if (shafts[i].id !== target) Object.assign(el, { y: 0, doors: 'closed', parked: true }); else Object.assign(el, { y: 2, doors: 'open' }); });
  w.player.x = x0;
  const tx = centre(shafts.find((s) => s.id === target).col);
  const dir = x0 < tx ? BTN.RIGHT : BTN.LEFT;
  for (let i = 0; i < 200 && Math.abs(w.player.x - tx) >= 27; i++) step(w, dir);
  step(w, 0);
  expect(w.player.state).toBe('ride');
  return { cp: w.checkpoint, def };
}
const valid = (x, floor, shafts) => x >= X_MIN && x <= X_MAX && shafts.every((s) => floor < s.minFloor || floor > s.maxFloor || Math.abs(x - centre(s.col)) >= HALF_ZONE);

test('기본: 들어온 쪽 출입구 앞(통로 밖)', () => {
  const s = [shaft('A', 5)];
  const { cp } = boardFrom(s, 'A', 200);
  expect(cp.x).toBe(centre(5) - HALF_ZONE - 5);
  expect(valid(cp.x, cp.floor, s)).toBe(true);
});

test('옆 칸이 다른 통로면 반대쪽 출입구 앞으로', () => {
  const s = [shaft('L', 3, 0, 2), shaft('R', 4, 0, 2)];
  // walk in to R from the left: the left doorway of R is inside L's column
  const def0 = { ...mini, shafts: s, doors: [], lights: [], spawn: { floor: 2, col: 0 } };
  const w = createWorld(def0, 1); w.spawnT = 1e9;
  Object.assign(w.elevators[0], { y: 0, doors: 'closed', parked: true });   // L away → its column is walkable
  Object.assign(w.elevators[1], { y: 2, doors: 'open' });
  w.player.x = 200;
  for (let i = 0; i < 200 && Math.abs(w.player.x - centre(4)) >= 27; i++) step(w, BTN.RIGHT);
  step(w, 0);
  expect(w.player.ridingShaft).toBe('R');
  expect(valid(w.checkpoint.x, 2, s)).toBe(true);
  expect(w.checkpoint.x).toBeGreaterThan(centre(4));
});

test('양쪽이 다 막히면(통로 셋이 붙어 있음) 이전 체크포인트를 유지', () => {
  const s = [shaft('L', 3), shaft('M', 4), shaft('R', 5)];
  const def0 = { ...mini, shafts: s, doors: [], lights: [], spawn: { floor: 2, col: 0 } };
  const w = createWorld(def0, 1); w.spawnT = 1e9;
  const before = { ...w.checkpoint };
  Object.assign(w.elevators[0], { y: 0, doors: 'closed', parked: true });
  Object.assign(w.elevators[1], { y: 2, doors: 'open' });
  Object.assign(w.elevators[2], { y: 0, doors: 'closed', parked: true });
  w.player.x = 200;
  for (let i = 0; i < 200 && Math.abs(w.player.x - centre(4)) >= 27; i++) step(w, BTN.RIGHT);
  step(w, 0);
  expect(w.player.ridingShaft).toBe('M');
  expect(w.checkpoint).toEqual(before);
});

test('그 층을 다니지 않는 통로 칸은 막힌 것으로 보지 않는다', () => {
  const s = [shaft('L', 3, 5 - 5, 0), shaft('R', 4, 0, 2)];   // L only serves floor 0
  s[0] = { ...s[0], minFloor: 0, maxFloor: 1, startFloor: 0 };
  const def0 = { ...mini, shafts: s, doors: [], lights: [], spawn: { floor: 2, col: 0 } };
  const w = createWorld(def0, 1); w.spawnT = 1e9;
  Object.assign(w.elevators[0], { y: 0, doors: 'closed', parked: true });
  Object.assign(w.elevators[1], { y: 2, doors: 'open' });
  w.player.x = 200;
  for (let i = 0; i < 200 && Math.abs(w.player.x - centre(4)) >= 27; i++) step(w, BTN.RIGHT);
  step(w, 0);
  expect(w.checkpoint.x).toBe(centre(4) - HALF_ZONE - 5);
});
