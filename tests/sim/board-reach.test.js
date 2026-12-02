import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { COL_PX, DOORWAY_MARGIN_PX, BOARD_REACH_PX } from '../../src/sim/constants.js';

// mini: shaft A col 5 (centre 495); car standing open on floor 2 with the player walking in from the left
const C = 5 * COL_PX + COL_PX / 2, HALF = COL_PX / 2 + DOORWAY_MARGIN_PX;
const world = (doors = 'open') => {
  const w = createWorld(mini, 1); w.spawnT = 1e9;
  Object.assign(w.elevators[0], { y: 2, vy: 0, doors, doorT: 0, holdT: 0 });
  Object.assign(w.player, { floor: 2, x: C - HALF - 20, state: 'idle', facing: 1 });
  return w;
};

describe('엘리베이터로 빨려 들어가는 거리(자석) 절반', () => {
  test('BOARD_REACH_PX는 예전 거리(통로 중심에서 55px)의 절반', () => {
    expect(BOARD_REACH_PX).toBe(Math.round(HALF / 2));
  });

  test('열린 차: 계속 누르고 걸어가면 멈추지 않고 통과하며, 중심에서 BOARD_REACH 안에 멈추면 탄다', () => {
    const w = world();
    for (let i = 0; i < 60; i++) step(w, BTN.RIGHT);
    expect(w.player.state).not.toBe('ride');
    expect(w.player.x).toBeGreaterThan(C + HALF);

    const w2 = world();
    for (let i = 0; i < 60 && Math.abs(w2.player.x - C) >= BOARD_REACH_PX; i++) step(w2, BTN.RIGHT);
    expect(w2.player.state).not.toBe('ride');
    step(w2, 0);
    expect(w2.player.state).toBe('ride');
  });

  test('닫힌 채 서 있는 차는 타지 않고 걸어서 통과한다', () => {
    const w = world('closed'); w.elevators[0].parked = true;
    for (let i = 0; i < 60; i++) step(w, BTN.RIGHT);
    expect(w.player.state).not.toBe('ride');
    expect(w.player.x).toBeGreaterThan(C + HALF);
  });

  test('문 닫고 운행 중인 차는 플레이어의 이동을 막지 않고 지나갈 수 있다', () => {
    const w = world('closed');
    Object.assign(w.elevators[0], { y: 1.5, vy: 1.5, doors: 'closed', doorT: 0, call: { floor: 2 } });
    for (let i = 0; i < 60; i++) step(w, BTN.RIGHT);
    expect(w.player.state).not.toBe('ride');
    expect(w.player.x).toBeGreaterThan(C + HALF);
  });

  test('아머 보호막이 있는 상태에서 문 안쪽 탑승 범위에 서 있으면 바로 탑승한다', () => {
    const w = world('open');
    w.player.armorT = 600;
    w.player.armorItem = true;
    w.player.x = C - 10;
    step(w, 0);
    expect(w.player.state).toBe('ride');
  });

  test('경보 중 열린 엘리베이터 문간(HALF_ZONE 안)에서 ▲/▼를 누르면 거절되지 않고 탑승한다', () => {
    const w = world('open');
    w.alarmT = 300;
    w.player.x = C - 40;
    step(w, BTN.UP);
    expect(w.player.state).toBe('ride');
    expect(w.events.some((e) => e.type === 'callRefused')).toBe(false);
  });
});
