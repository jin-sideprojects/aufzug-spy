import { test, expect, describe } from 'vitest';
import { createElevator, stepElevator, alignedFloor } from '../../src/sim/elevator.js';
import { ELEV_SPEED, STOP_TOLERANCE, DOOR_TICKS, AUTO_WAIT_TICKS } from '../../src/sim/constants.js';
import stage01 from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';

const shaft = (o = {}) => ({ id: 'A', col: 5, kind: 'manual', minFloor: 0, maxFloor: 5, startFloor: 2, ...o });
// a stopped elevator with closed doors at y
const at = (y, sh = shaft()) => Object.assign(createElevator(sh), { y, vy: 0, doors: 'closed', doorT: 0 });
const run = (el, sh, drive, n) => { for (let i = 0; i < n; i++) stepElevator(el, drive, sh); return el; };

describe('manual 엘리베이터', () => {
  test('createElevator: startFloor에 정지, 문 닫힘', () => {
    const el = createElevator(shaft());
    expect(el).toMatchObject({ shaftId: 'A', kind: 'manual', y: 2, vy: 0, doors: 'closed', rider: null });
  });

  test('▲를 누르는 동안 올라가고, 떼면 층 사이에 서지 않고 다음 층까지 가서 선다(사용자 규칙, 2026-11-27)', () => {
    const sh = shaft(), el = at(2, sh);
    run(el, sh, 1, 30);
    expect(el.y).toBeGreaterThan(2);
    expect(el.vy).toBeGreaterThan(0);
    const y0 = el.y;
    for (let i = 0; i < 200 && el.vy !== 0; i++) stepElevator(el, 0, sh);
    expect(Number.isInteger(el.y)).toBe(true);
    expect(el.y).toBeGreaterThan(y0);
  });

  test('▼는 내려간다, 속도는 ELEV_SPEED를 넘지 않는다', () => {
    const sh = shaft(), el = at(4, sh);
    run(el, sh, -1, 40);
    expect(el.y).toBeLessThan(4);
    expect(Math.abs(el.vy)).toBeLessThanOrEqual(ELEV_SPEED.manual + 1e-9);
  });

  test('cargo는 manual보다 느리다', () => {
    const m = shaft(), c = shaft({ kind: 'cargo' });
    const a = run(at(1, m), m, 1, 40), b = run(at(1, c), c, 1, 40);
    expect(b.y - 1).toBeLessThan(a.y - 1);
  });

  test('maxFloor 위로, minFloor 아래로 가지 않는다', () => {
    const sh = shaft(), up = run(at(4, sh), sh, 1, 600), down = run(at(1, sh), sh, -1, 600);
    expect(up.y).toBe(sh.maxFloor);
    expect(down.y).toBe(sh.minFloor);
  });

  test('층 사이(y=2.5)는 alignedFloor null; 그대로 두면 층 사이에 남지 않고 가까운 층으로 가서 연다', () => {
    const sh = shaft(), el = at(2.5, sh);
    expect(alignedFloor(el)).toBe(null);
    run(el, sh, 0, 120);
    expect(Number.isInteger(el.y)).toBe(true);
    expect(el.doors).not.toBe('closed');
  });

  test('y=3.05에 멈추면 3층으로 정렬되고 문이 열린다', () => {
    const sh = shaft(), el = at(3.05, sh);
    stepElevator(el, 0, sh);
    expect(alignedFloor(el)).toBe(3);
    expect(el.doors).toBe('opening');
    run(el, sh, 0, DOOR_TICKS);
    expect(el.doors).toBe('open');
  });

  test('정렬되면 y가 정확히 정수로 붙는다(스냅)', () => {
    const sh = shaft(), el = at(2, sh);
    run(el, sh, 1, 25);                  // drive up ~1 floor
    let n = 0; while (el.vy !== 0 && n++ < 60) stepElevator(el, 0, sh);
    if (alignedFloor(el) !== null) expect(Number.isInteger(el.y)).toBe(true);
    const el2 = at(2.96, sh); stepElevator(el2, 0, sh);
    expect(el2.y).toBe(3);
  });

  test('y=3.07(허용 오차 밖)은 정렬이 아니다 — 그 자리에서 열리지 않고 3층으로 맞춘 뒤 연다', () => {
    expect(STOP_TOLERANCE).toBe(0.06);
    const sh = shaft(), el = at(3.07, sh);
    expect(alignedFloor(el)).toBe(null);
    stepElevator(el, 0, sh);
    expect(el.doors).toBe('closed');
    run(el, sh, 0, 60);
    expect(el.y).toBe(3);
    expect(el.doors).not.toBe('closed');
  });

  test('움직이는 중에는 alignedFloor가 null', () => {
    const sh = shaft(), el = at(2, sh);
    run(el, sh, 1, 1);
    expect(el.vy).not.toBe(0);
    expect(alignedFloor(el)).toBe(null);
  });

  test('문이 열린 상태에서 ▲를 누르면 닫힌 뒤에야 움직인다', () => {
    const sh = shaft(), el = at(3.0, sh);
    run(el, sh, 0, 1 + DOOR_TICKS);
    expect(el.doors).toBe('open');
    stepElevator(el, 1, sh);
    expect(el.doors).toBe('closing');
    for (let i = 0; i < DOOR_TICKS - 1; i++) { stepElevator(el, 1, sh); expect(el.y).toBe(3); expect(el.vy).toBe(0); }
    run(el, sh, 1, 3);
    expect(el.y).toBeGreaterThan(3);
  });

  test('문이 움직이는 동안(opening/closing)에는 엘리베이터가 움직이지 않는다', () => {
    const sh = shaft(), el = at(3.0, sh);
    stepElevator(el, 0, sh);
    expect(el.doors).toBe('opening');
    for (let i = 0; i < DOOR_TICKS - 1; i++) { stepElevator(el, -1, sh); expect(el.y).toBe(3); expect(el.doors).toBe('opening'); }
  });
});

describe('auto 엘리베이터', () => {
  test('auto는 끝 층에서 AUTO_WAIT_TICKS 기다린 뒤 방향을 바꾼다', () => {
    const sh = shaft({ kind: 'auto', minFloor: 0, maxFloor: 3, startFloor: 1 });
    const el = createElevator(sh);
    let arrived = -1, left = -1, prevY = el.y;
    for (let t = 0; t < 2000 && left < 0; t++) {
      stepElevator(el, 1, sh);            // drive is ignored for auto
      if (arrived < 0 && el.y === sh.maxFloor && el.vy === 0) arrived = t;
      if (arrived >= 0 && el.y < prevY) left = t;
      prevY = el.y;
    }
    expect(arrived).toBeGreaterThan(0);
    expect(left - arrived).toBeGreaterThanOrEqual(AUTO_WAIT_TICKS);
    expect(left - arrived).toBeLessThanOrEqual(AUTO_WAIT_TICKS + 2);
    expect(el.dir).toBe(-1);
  });

  test('auto는 지나는 층마다 정확히 정수에 멈춰 문을 연다', () => {
    const sh = shaft({ kind: 'auto', minFloor: 0, maxFloor: 3, startFloor: 0 });
    const el = createElevator(sh), stops = [];
    for (let t = 0; t < 3000; t++) { stepElevator(el, 0, sh); if (el.doors === 'opening' && el.doorT === 0) stops.push(el.y); }
    expect(stops.slice(0, 6)).toEqual([0, 1, 2, 3, 2, 1]);
  });
});

test('world: 통로마다 엘리베이터가 생기고 step에서 진행된다', () => {
  const w = createWorld(stage01, 1);
  expect(w.elevators.length).toBe(stage01.shafts.length);
  expect(w.elevators[0].y).toBe(stage01.shafts[0].startFloor);
  step(w, 0);
  expect(w.elevators[0].doors).toBe('opening');
});
