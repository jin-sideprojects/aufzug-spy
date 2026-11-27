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

  test('열린 차: 예전 거리(55px)에서는 아직 안 타고 문간으로 걸어 들어가며, 중심에서 BOARD_REACH 안에 들어서야 탄다', () => {
    const w = world();
    let boardedAt = null;
    for (let i = 0; i < 60 && w.player.state !== 'ride'; i++) { const x0 = w.player.x; step(w, BTN.RIGHT); if (w.player.state === 'ride') boardedAt = x0; }
    expect(w.player.state).toBe('ride');
    expect(C - boardedAt).toBeLessThan(BOARD_REACH_PX + 6);          // last corridor position before the snap
    expect(C - boardedAt).toBeGreaterThan(BOARD_REACH_PX - 6);
  });

  test('닫힌 차는 예전처럼 문간 앞(55px)에서 벽처럼 막는다', () => {
    const w = world('closed'); w.elevators[0].parked = true;
    for (let i = 0; i < 60; i++) step(w, BTN.RIGHT);
    expect(w.player.state).not.toBe('ride');
    expect(w.player.x).toBe(C - HALF);
  });

  test('문간에 서 있는데 문이 닫히기 시작하면 복도로 한 걸음 물러난다(통로에 갇히지 않음)', () => {
    const w = world();
    for (let i = 0; i < 60 && C - w.player.x > BOARD_REACH_PX + 8; i++) step(w, BTN.RIGHT);
    expect(C - w.player.x).toBeLessThan(HALF);                        // standing in the doorway
    Object.assign(w.elevators[0], { doors: 'closed', doorT: 0, parked: true, holdT: -1 });   // shut and parked
    step(w, 0);
    expect(C - w.player.x).toBeGreaterThanOrEqual(HALF);
    expect(w.player.state).not.toBe('ride');
  });
});
