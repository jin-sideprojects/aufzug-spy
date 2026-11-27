import { test, expect } from 'vitest';
import { createLoop, MAX_CATCHUP_TICKS } from '../../src/game/loop.js';

const STEP = 1000 / 60;
const make = () => { const c = { ticks: 0, draws: [] }; c.loop = createLoop({ onTick: () => { c.ticks++; }, onDraw: (a) => c.draws.push(a) }); return c; };

test('16.7ms마다 1틱', () => {
  const c = make();
  c.loop.feed(1000);
  for (let i = 1; i <= 60; i++) c.loop.feed(1000 + i * STEP + 0.01);
  expect(c.ticks).toBe(60);
  expect(c.draws.every((a) => a >= 0 && a < 1)).toBe(true);
});

test('feed 사이 10초가 흘러도 최대 5틱만 진행', () => {
  expect(MAX_CATCHUP_TICKS).toBe(5);
  const c = make();
  c.loop.feed(0);
  c.loop.feed(10000);
  expect(c.ticks).toBeLessThanOrEqual(5);
  const before = c.ticks;
  c.loop.feed(10000 + STEP + 0.01);            // the dropped backlog does not come back
  expect(c.ticks - before).toBe(1);
});

test('pause 중에는 틱이 진행되지 않고 resume 후 순간이동이 없다', () => {
  const c = make();
  c.loop.feed(0); c.loop.feed(STEP + 0.01);
  expect(c.ticks).toBe(1);
  c.loop.pause();
  expect(c.loop.paused).toBe(true);
  c.loop.feed(3000); c.loop.feed(6000);
  expect(c.ticks).toBe(1);
  c.loop.resume();
  expect(c.loop.paused).toBe(false);
  c.loop.feed(60000);                           // first frame after coming back: no catch-up at all
  expect(c.ticks).toBe(1);
  c.loop.feed(60000 + STEP + 0.01);
  expect(c.ticks).toBe(2);
});
