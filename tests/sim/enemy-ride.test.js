import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { recordCalls } from '../helpers/fakeCtx.js';
import { drawWorld } from '../../src/render/view.js';
import { getTheme } from '../../src/render/theme.js';

// mini: floors 0-2, shaft A col 5 (x 450..540, centre 495)
const C = 495;
const world = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; return w; };
const el = (w) => w.elevators[0];
const until = (w, pred, max, cmd = 0) => { for (let i = 0; i < max && !pred(w); i++) step(w, cmd); return pred(w); };

// enemy on floor 1 walking left toward the open car; player on floor 0 (out of its sight)
function rideScene() {
  const w = world();
  Object.assign(el(w), { y: 1, vy: 0, doors: 'open', doorT: 0, parked: false });
  Object.assign(w.player, { floor: 0, x: 200, facing: 1 });
  const e = createEnemy(w, { floor: 1, x: 620, facing: -1 });
  Object.assign(e, { state: 'walk', stateT: 0, cooldown: 0 });
  return { w, e };
}

describe('적이 엘리베이터를 탄다', () => {
  test('복도를 걷던 적이 문이 열린 빈 차에 들어가면 탄다', () => {
    const { w, e } = rideScene();
    expect(until(w, () => e.state === 'ride', 80)).toBe(true);
    expect(el(w).rider).toBe('enemy');
    expect(e.ridingShaft).toBe('A');
    expect(e.x).toBe(C);
  });

  test('탄 적은 플레이어가 있는 층으로 간다(차가 문을 닫고 움직인다)', () => {
    const { w, e } = rideScene();
    until(w, () => e.state === 'ride', 80);
    expect(until(w, () => el(w).y === 0 && el(w).doors !== 'closed', 400)).toBe(true);
    expect(e.floor).toBe(0);
  });

  test('문이 열렸을 때 플레이어가 그 층에 있으면 마주친다: 적이 바로 나와 플레이어 쪽으로 조준', () => {
    const { w, e } = rideScene();
    w.player.x = 380;                                    // waiting near the doorway on floor 0
    until(w, () => e.state === 'ride', 80);
    until(w, () => el(w).y === 0 && el(w).doors === 'open', 400);
    expect(until(w, () => e.state === 'aim', 4)).toBe(true);
    expect(e.floor).toBe(0);
    expect(e.facing).toBe(-1);
    expect(el(w).rider).toBe(null);
    expect(Math.abs(e.x - C)).toBeGreaterThanOrEqual(55);   // stepped out of the car
  });

  test('적이 탄 차(문이 닫히는 중)에는 플레이어가 타지 않고 길도 막히지 않는다', () => {
    const w = world();
    Object.assign(el(w), { y: 2, vy: 0, doors: 'closing', doorT: 0, rider: 'enemy', call: { floor: 0, speed: 1.8, enemy: true } });
    const e = createEnemy(w, { floor: 2, x: C }); Object.assign(e, { state: 'ride', ridingShaft: 'A', dest: 0 });
    Object.assign(w.player, { floor: 2, x: 380 });
    for (let i = 0; i < 20; i++) step(w, BTN.RIGHT);
    expect(w.player.state).not.toBe('ride');
    expect(w.player.x).toBeGreaterThan(440);
  });

  test('문이 열린 차 안의 적은 총에 맞는다; 죽으면 차가 비워진다', () => {
    const w = world();
    Object.assign(el(w), { y: 0, vy: 0, doors: 'open', rider: 'enemy' });
    const e = createEnemy(w, { floor: 0, x: C }); Object.assign(e, { state: 'ride', ridingShaft: 'A', dest: 0, stateT: 0, exitT: -1000 });
    Object.assign(w.player, { floor: 0, x: 200, facing: 1 });
    w.prevCmd = 0;
    let down = null;
    step(w, BTN.FIRE);
    for (let i = 0; i < 40 && !down; i++) { step(w, 0); down = w.events.find((x) => x.type === 'enemyDown'); }
    expect(down).toMatchObject({ id: e.id, cause: 'shot' });
    expect(el(w).rider).toBe(null);
  });

  test('타고 있는 적은 차에 깔리지 않는다', () => {
    const { w, e } = rideScene();
    until(w, () => e.state === 'ride', 80);
    until(w, () => el(w).y === 0 && el(w).doors === 'open', 400);
    expect(w.events.some((x) => x.type === 'enemyDown')).toBe(false);
  });

  test('플레이어를 보고 있는 적은 차에 타지 않고 싸운다', () => {
    const { w, e } = rideScene();
    Object.assign(w.player, { floor: 1, x: 900 });       // same floor, in sight
    for (let i = 0; i < 80; i++) { step(w, 0); w.bullets = []; }
    expect(e.state).not.toBe('ride');
  });

  test('타고 있는 적은 차 안에 그려진다', () => {
    const w = world();
    Object.assign(el(w), { y: 2, vy: 0, doors: 'open', rider: 'enemy' });
    const e = createEnemy(w, { floor: 2, x: C }); Object.assign(e, { state: 'ride', ridingShaft: 'A', dest: 2 });
    w.player.floor = 2;
    const styles = new Set(recordCalls((g) => drawWorld(g, w, { y: 2 })).filter((c) => c.op === 'fill').map((c) => c.style));
    expect(styles.has(getTheme().enemy.suit)).toBe(true);
  });

  test('결정론: 적이 타는 장면도 같은 시드·입력이면 같은 해시', () => {
    const a = rideScene(), b = rideScene();
    for (let i = 0; i < 500; i++) { step(a.w, 0); step(b.w, 0); }
    expect(worldHash(a.w)).toBe(worldHash(b.w));
  });
});

import { killPlayer } from '../../src/sim/combat.js';
import { DEATH_TICKS } from '../../src/sim/constants.js';

test('플레이어가 다시 시작할 때 적이 타고 있던 차는 비워진다(유령 탑승자로 막히지 않음)', () => {
  const { w, e } = rideScene();
  until(w, () => e.state === 'ride', 80);
  expect(el(w).rider).toBe('enemy');
  killPlayer(w, 'shot');
  let respawned = false;
  for (let i = 0; i < DEATH_TICKS + 2 && !respawned; i++) { step(w, 0); respawned = w.events.some((x) => x.type === 'respawn'); }
  expect(respawned).toBe(true);
  expect(w.enemies.length).toBe(0);
  expect(el(w).rider).toBe(null);
  expect(el(w).call?.enemy ?? false).toBe(false);
});

test('적은 일반 상황에서도 수동 엘리베이터를 호출하고 타고 이동한다', () => {
  const w = world();
  Object.assign(el(w), { y: 2, vy: 0, doors: 'closed', parked: true });
  Object.assign(w.player, { floor: 0, x: 200, facing: 1 });
  const e = createEnemy(w, { floor: 1, x: 700, facing: -1 });
  Object.assign(e, { state: 'walk', stateT: 30, cooldown: 0 });
  expect(until(w, () => e.state === 'ride', 250)).toBe(true);
  expect(el(w).rider).toBe('enemy');
});

test('평소에는 적 3명 중 1명만 엘리베이터를 이용하고, 경보 시에는 2명 중 1명(반수)이 이용한다', () => {
  // 평소: id 1,2,3 중 id 1만 탑승 가능 (id 2, 3은 지나감)
  const w = world();
  Object.assign(el(w), { y: 1, vy: 0, doors: 'open', doorT: 0, parked: false });
  Object.assign(w.player, { floor: 0, x: 200 });
  const e1 = createEnemy(w, { floor: 1, x: 800, facing: -1 }); // id 1 -> 1/3
  const e2 = createEnemy(w, { floor: 1, x: 600, facing: -1 }); // id 2 -> 불가
  const e3 = createEnemy(w, { floor: 1, x: 620, facing: -1 }); // id 3 -> 불가
  for (const e of [e1, e2, e3]) Object.assign(e, { state: 'walk', cooldown: 1e9 });
  for (let i = 0; i < 60; i++) step(w, 0);
  expect(e2.state).toBe('walk');
  expect(e3.state).toBe('walk');

  // 경보: id 2는 불가, id 3은 반수(홀수)에 포함되어 탑승 가능
  const w2 = world();
  Object.assign(w2.elevators[0], { y: 1, vy: 0, doors: 'open', doorT: 0, parked: false });
  Object.assign(w2.player, { floor: 0, x: 200 });
  w2.alarmT = 300;
  createEnemy(w2, { floor: 2, x: 200 }); // id 1
  const a2 = createEnemy(w2, { floor: 1, x: 620, facing: -1 }); // id 2 -> 불가
  const a3 = createEnemy(w2, { floor: 1, x: 620, facing: -1 }); // id 3 -> 가능
  Object.assign(a2, { state: 'walk', cooldown: 1e9 });
  Object.assign(a3, { state: 'walk', cooldown: 1e9 });
  expect(until(w2, () => a3.state === 'ride', 80)).toBe(true);
  expect(a2.state).toBe('walk');
});
