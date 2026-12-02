import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { createBuilding } from '../../src/sim/building.js';
import { BTN } from '../../src/sim/input.js';
import { shockOn, droneX } from '../../src/sim/hazards.js';
import { SHOCK_CYCLE, SHOCK_ON, DRONE_SPEED, LASER_REST, CARD_TICKS, ALARM_TICKS, DEATH_TICKS } from '../../src/sim/constants.js';

// mini: shaft A col 5 (floors 0-2), red door 1:1, blue door 1:10. Player walks right on floor 1 from x 600.
const withH = (hazards) => ({ ...mini, lights: [], hazards });
const world = (def, o = {}) => { const w = createWorld(def, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: 600, facing: 1, state: 'idle' }, o); w.prevCmd = 0; return w; };
const run = (w, n, cmd = 0) => { const evs = []; for (let i = 0; i < n; i++) { step(w, typeof cmd === 'function' ? cmd(i) : cmd); evs.push(...w.events); } return evs; };
// walk right, jump once when dist px before x
const jumpOver = (w, x, dist = 70) => (i) => (w.player.state !== 'jump' && x - w.player.x <= dist && x - w.player.x > 0 && !(w.prevCmd & BTN.JUMP) ? BTN.RIGHT | BTN.JUMP : BTN.RIGHT);

describe('장애물 검증', () => {
  test('종류는 shock·drone·laser, 자리 규칙은 폭탄과 같다', () => {
    expect(() => createBuilding(withH([{ kind: 'shock', floor: 1, col: 11 }, { kind: 'laser', floor: 1, col: 2 }, { kind: 'drone', floor: 1, from: 7, to: 9 }]))).not.toThrow();
    const bad = (h) => () => createBuilding(withH([h]));
    expect(bad({ kind: 'spikes', floor: 1, col: 8 })).toThrow(/hazard/);
    expect(bad({ kind: 'shock', floor: 1, col: 5 })).toThrow(/hazard/);         // shaft column
    expect(bad({ kind: 'shock', floor: 1, col: 4 })).toThrow(/hazard/);         // beside the doorway
    expect(bad({ kind: 'laser', floor: 1, col: 1 })).toThrow(/hazard/);         // red door
    expect(bad({ kind: 'laser', floor: 2, col: 2 })).toThrow(/hazard/);         // spawn
    expect(bad({ kind: 'drone', floor: 1, from: 7, to: 10 })).toThrow(/hazard/);   // range covers the blue door
    expect(bad({ kind: 'drone', floor: 1, from: 3, to: 7 })).toThrow(/hazard/);    // range crosses the shaft
    expect(bad({ kind: 'drone', floor: 1, from: 8, to: 8 })).toThrow(/hazard/);
    expect(() => createBuilding({ ...withH([{ kind: 'shock', floor: 1, col: 8 }]), bombs: [{ floor: 1, col: 8 }] })).toThrow(/hazard/);
  });
});

describe('전기 바닥(shock)', () => {
  const def = withH([{ kind: 'shock', floor: 1, col: 8 }]);
  test('주기 150틱 중 100틱 켜짐, 틱으로 정해진다', () => {
    const h = createWorld(def, 1).hazards[0];
    let on = 0; for (let t = 0; t < SHOCK_CYCLE; t++) if (shockOn(h, t)) on += 1;
    expect(on).toBe(SHOCK_ON);
    expect(shockOn(h, 7)).toBe(shockOn(h, 7 + SHOCK_CYCLE));
  });
  test('켜진 판 위를 걸으면 감전 사망(cause shock), 꺼져 있을 때는 지나간다', () => {
    const w = world(def); const h = w.hazards[0];
    while (!shockOn(h, w.tick + 1)) w.tick += 1;
    Object.assign(w.player, { x: 765 });
    const evs = run(w, 2);
    expect(evs.find((e) => e.type === 'playerDown')).toMatchObject({ cause: 'shock' });
    const v = world(def); const hv = v.hazards[0];
    while (shockOn(hv, v.tick + 1)) v.tick += 1;
    Object.assign(v.player, { x: 765 });
    expect(run(v, 2).some((e) => e.type === 'playerDown')).toBe(false);
  });
  test('걸으면서 점프하면 켜져 있어도 넘어간다', () => {
    const w = world(def);
    w.tick = 0; while (!shockOn(w.hazards[0], w.tick + 30)) w.tick += 1;    // on while we cross
    const evs = run(w, 120, jumpOver(w, 765));
    expect(evs.some((e) => e.type === 'playerDown')).toBe(false);
    expect(w.player.x).toBeGreaterThan(820);
  });
});

describe('순찰 드론(drone)', () => {
  const def = withH([{ kind: 'drone', floor: 1, from: 7, to: 9 }]);
  test('from~to 칸 사이를 90px/s로 왕복(틱으로 계산)', () => {
    const h = createWorld(def, 1).hazards[0];
    const xs = Array.from({ length: 400 }, (_, t) => droneX(h, t));
    expect(Math.min(...xs)).toBeCloseTo(675, 0); expect(Math.max(...xs)).toBeCloseTo(855, 0);
    expect(Math.abs(xs[1] - xs[0])).toBeCloseTo(DRONE_SPEED / 60, 5);
    expect(droneX(h, 123)).toBe(droneX(h, 123 + 240));                   // period = 2 * 180 px / 1.5 px
  });
  test('부딪히면 사망(cause drone), 넘어가면 산다', () => {
    const w = world(def);
    const evs = run(w, 200, BTN.RIGHT);
    expect(evs.find((e) => e.type === 'playerDown')).toMatchObject({ cause: 'drone' });
    const v = world(def);
    const hop = (i) => { const d = droneX(v.hazards[0], v.tick) - v.player.x; return v.player.state !== 'jump' && d > 0 && d <= 80 && !(v.prevCmd & BTN.JUMP) ? BTN.RIGHT | BTN.JUMP : (d < -60 ? 0 : BTN.RIGHT); };
    const evs2 = run(v, 200, hop);
    expect(evs2.some((e) => e.type === 'playerDown')).toBe(false);
  });
});

describe('발목 레이저(laser)', () => {
  const def = withH([{ kind: 'laser', floor: 1, col: 8 }]);
  test('걸어서 끊으면 경보(죽지 않음), 레이저는 잠깐 꺼짐', () => {
    const w = world(def);
    const evs = run(w, 60, BTN.RIGHT);
    expect(evs.find((e) => e.type === 'alarm')).toMatchObject({ source: 'laser', floor: 1 });
    expect(evs.some((e) => e.type === 'playerDown')).toBe(false);
    expect(w.alarmT).toBeGreaterThan(ALARM_TICKS - 60);
    expect(w.hazards[0].rest).toBeGreaterThan(0);
    expect(w.hazards[0].rest).toBeLessThanOrEqual(LASER_REST);
  });
  test('점프로 넘으면 경보 없음, 직원 카드가 있으면 그냥 걸어도 경보 없음', () => {
    const w = world(def);
    expect(run(w, 120, jumpOver(w, 765)).some((e) => e.type === 'alarm')).toBe(false);
    const c = world(def, { cardT: CARD_TICKS });
    expect(run(c, 60, BTN.RIGHT).some((e) => e.type === 'alarm')).toBe(false);
  });
  test('재시작하면 레이저가 다시 켜지고 경보가 끝난다; 결정론', () => {
    const w = world(def);
    run(w, 60, BTN.RIGHT);
    w.player.state = 'dead'; w.player.deadT = DEATH_TICKS - 1;
    run(w, 1);
    expect(w.alarmT).toBe(0); expect(w.hazards[0].rest).toBe(0); expect(w.player.cardT).toBe(0);
    const a = world(def), b = world(def);
    run(a, 90, BTN.RIGHT); run(b, 90, BTN.RIGHT);
    expect(worldHash(a)).toBe(worldHash(b));
  });
});
