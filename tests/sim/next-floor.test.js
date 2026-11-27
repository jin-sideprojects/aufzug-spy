import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createElevator, stepElevator, alignedFloor, useTuning } from '../../src/sim/elevator.js';
import { createWorld, step } from '../../src/sim/world.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { BTN } from '../../src/sim/input.js';
import { COL_PX, DOORWAY_MARGIN_PX } from '../../src/sim/constants.js';

// A manual car never stops between floors: let go of ▲▼ while it moves and it carries on to the next
// floor ahead (the first floor at or beyond where plain braking would end), stops there and opens.
useTuning(null);
const SH = { id: 'A', col: 5, kind: 'manual', minFloor: 0, maxFloor: 9, startFloor: 9 };
const car = (sh = SH, y = sh.startFloor) => Object.assign(createElevator(sh), { y, doors: 'closed', rider: 'player' });
const settle = (el, sh = SH) => { const ys = []; for (let i = 0; i < 400 && !(el.vy === 0 && el.doors !== 'closed'); i++) { stepElevator(el, 0, sh); ys.push(el.y); } return ys; };
const brakeEnd = (el) => el.y + Math.sign(el.vy) * (el.vy * el.vy) / 60;   // ELEV_BRAKE 30

describe('손을 떼면 다음 층까지 자동으로 간다', () => {
  test('3층을 내려가는 동안 어느 틱에 떼도: 층 사이에 서지 않고, 지나온 층으로 돌아가지 않고, 앞쪽 다음 층에 선다', () => {
    for (let k = 1; k < 75; k++) {
      const el = car();
      for (let i = 0; i < 40 + k; i++) stepElevator(el, -1, SH);
      const y0 = el.y, want = Math.floor(brakeEnd(el) + 1e-9);
      const ys = settle(el);
      expect(alignedFloor(el), `k=${k}`).toBe(want);
      expect(want).toBeLessThanOrEqual(y0);                                 // ahead (down), never back up
      expect(Math.max(...ys)).toBeLessThanOrEqual(y0 + 1e-9);                // never moved back up
      expect(el.doors).not.toBe('closed');
    }
  });

  test('올라갈 때도 같다', () => {
    for (let k = 1; k < 50; k++) {
      const el = car(SH, 0);
      for (let i = 0; i < 20 + k; i++) stepElevator(el, 1, SH);
      const want = Math.ceil(brakeEnd(el) - 1e-9);
      settle(el);
      expect(alignedFloor(el), `k=${k}`).toBe(want);
    }
  });

  test('급행 통로에서는 다음 "정차 층"까지 간다(통과 층에서는 서지 않음)', () => {
    const sh = { ...SH, stops: [0, 1, 2, 6, 7, 8, 9] };
    const el = car(sh, 9);
    for (let i = 0; i < 400 && el.y > 4.6; i++) stepElevator(el, -1, sh);   // somewhere over the pass-through floors
    settle(el, sh);
    expect(alignedFloor(el)).toBe(2);
  });

  test('아무도 누르지 않는데 층 사이에 멈춰 있는 차는 가까운 층으로 가서 연다', () => {
    const el = Object.assign(createElevator(SH), { y: 4.3, vy: 0, doors: 'closed', rider: null });
    settle(el);
    expect(alignedFloor(el)).toBe(4);
    expect(el.doors).not.toBe('closed');
  });

  test('월드에서: ▼를 조금 길게 눌렀다 떼도 층 사이가 아니라 아래층에 서고 내릴 수 있다', () => {
    const w = createWorld(mini, 1); w.spawnT = 1e9;
    Object.assign(w.elevators[0], { y: 2, doors: 'closed', rider: 'player' });
    Object.assign(w.player, { state: 'ride', ridingShaft: 'A', floor: 2, x: 495 });
    for (let i = 0; i < 20; i++) step(w, BTN.DOWN);                          // longer than a tap: hand driving
    for (let i = 0; i < 200; i++) step(w, 0);
    expect(Number.isInteger(w.elevators[0].y)).toBe(true);
    expect(w.elevators[0].doors).toBe('open');
  });
});

describe('적이 죽는 규칙: 내려오는 차 아래에 있을 때만', () => {
  const C = 5 * COL_PX + COL_PX / 2, HALF = COL_PX / 2 + DOORWAY_MARGIN_PX;
  const world = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 2, x: 100 }); return w; };

  test('손을 뗀 차가 다음 층까지 내려가면서, 그 아래 통로에 서 있던 적을 깐다', () => {
    const w = world();
    Object.assign(w.elevators[0], { y: 2, doors: 'closed', rider: 'player' });
    Object.assign(w.player, { state: 'ride', ridingShaft: 'A', floor: 2, x: C });
    const e = createEnemy(w, { floor: 1, x: C, facing: 1 }); e.stateT = -1000;   // standing in the column
    for (let i = 0; i < 13; i++) step(w, BTN.DOWN);                        // held past a tap, let go above the enemy's head
    expect(w.events.some((x) => x.type === 'enemyDown')).toBe(false);
    expect(w.elevators[0].y).toBeGreaterThan(1.62);
    let down = null;
    for (let i = 0; i < 200 && !down; i++) { step(w, 0); down = w.events.find((x) => x.type === 'enemyDown'); }
    expect(down).toMatchObject({ id: e.id, cause: 'crush' });
  });

  test('올라오는 차는 적을 깔지 않고 가까운 복도로 밀어낸다', () => {
    const w = world();
    const e = createEnemy(w, { floor: 1, x: C - 10, facing: 1 }); e.stateT = -1000;
    Object.assign(w.elevators[0], { y: 0, vy: 0, doors: 'closed', parked: false, call: { floor: 2 } });
    let pushed = false, died = false;
    for (let i = 0; i < 150; i++) { step(w, 0); pushed ||= w.events.some((x) => x.type === 'enemyPushed' && x.id === e.id); died ||= w.events.some((x) => x.type === 'enemyDown'); }
    expect(died).toBe(false);
    expect(pushed).toBe(true);
    expect(e.x).toBeLessThanOrEqual(C - HALF);
  });
});
