import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { killEnemy } from '../../src/sim/combat.js';
import { alignedFloor } from '../../src/sim/elevator.js';

const C = 495;
const rider = (carY, doors, call) => {
  const w = createWorld(mini, 1); w.spawnT = 1e9;
  const el = Object.assign(w.elevators[0], { y: carY, vy: 0, doors, rider: 'enemy', call });
  const e = createEnemy(w, { floor: carY, x: C });
  Object.assign(e, { state: 'ride', ridingShaft: 'A', dest: 0, stateT: 0 });
  return { w, el, e };
};

describe('엘리베이터 안에서 적이 죽으면 차가 정상으로 돌아온다', () => {
  for (const cause of ['shot', 'crush', 'kick', 'light']) {
    test(`원인 ${cause}: 탑승 표시와 적의 이동 목적지가 모두 풀린다`, () => {
      const { w, el, e } = rider(2, 'open', { floor: 0, speed: 1.8, enemy: true });
      killEnemy(w, e, cause);
      expect(el.rider).toBe(null);
      expect(el.call).toBe(null);
      expect(e.ridingShaft).toBe(null);
    });
  }

  test('문이 열린 채 서 있던 차: 문이 닫히지 않고, 플레이어가 바로 탈 수 있다', () => {
    const { w, el, e } = rider(2, 'open', { floor: 0, speed: 1.8, enemy: true });
    Object.assign(w.player, { floor: 2, x: 5 * 90 - 30 });
    killEnemy(w, e, 'shot');
    for (let i = 0; i < 10 && Math.abs(w.player.x - (5 * 90 + 45)) >= 27; i++) step(w, BTN.RIGHT);
    step(w, 0);
    expect(w.player.state).toBe('ride');
    expect(el.rider).toBe('player');
  });

  test('움직이던 차: 가까운 층에 서서 문을 연다(층 사이에 멈춰 버리지 않음)', () => {
    const { w, el, e } = rider(1.5, 'closed', { floor: 0, speed: 1.8, enemy: true });
    el.vy = -1.8;
    killEnemy(w, e, 'light');
    for (let i = 0; i < 200 && !(el.vy === 0 && el.doors === 'open'); i++) step(w, 0);
    expect(alignedFloor(el)).not.toBe(null);
    expect(el.doors).toBe('open');
    expect(el.rider).toBe(null);
  });


});
