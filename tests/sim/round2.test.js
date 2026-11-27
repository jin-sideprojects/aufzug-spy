import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { COL_PX, DOOR_TICKS } from '../../src/sim/constants.js';

// mini: floors 0-2, shaft A col 5 (x 450..540, centre 495)
const C = 495, HALF_ZONE = 55;
const repeat = (w, cmd, n) => { for (let i = 0; i < n; i++) step(w, cmd); };
const world = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; return w; };
const el = (w) => w.elevators[0];

describe('2. 깔림: 플레이어는 내려오는 차에만, 올라오는 차는 복도로 밀어냄', () => {
  test('아래서 올라오는 차는 통로 안의 플레이어를 가까운 복도로 밀어낸다', () => {
    const w = world();
    Object.assign(w.player, { floor: 1, x: C + 10, state: 'idle' });
    Object.assign(el(w), { y: 0, vy: 0, doors: 'closed', parked: false, call: { floor: 2 } });
    let pushed = null;
    for (let i = 0; i < 150 && !pushed; i++) { step(w, 0); pushed = w.events.find((e) => e.type === 'playerPushed'); }
    expect(pushed).toBeTruthy();
    expect(w.player.state).not.toBe('dead');
    expect(w.player.x).toBeGreaterThanOrEqual(C + HALF_ZONE);   // nearest side (it stood right of centre)
    repeat(w, 0, 150);
    expect(w.player.state).not.toBe('dead');
  });

  test('왼쪽에 서 있었으면 왼쪽 복도로', () => {
    const w = world();
    Object.assign(w.player, { floor: 1, x: C - 10, state: 'idle' });
    Object.assign(el(w), { y: 0, vy: 0, doors: 'closed', parked: false, call: { floor: 2 } });
    let died = false;
    for (let i = 0; i < 150; i++) { step(w, 0); died ||= w.events.some((e) => e.type === 'playerDown'); }
    expect(died).toBe(false);
    expect(w.player.floor).toBe(1);
    expect(w.player.x).toBeLessThanOrEqual(C - HALF_ZONE);
  });

  test('위에서 내려오는 차에는 깔린다', () => {
    const w = world(); w.lives = 1;
    Object.assign(w.player, { floor: 1, x: C, state: 'idle' });
    Object.assign(el(w), { y: 2, vy: 0, doors: 'closed', parked: false, call: { floor: 0 } });
    let down = null;
    for (let i = 0; i < 150 && !down; i++) { step(w, 0); down = w.events.find((e) => e.type === 'playerDown'); }
    expect(down).toMatchObject({ cause: 'crush' });
  });

  test('적도 플레이어와 같다: 올라오는 차에는 깔리지 않고 밀려난다(2026-11-27, 내려오는 차 아래일 때만 죽음)', () => {
    const w = world();
    Object.assign(w.player, { floor: 2, x: 100 });
    const e = createEnemy(w, { floor: 1, x: C, facing: 1 }); e.stateT = -1000;
    Object.assign(el(w), { y: 0, vy: 0, doors: 'closed', parked: false, call: { floor: 2 } });
    let down = null;
    for (let i = 0; i < 150 && !down; i++) { step(w, 0); down = w.events.find((x) => x.type === 'enemyDown'); }
    expect(down).toBe(undefined);
    expect(Math.abs(e.x - C)).toBeGreaterThanOrEqual(COL_PX / 2);
  });
});

describe('3. lateBoard 보너스는 한 번 탈 때 한 번만(내렸다 다시 타서 반복 금지)', () => {
  const lateApproach = (w, floor) => {
    Object.assign(el(w), { y: floor, vy: 0, doors: 'closing', doorT: 9 });
    Object.assign(w.player, { floor, x: 5 * COL_PX + COL_PX / 2 - 30, state: 'idle' });   // one step before the 28 px pull point
    w.prevCmd = 0;
    step(w, BTN.RIGHT);
    return w.events.filter((e) => e.type === 'lateBoard').length;
  };
  test('같은 차에서 내렸다가 같은 층에서 다시 늦게 타면 보너스 없음', () => {
    const w = world();
    expect(lateApproach(w, 2)).toBe(1);
    expect(w.player.state).toBe('ride');
    step(w, 0);
    let n = 0; while (el(w).doors !== 'open' && n++ < 100) step(w, 0);
    step(w, BTN.LEFT);
    expect(w.player.state).toBe('walk');
    repeat(w, 0, 2);
    expect(lateApproach(w, 2)).toBe(0);
    expect(w.player.state).toBe('ride');
  });
  test('다른 층에서 늦게 타면 다시 보너스', () => {
    const w = world();
    w.player.lastExit = { shaftId: 'A', floor: 2 };
    expect(lateApproach(w, 1)).toBe(1);
  });
});

describe('4. 닫히는 중인 빈 엘리베이터 문은 ▲로 다시 열린다', () => {
  test('통로 앞에서 ▲ → 문이 다시 열린다(지금까지 닫힌 만큼 거꾸로)', () => {
    const w = world();
    Object.assign(el(w), { y: 2, vy: 0, doors: 'closing', doorT: 8, rider: null });
    Object.assign(w.player, { floor: 2, x: 5 * COL_PX - 15 });
    step(w, BTN.UP);
    expect(el(w).doors).toBe('opening');
    expect(el(w).doorT).toBeGreaterThanOrEqual(DOOR_TICKS - 9);
    let n = 0; while (el(w).doors !== 'open' && n++ < 20) step(w, 0);
    expect(n).toBeLessThanOrEqual(DOOR_TICKS);       // reverses from 25% open, never a full cycle
    expect(el(w).doors).toBe('open');
  });
  test('적이 타고 있으면 다시 열리지 않는다(거절)', () => {
    const w = world();
    Object.assign(el(w), { y: 2, vy: 0, doors: 'closing', doorT: 8, rider: 'enemy' });
    Object.assign(w.player, { floor: 2, x: 5 * COL_PX - 15 });
    step(w, BTN.UP);
    expect(el(w).doors).not.toBe('opening');
    expect(el(w).refuseT).toBeGreaterThan(0);
  });
});

describe('자동 엘리베이터 안에서 ▼는 엎드리기(운전할 게 없으니)', () => {
  const autoWorld = () => {
    const def = { ...mini, shafts: [{ ...mini.shafts[0], kind: 'auto' }] };
    const w = createWorld(def, 1); w.spawnT = 1e9;
    Object.assign(el(w), { y: 1, vy: 0, doors: 'open', rider: 'player', waitT: -1000 });
    Object.assign(w.player, { state: 'ride', ridingShaft: 'A', floor: 1, x: C, facing: 1 });
    return w;
  };
  test('▼를 누르는 동안 ducking, high 총알을 피한다', () => {
    const w = autoWorld();
    w.bullets.push({ floor: 1, x: 800, vx: -900, owner: 'enemy', high: true });
    for (let i = 0; i < 30; i++) step(w, BTN.DOWN);
    expect(w.player.state).toBe('ride');
    expect(w.player.ducking).toBe(true);
    expect(w.events.some((e) => e.type === 'playerDown')).toBe(false);
  });
  test('▼를 떼면 다시 서고 high 총알에 맞는다', () => {
    const w = autoWorld(); w.lives = 1;
    step(w, BTN.DOWN); step(w, 0);
    expect(w.player.ducking).toBe(false);
    w.bullets.push({ floor: 1, x: 800, vx: -900, owner: 'enemy', high: true });
    for (let i = 0; i < 30; i++) step(w, 0);
    expect(w.player.state).toBe('dead');
  });
  test('일반 엘리베이터 안의 ▼는 여전히 운전(엎드리지 않음)', () => {
    const w = world();
    Object.assign(el(w), { y: 2, vy: 0, doors: 'closed', rider: 'player' });
    Object.assign(w.player, { state: 'ride', ridingShaft: 'A', floor: 2, x: C });
    for (let i = 0; i < 10; i++) step(w, BTN.DOWN);
    expect(w.player.ducking).toBe(false);
    expect(el(w).y).toBeLessThan(2);
  });
});
