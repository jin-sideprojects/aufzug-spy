import { test, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import stage01 from '../fixtures/mini.json';
import { BTN } from '../../src/sim/input.js';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { createBuilding } from '../../src/sim/building.js';
import { TICK_HZ, FLOOR_PX, COL_PX, VISIBLE_FLOORS } from '../../src/sim/constants.js';
import { randomCmds, run } from './helpers.js';

test('상수', () => { expect([TICK_HZ, FLOOR_PX, COL_PX, VISIBLE_FLOORS]).toEqual([60, 320, 90, 4.5]); });

test('BTN 비트 (Task 10에서 RUN 추가)', () => { expect(BTN).toEqual({ LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, FIRE: 16, JUMP: 32, RUN: 64 }); });

test('createWorld: 시작 상태', () => {
  const w = createWorld(stage01, 5);
  expect(w.tick).toBe(0);
  expect(w.status).toBe('playing');
  expect(w.player.floor).toBe(stage01.spawn.floor);
  expect(w.player.x).toBe(stage01.spawn.col * COL_PX + COL_PX / 2);
});

test('step은 틱을 하나 올리고 ▶로 오른쪽으로 간다', () => {
  const w = createWorld(stage01, 5);
  const x0 = w.player.x;
  step(w, BTN.RIGHT);
  expect(w.tick).toBe(1);
  expect(w.player.x).toBeGreaterThan(x0);
  expect(w.player.facing).toBe(1);
});

test('결정론: 같은 시드+같은 입력 600틱 → 같은 해시', () => {
  const cmds = randomCmds(600, 99);
  const h = run(stage01, 5, cmds);
  expect(h).toMatch(/^[0-9a-f]{8}$/);
  expect(run(stage01, 5, cmds)).toBe(h);
});

test('입력 하나만 달라도 해시가 달라진다', () => {
  const cmds = randomCmds(600, 99);
  const alt = cmds.slice(); alt[300] ^= BTN.RIGHT;
  expect(run(stage01, 5, alt)).not.toBe(run(stage01, 5, cmds));
});

test('시드가 다르면 해시가 달라진다', () => {
  const cmds = randomCmds(60, 1);
  expect(run(stage01, 5, cmds)).not.toBe(run(stage01, 6, cmds));
});

test('worldHash는 키 순서에 영향받지 않는다', () => {
  const w = createWorld(stage01, 5);
  const shuffled = Object.fromEntries(Object.entries(w).reverse());
  expect(worldHash(shuffled)).toBe(worldHash(w));
});

test('createBuilding: 잘못된 통로 범위는 거부', () => {
  expect(() => createBuilding({ ...stage01, shafts: [{ ...stage01.shafts[0], maxFloor: stage01.floors }] })).toThrow();
  expect(() => createBuilding({ ...stage01, shafts: [{ ...stage01.shafts[0], col: 12 }] })).toThrow();
});

test('src/sim 안에서 Math.random/Date.now/performance.now를 쓰지 않는다', () => {
  const dir = new URL('../../src/sim/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    expect(src, f).not.toMatch(/Math\.random|Date\.now|performance\.now/);
  }
});
