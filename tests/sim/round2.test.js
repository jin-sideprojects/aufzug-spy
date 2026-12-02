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

describe('2. 깔림 없음: 플레이어와 적 모두 엘리베이터에 치이거나 밀리지 않는다', () => {
  test('아래서 올라오는 차가 통로 안의 플레이어를 지나가도 죽거나 밀려나지 않는다', () => {
    const w = world();
    Object.assign(w.player, { floor: 1, x: C + 10, state: 'idle' });
    Object.assign(el(w), { y: 0, vy: 0, doors: 'closed', parked: false, call: { floor: 2 } });
    for (let i = 0; i < 150; i++) step(w, 0);
    expect(w.player.state).not.toBe('dead');
    expect(w.player.x).toBe(C + 10);
  });

  test('위에서 내려오는 차도 플레이어를 깔지 않는다', () => {
    const w = world(); w.lives = 1;
    Object.assign(w.player, { floor: 1, x: C, state: 'idle' });
    Object.assign(el(w), { y: 2, vy: 0, doors: 'closed', parked: false, call: { floor: 0 } });
    let down = null;
    for (let i = 0; i < 150 && !down; i++) { step(w, 0); down = w.events.find((e) => e.type === 'playerDown'); }
    expect(down).toBeUndefined();
    expect(w.player.state).not.toBe('dead');
  });

  test('적은 엘리베이터에 깔리거나 밀려나지 않고 통로를 지나다닌다', () => {
    const w = world();
    Object.assign(w.player, { floor: 2, x: 100 });
    const e = createEnemy(w, { floor: 1, x: C, facing: 1 }); e.stateT = -1000;
    Object.assign(el(w), { y: 0, vy: 0, doors: 'closed', parked: false, call: { floor: 2 } });
    let down = null;
    for (let i = 0; i < 150 && !down; i++) { step(w, 0); down = w.events.find((x) => x.type === 'enemyDown'); }
    expect(down).toBe(undefined);
    expect(e.x).toBe(C);
  });
});

describe('3. lateBoard 보너스는 한 번 탈 때 한 번만(내렸다 다시 타서 반복 금지)', () => {
  const lateApproach = (w, floor) => {
    Object.assign(el(w), { y: floor, vy: 0, doors: 'closing', doorT: 9 });
    Object.assign(w.player, { floor, x: 5 * COL_PX + COL_PX / 2 - 30, state: 'idle' });   // one step before the 28 px pull point
    w.prevCmd = 0;
    step(w, BTN.RIGHT); step(w, 0);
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
    Object.assign(el(w), { y: 1, vy: 0, doors: 'open', rider: 'player' });
    Object.assign(w.player, { state: 'ride', ridingShaft: 'A', floor: 1, x: C, facing: 1 });
    return w;
  };
  test('탑승 중에는 ▼/▲로 직접 운전할 수 있다(엎드리지 않음)', () => {
    const w = autoWorld();
    for (let i = 0; i < 20; i++) step(w, BTN.DOWN);
    expect(w.player.state).toBe('ride');
    expect(w.player.ducking).toBe(false);
    expect(el(w).y).toBeLessThan(1);
  });
  test('내리고 나면 자동 엘리베이터가 다시 루틴대로 움직인다', () => {
    const w = autoWorld();
    for (let i = 0; i < 20; i++) step(w, BTN.RIGHT);
    expect(w.player.state).not.toBe('ride');
    const y0 = el(w).y;
    for (let i = 0; i < 150 && el(w).y === y0; i++) step(w, 0);
    expect(el(w).y).not.toBe(y0);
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
