import { test, expect } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { WALK_SPEED, RUN_FACTOR, TICK_HZ } from '../../src/sim/constants.js';
import { randomCmds, run } from './helpers.js';

test('BTN.RUN = 64, 달리면 WALK_SPEED * 1.6', () => {
  expect(BTN.RUN).toBe(64);
  expect(RUN_FACTOR).toBe(1.6);
  const w = createWorld(mini, 1); w.spawnT = 1e9; w.elevators[0].y = 0;
  const x0 = w.player.x;
  step(w, BTN.RIGHT | BTN.RUN);
  expect(w.player.x - x0).toBeCloseTo((WALK_SPEED * RUN_FACTOR) / TICK_HZ, 9);
  expect(w.player.running).toBe(true);
  step(w, BTN.RIGHT);
  expect(w.player.running).toBe(false);
});

test('RUN만으로는 움직이지 않는다', () => {
  const w = createWorld(mini, 1); const x0 = w.player.x;
  step(w, BTN.RUN);
  expect(w.player.x).toBe(x0);
});

test('BTN.RUN 추가 후에도 Task 2 결정론 테스트 통과(7비트 입력)', () => {
  const cmds = randomCmds(900, 31).map((c, i) => (i % 3 ? c | 64 : c));
  expect(run(mini, 9, cmds)).toBe(run(mini, 9, cmds));
});
