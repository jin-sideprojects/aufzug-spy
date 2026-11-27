import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { createElevator, stepElevator, alignedFloor } from '../../src/sim/elevator.js';
import { COL_PX, STOP_ASSIST } from '../../src/sim/constants.js';

const DOORWAY_X = 5 * COL_PX - 15;
const ranged = (min, max, start) => ({ ...mini, shafts: [{ ...mini.shafts[0], minFloor: min, maxFloor: max, startFloor: start }] });

describe('F1: 통로 범위 밖에서는 호출할 수 없다', () => {
  test('통로가 1~2층만 다니면 0층 통로 앞에서 ▲는 호출이 아니고 ▼는 엎드리기', () => {
    const w = createWorld(ranged(1, 2, 2), 1); w.spawnT = 1e9;
    Object.assign(w.player, { floor: 0, x: DOORWAY_X });
    step(w, BTN.UP);
    expect(w.elevators[0].call).toBe(null);
    expect(w.events.some((e) => e.type === 'call' || e.type === 'callRefused')).toBe(false);
    step(w, 0); step(w, BTN.DOWN);
    expect(w.player.state).toBe('duck');
  });
});

describe('F5: 빈 통로 안에 서서 부르면 거절(깔리지 않게)', () => {
  test('통로 칸 안에서 ▲ → callRefused, 호출 없음', () => {
    const w = createWorld(mini, 1); w.spawnT = 1e9;
    Object.assign(w.elevators[0], { y: 0, vy: 0, doors: 'closed', parked: true });
    Object.assign(w.player, { floor: 2, x: 5 * COL_PX + 45 });
    step(w, BTN.UP);
    expect(w.elevators[0].call).toBe(null);
    expect(w.events).toContainEqual({ type: 'callRefused', shaftId: 'A', floor: 2 });
  });
});

describe('F3: 멈춤 보조 — 손을 떼는 타이밍 창이 충분히 넓다', () => {
  // full speed downward, release at tick k, see whether the car ends aligned
  const endsAligned = (k) => {
    const sh = { id: 'A', col: 5, kind: 'manual', minFloor: 0, maxFloor: 9, startFloor: 9 };
    const el = Object.assign(createElevator(sh), { doors: 'closed' });
    for (let i = 0; i < 40; i++) stepElevator(el, -1, sh);          // reach full speed
    for (let i = 0; i < k; i++) stepElevator(el, -1, sh);
    for (let i = 0; i < 30 && el.vy !== 0; i++) stepElevator(el, 0, sh);
    return alignedFloor(el) !== null;
  };
  test('한 층(25틱) 동안 정렬로 끝나는 release 틱이 8개 이상', () => {
    expect(STOP_ASSIST).toBeGreaterThan(0);
    let good = 0;
    for (let k = 0; k < 25; k++) if (endsAligned(k)) good++;
    expect(good).toBeGreaterThanOrEqual(8);
  });
  test('그래도 층 한가운데서 떼면 층 사이에 선다(보조는 근처에서만)', () => {
    let between = 0;
    for (let k = 0; k < 25; k++) if (!endsAligned(k)) between++;
    expect(between).toBeGreaterThanOrEqual(8);
  });
});

describe('F4: 장면이 바뀔 때 눌린 버튼이 새 입력으로 세지지 않는다', () => {
  test('prevCmd에 이미 JUMP가 있으면 첫 틱의 JUMP는 점프가 아니다', () => {
    const w = createWorld(mini, 1); w.prevCmd = BTN.JUMP;
    step(w, BTN.JUMP);
    expect(w.player.state).not.toBe('jump');
  });
});
