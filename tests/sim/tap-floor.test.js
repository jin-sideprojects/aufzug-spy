import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createElevator, stepElevator, alignedFloor } from '../../src/sim/elevator.js';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { STOP_ASSIST, TAP_TICKS, DOOR_TICKS } from '../../src/sim/constants.js';
import { randomCmds, run } from './helpers.js';

const sh = { id: 'A', col: 5, kind: 'manual', minFloor: 0, maxFloor: 9, startFloor: 4 };
const car = (doors = 'closed') => Object.assign(createElevator(sh), { doors, rider: 'player' });
const go = (el, drive, n) => { for (let i = 0; i < n; i++) stepElevator(el, drive, sh); };
const settle = (el, max = 200) => { for (let i = 0; i < max && !(el.vy === 0 && el.call === null && el.doors !== 'closed' && el.doors !== 'closing'); i++) stepElevator(el, 0, sh); };

describe('짧게 탭하면 정확히 한 층', () => {
  test('상수: TAP_TICKS ≈ 0.2초', () => { expect(TAP_TICKS).toBe(12); });
  test('닫힌 차에서 ▲를 8틱 → 정확히 한 층 위에 서서 문이 열린다', () => {
    const el = car(); go(el, 1, 8); settle(el);
    expect(alignedFloor(el)).toBe(5); expect(el.y).toBe(5);
  });
  test('▼ 탭 → 한 층 아래', () => { const el = car(); go(el, -1, 6); settle(el); expect(el.y).toBe(3); });
  test('문이 열린 채로 탭해도(문 닫히는 동안 떼도) 한 층', () => {
    const el = car('open'); go(el, 1, 10); settle(el);
    expect(el.y).toBe(5);
  });
  test('탭 두 번 → 두 층', () => { const el = car(); go(el, 1, 5); go(el, 0, 3); go(el, 1, 5); settle(el); expect(el.y).toBe(6); });
  test('맨 위층에서 ▲ 탭은 움직이지 않는다', () => { const el = Object.assign(car(), { y: 9 }); go(el, 1, 6); settle(el); expect(el.y).toBe(9); });
  test('길게 누르면(TAP_TICKS 초과) 지금처럼 누르는 만큼 간다', () => {
    const el = car(); go(el, 1, DOOR_TICKS + 40); expect(el.y).toBeGreaterThan(5); go(el, 0, 30);
    expect(el.call).toBe(null);
  });
  test('탭 이동 중에 다시 길게 누르면 손으로 운전으로 돌아간다', () => {
    const el = car(); go(el, 1, 6); go(el, 0, 6); expect(el.call).not.toBe(null);
    go(el, 1, 60); expect(el.call).toBe(null); expect(el.y).toBeGreaterThan(5);
  });
});

describe('멈춤 보조를 키움', () => {
  test('STOP_ASSIST는 이전(0.32)보다 크고, 한 층 동안 맞게 서는 release 틱이 11개 이상, 층 사이에 서는 경우도 남는다', () => {
    expect(STOP_ASSIST).toBeGreaterThan(0.32);   // now: max distance from the natural stop point to the nearest floor
    let good = 0;
    for (let k = 0; k < 25; k++) {
      const el = Object.assign(createElevator({ ...sh, startFloor: 9 }), { doors: 'closed', rider: 'player' });
      go(el, -1, 40 + k);
      for (let i = 0; i < 40 && (el.vy !== 0 || el.call); i++) stepElevator(el, 0, sh);
      if (alignedFloor(el) !== null) good++;
    }
    expect(good).toBeGreaterThanOrEqual(11);
    expect(good).toBeLessThanOrEqual(21);
  });
});

describe('월드에서도', () => {
  test('탑승자가 ▲를 탭하면 한 층 이동', () => {
    const w = createWorld(mini, 1); w.spawnT = 1e9;
    Object.assign(w.elevators[0], { y: 1, doors: 'closed', rider: 'player' });
    Object.assign(w.player, { state: 'ride', ridingShaft: 'A', floor: 1, x: 495 });
    for (let i = 0; i < 7; i++) step(w, BTN.UP);
    for (let i = 0; i < 100; i++) step(w, 0);
    expect(w.elevators[0].y).toBe(2);
    expect(w.player.floor).toBe(2);
  });
  test('결정론·해시: 탭 섞인 입력도 같은 결과, TAP_TICKS는 world.tuning에 들어감', () => {
    const cmds = randomCmds(900, 13); expect(run(mini, 6, cmds)).toBe(run(mini, 6, cmds));
    expect(createWorld(mini, 1).tuning.TAP_TICKS).toBe(TAP_TICKS);
  });
});

describe('늦게 떼서 층을 지나치면 뒤로 돌아오지 않고 다음 층으로 간다(2026-11-27 규칙)', () => {
  test('6층을 0.15층 지나칠 시점에 떼면 7층에 선다(뒤로 가지 않고, 순간이동 없이)', () => {
    const el = Object.assign(createElevator(sh), { doors: 'closed', rider: 'player' });
    for (let i = 0; i < 200; i++) { const stop = (el.vy * el.vy) / 60; if (el.y + stop >= 6.15) break; stepElevator(el, 1, sh); }
    let maxJump = 0, prev = el.y;
    const y0 = el.y; let minY = el.y;
    for (let i = 0; i < 200 && !(el.vy === 0 && el.doors !== 'closed'); i++) { stepElevator(el, 0, sh); maxJump = Math.max(maxJump, Math.abs(el.y - prev)); prev = el.y; minY = Math.min(minY, el.y); }
    expect(alignedFloor(el)).toBe(7);
    expect(minY).toBeGreaterThanOrEqual(y0 - 1e-9);   // never moved back down
    expect(maxJump).toBeLessThan(0.05);        // moves smoothly, never snaps across distance
  });
});
