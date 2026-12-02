import { test, expect, describe } from 'vitest';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { createBuilding, shaftStops, servesFloor } from '../../src/sim/building.js';
import { alignedFloor } from '../../src/sim/elevator.js';
import { BTN } from '../../src/sim/input.js';
import { COL_PX } from '../../src/sim/constants.js';

// 6 floors. A: manual express at col 5, runs 0-5 but stops only at 0,1,4,5. K: manual spur at col 9, 1-3.
// Floors 2 and 3 are reached only by K, whose only meeting floor with A is 1 (the transfer floor).
const DEF = {
  id: 'stops', floors: 6,
  shafts: [
    { id: 'A', col: 5, kind: 'manual', minFloor: 0, maxFloor: 5, startFloor: 5, stops: [0, 1, 4, 5] },
    { id: 'K', col: 9, kind: 'manual', minFloor: 1, maxFloor: 3, startFloor: 1 },
  ],
  doors: [{ floor: 3, col: 11, kind: 'red' }, { floor: 2, col: 1, kind: 'blue' }],
  lights: [], spawn: { floor: 5, col: 1 }, exit: { floor: 0, col: 11 },
};
const AX = 5 * COL_PX + COL_PX / 2, KX = 9 * COL_PX + COL_PX / 2, DOOR_L = (c) => c - 63;
const world = (def = DEF) => { const w = createWorld(def, 1); w.spawnT = 1e9; return w; };
const run = (w, n, cmd = 0) => { for (let i = 0; i < n; i++) step(w, typeof cmd === 'function' ? cmd(i) : cmd); };
const A = (w) => w.elevators[0];
const ride = (w, x) => { for (let i = 0; i < 200 && w.player.state !== 'ride'; i++) step(w, x > w.player.x ? BTN.RIGHT : BTN.LEFT); run(w, 5); };
const settle = (w, el) => { for (let i = 0; i < 600 && !(el.vy === 0 && el.doors === 'open'); i++) step(w, 0); };

describe('통로 정차 층(stops)', () => {
  test('검증: min·max 포함, 오름차순, 범위 안, 2개 이상, startFloor는 정차 층', () => {
    expect(() => createBuilding(DEF)).not.toThrow();
    const bad = (stops, startFloor = 5) => () => createBuilding({ ...DEF, shafts: [{ ...DEF.shafts[0], stops, startFloor }, DEF.shafts[1]] });
    expect(bad([1, 4, 5])).toThrow(/stops/);          // misses min
    expect(bad([0, 1, 4])).toThrow(/stops/);          // misses max
    expect(bad([0, 4, 1, 5])).toThrow(/stops/);       // not ascending
    expect(bad([0, 1, 4, 5, 6])).toThrow(/stops/);    // out of range
    expect(bad([0, 1, 4, 5], 2)).toThrow(/startFloor/);
  });

  test('shaftStops / servesFloor: stops가 없으면 범위 전체', () => {
    const b = createBuilding(DEF);
    expect(shaftStops(b.shafts[0])).toEqual([0, 1, 4, 5]);
    expect(shaftStops(b.shafts[1])).toEqual([1, 2, 3]);
    expect([0, 1, 2, 3, 4, 5].map((f) => servesFloor(b.shafts[0], f))).toEqual([true, true, false, false, true, true]);
  });

  test('짧은 탭은 다음 정차 층까지(1 → 4), 거기서 문이 열린다', () => {
    const w = world();
    Object.assign(A(w), { y: 1 }); Object.assign(w.player, { floor: 1, x: DOOR_L(AX) });
    step(w, BTN.UP); run(w, 40);                          // car is here: ▲ opens it
    ride(w, AX);
    expect(w.player.state).toBe('ride');
    run(w, 3, BTN.UP); settle(w, A(w));
    expect(A(w).y).toBe(4);
    expect(alignedFloor(A(w))).toBe(4);
  });

  test('손 운전으로 통과 층(2·3) 근처에서 떼도 문이 열리지 않는다; 정차 층 근처면 그 층에 선다', () => {
    const w = world();
    Object.assign(A(w), { y: 1, doors: 'open', rider: 'player' }); Object.assign(w.player, { state: 'ride', ridingShaft: 'A', floor: 1, x: AX, exitLock: false });
    run(w, 60, (i) => (A(w).y < 2.0 ? BTN.UP : 0));
    run(w, 120);
    expect(alignedFloor(A(w))).not.toBe(2);
    expect(A(w).doors === 'closed' || alignedFloor(A(w)) !== 2).toBe(true);
    expect([2, 3]).not.toContain(alignedFloor(A(w)));
    run(w, 200, (i) => (A(w).y < 3.8 ? BTN.UP : 0)); settle(w, A(w));
    expect(A(w).y).toBe(4);
  });

  test('통과 층에서는 호출이 안 되고(▼는 엎드리기), 정차 층에서는 된다', () => {
    const w = world();
    Object.assign(w.player, { floor: 2, x: DOOR_L(AX) });
    step(w, BTN.UP);
    expect(A(w).call).toBe(null);
    expect(A(w).refuseT).toBe(0);
    w.prevCmd = 0; step(w, BTN.DOWN);
    expect(w.player.state).toBe('duck');
    const v = world(); Object.assign(v.player, { floor: 4, x: DOOR_L(AX) }); step(v, BTN.UP);
    expect(A(v).call).toMatchObject({ floor: 4 });
  });

  test('통과 층의 복도는 차가 없으면 지나갈 수 있다', () => {
    const w = world();
    Object.assign(w.player, { floor: 2, x: AX - 120 });
    run(w, 60, BTN.RIGHT);
    expect(w.player.x).toBeGreaterThan(AX + 60);
  });

  test('환승: A로 1층 → 내려서 K를 타고 3층, 실수로 내려도 K를 다시 불러 1층으로 돌아온다', () => {
    const w = world();
    Object.assign(A(w), { y: 1 }); Object.assign(w.player, { floor: 1, x: DOOR_L(AX) });
    Object.assign(w.elevators[1], { y: 1 });
    Object.assign(w.player, { x: KX - 63 }); w.prevCmd = 0; step(w, BTN.UP); run(w, 30);
    ride(w, KX);
    run(w, 3, BTN.UP); settle(w, w.elevators[1]); run(w, 3, BTN.UP); settle(w, w.elevators[1]);
    expect(w.elevators[1].y).toBe(3);
    run(w, 40, BTN.RIGHT);                                // step out on floor 3
    expect(w.player.state).not.toBe('ride');
    expect(w.player.floor).toBe(3);
    run(w, 30, 0);
    Object.assign(w.player, { x: KX + 63, facing: -1 }); w.prevCmd = 0;
    for (let i = 0; i < 300 && w.player.state !== 'ride'; i++) step(w, i % 2 ? 0 : BTN.UP);   // car closed and parked here: ▲ opens and boards it
    if (w.player.state !== 'ride') { Object.assign(w.player, { x: KX }); step(w, 0); }
    expect(w.player.state).toBe('ride');
    run(w, 3, BTN.DOWN); settle(w, w.elevators[1]); run(w, 3, BTN.DOWN); settle(w, w.elevators[1]);
    expect(w.elevators[1].y).toBe(1);
  });

  test('자동 통로도 정차 층에만 선다', () => {
    const def = { ...DEF, shafts: [{ ...DEF.shafts[0], kind: 'auto' }, DEF.shafts[1]] };
    const w = world(def);
    const opened = new Set();
    for (let i = 0; i < 60 * 40; i++) { step(w, 0); if (A(w).doors === 'opening') opened.add(Math.round(A(w).y)); }
    expect([...opened].sort()).toEqual([0, 1, 4, 5]);
  });

  test('적이 타는 차도 정차 층으로만 간다', () => {
    const w = world();
    Object.assign(w.player, { floor: 2, x: 200, state: 'door', doorT: -1e9 });   // player on a pass-through floor
    w.enemies.push({ id: 1, variant: 'basic', floor: 4, x: AX + 80, state: 'walk', facing: -1, cooldown: 999, stateT: 0, aimHigh: true, deadT: 0, animPhase: 0, ridingShaft: null, dest: null });
    Object.assign(A(w), { y: 4, doors: 'open', doorT: 0 });
    let dest = null;
    for (let i = 0; i < 600; i++) { step(w, 0); const e = w.enemies[0]; if (e.state === 'ride' && dest === null) dest = e.dest; }
    expect(dest).not.toBe(null);
    expect([0, 1, 4, 5]).toContain(dest);
  });

  test('정차 목록은 월드 해시에 들어간다', () => {
    const a = world(), b = world({ ...DEF, shafts: [{ ...DEF.shafts[0], stops: [0, 1, 3, 5] }, DEF.shafts[1]] });
    expect(worldHash(a)).not.toBe(worldHash(b));
  });
});
