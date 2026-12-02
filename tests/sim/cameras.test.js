import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { createBuilding } from '../../src/sim/building.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { BTN } from '../../src/sim/input.js';
import { cameraSpot, cameraPeriod, cameraWindow, DOOR_RUN_TICKS } from '../../src/sim/cameras.js';
import { CAM_SEE_PX, CAM_DWELL_TICKS, ALARM_TICKS, CARD_TICKS, DOOR_ENTER_TICKS, DARK_TICKS } from '../../src/sim/constants.js';

// red door 1:3 (x 315); the shaft (col 5, x 495) is to its right, so the camera sweeps from the door
// to the left wall: from 3 (door) to 0
const def = { ...mini, lights: [], doors: [...mini.doors, { floor: 1, col: 3, kind: 'red' }], cameras: [{ floor: 1, from: 3, to: 0 }] };
const DOOR = 315;
const world = (o = {}) => { const w = createWorld(def, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: 400, facing: -1, state: 'idle' }, o); w.prevCmd = 0; return w; };
const run = (w, n, cmd = 0) => { const evs = []; for (let i = 0; i < n; i++) { step(w, typeof cmd === 'function' ? cmd(i) : cmd); evs.push(...w.events); } return evs; };

describe('감시카메라 움직임', () => {
  test('검증: from 칸에는 빨간 문이 있어야 하고, 범위는 건물 안, from≠to', () => {
    expect(() => createBuilding(def)).not.toThrow();
    expect(() => createBuilding({ ...def, cameras: [{ floor: 1, from: 2, to: 0 }] })).toThrow(/camera/);
    expect(() => createBuilding({ ...def, cameras: [{ floor: 1, from: 3, to: 3 }] })).toThrow(/camera/);
    expect(() => createBuilding({ ...def, cameras: [{ floor: 1, from: 3, to: 12 }] })).toThrow(/camera/);
  });

  test('문 쪽 끝(from)에서 머물렀다가 반대 끝까지 갔다 돌아온다(틱으로 계산)', () => {
    const cam = createWorld(def, 1).building.cameras[0];
    expect(cameraSpot(cam, 0)).toBe(DOOR);
    expect(cameraSpot(cam, CAM_DWELL_TICKS - 1)).toBe(DOOR);
    const xs = Array.from({ length: cameraPeriod(cam) }, (_, t) => cameraSpot(cam, t));
    expect(Math.min(...xs)).toBe(45); expect(Math.max(...xs)).toBe(DOOR);
    expect(cameraSpot(cam, 77)).toBe(cameraSpot(cam, 77 + cameraPeriod(cam)));
  });

  test('반대쪽 끝을 비추는 동안 빨간 문을 열고 나올 시간이 1초 이상 남는다', () => {
    const cam = createWorld(def, 1).building.cameras[0];
    expect(DOOR_RUN_TICKS).toBeGreaterThanOrEqual(DOOR_ENTER_TICKS);
    expect(cameraWindow(cam)).toBeGreaterThanOrEqual(DOOR_RUN_TICKS + 60);
  });
});

describe('들킴 → 경보', () => {
  test('불빛 안에 서 있으면 경보(alarm, source camera), 7초 동안, 다시 들키면 다시 채움', () => {
    const w = world({ x: DOOR + 20 });
    const evs = run(w, 2);
    expect(evs.find((e) => e.type === 'alarm')).toMatchObject({ source: 'camera', floor: 1 });
    expect(w.alarmT).toBeGreaterThan(ALARM_TICKS - 3);
    expect(run(w, 30).filter((e) => e.type === 'alarm').length).toBe(0);       // still on: no second alarm event
    expect(w.alarmT).toBeGreaterThan(ALARM_TICKS - 3);                          // refilled while seen
    w.player.x = 900; run(w, ALARM_TICKS + 2);
    expect(w.alarmT).toBe(0);
  });

  test('불빛 밖(문에서 71px), 문 안, 어두운 층, 직원 카드면 안 들킨다', () => {
    expect(run(world({ x: DOOR + CAM_SEE_PX + 1 }), 30).some((e) => e.type === 'alarm')).toBe(false);
    expect(run(world({ x: DOOR, state: 'door', doorT: -1e9 }), 30).some((e) => e.type === 'alarm')).toBe(false);
    const d = world({ x: DOOR }); d.floors[1].darkTicks = DARK_TICKS;
    expect(run(d, 30).some((e) => e.type === 'alarm')).toBe(false);
    expect(run(world({ x: DOOR, cardT: CARD_TICKS }), 30).some((e) => e.type === 'alarm')).toBe(false);
  });

  test('불빛이 반대쪽으로 가면 숨는 자리에서 문서를 꺼내고 돌아와도 안 들킨다', () => {
    const w = world({ x: DOOR + CAM_SEE_PX + 1 });
    const cam = w.building.cameras[0];
    while (cameraSpot(cam, w.tick + 1) > DOOR - CAM_SEE_PX) run(w, 1);          // wait until the beam has left the door
    let phase = 'in';
    const evs = run(w, 200, () => {
      const p = w.player;
      if (phase === 'in') { if (p.state === 'door') { phase = 'inside'; return 0; } return Math.abs(p.x - DOOR) <= 25 ? (w.prevCmd & BTN.UP ? 0 : BTN.UP) : BTN.LEFT; }
      if (phase === 'inside') { if (p.state !== 'door') phase = 'out'; return 0; }
      return p.x < DOOR + CAM_SEE_PX + 5 ? BTN.RIGHT : 0;
    });
    expect(w.docs.collected).toBe(1);
    expect(evs.some((e) => e.type === 'alarm')).toBe(false);
  });

  test('그냥 걸어 들어가면(불빛이 문에 있을 때) 들킨다', () => {
    const w = world({ x: DOOR + 120 });
    expect(run(w, 30, BTN.LEFT).some((e) => e.type === 'alarm')).toBe(true);
  });
});

describe('경보 중 적: 더 자주·더 많이 나오고 플레이어를 찾아온다', () => {
  test('경보가 울리면 다음 적이 20틱 안에 나온다', () => {
    const w = world({ x: DOOR + 20 }); w.spawnT = 2000;
    const evs = run(w, 25);
    expect(evs.some((e) => e.type === 'enemySpawn')).toBe(true);
  });

  test('경보 중에는 같은 층의 적이 거리와 상관없이 플레이어 쪽으로 온다', () => {
    const calm = world({ x: 900 }), alarm = world({ x: 900 });
    for (const w of [calm, alarm]) { w.building.cameras.length = 0; const e = createEnemy(w, { floor: 1, x: 300, facing: -1 }); Object.assign(e, { state: 'walk', cooldown: 1e9 }); w.difficulty.sightPx = 300; }
    alarm.alarmT = ALARM_TICKS;
    run(calm, 60); run(alarm, 60);
    expect(alarm.enemies[0].x).toBeGreaterThan(calm.enemies[0].x + 50);
    expect(alarm.enemies[0].facing).toBe(1);
  });

  test('경보 중 다른 층의 적은 플레이어 층으로 가는 통로 쪽으로 걸어간다', () => {
    const w = world({ x: 900 }); w.building.cameras.length = 0;
    const e = createEnemy(w, { floor: 2, x: 900, facing: 1 }); Object.assign(e, { state: 'walk', cooldown: 1e9 });
    w.alarmT = ALARM_TICKS;
    run(w, 30);
    expect(e.facing).toBe(-1); expect(e.x).toBeLessThan(900);
  });

  test('경보 중에는 출현 간격이 짧아지고 최대 적 수가 늘어난다', () => {
    const count = (alarm) => {
      const w = createWorld({ ...def, cameras: [], doors: [...def.doors, { floor: 0, col: 2, kind: 'blue' }, { floor: 2, col: 8, kind: 'blue' }] }, 3);
      Object.assign(w.player, { floor: 1, x: 600, state: 'idle' }); w.difficulty.maxEnemies = 1;
      let n = 0;
      for (let i = 0; i < 1200; i++) { if (alarm) w.alarmT = ALARM_TICKS; step(w, 0); n += w.events.filter((e) => e.type === 'enemySpawn').length; for (const en of w.enemies) en.cooldown = 1e9; }
      return n;
    };
    expect(count(true)).toBeGreaterThan(count(false));
  });

  test('경보 중 다른 층의 적은 빈 통로 안으로 들어가지 않고 문 밖에서 기다렸다가 차가 열리면 탄다', () => {
    const w = world({ floor: 0, x: 200 }); w.building.cameras.length = 0;
    // 차는 2층에서 닫힌 채 대기, 적은 1층에서 통로(x=495)로 이동
    Object.assign(w.elevators[0], { y: 2, vy: 0, doors: 'closed', parked: true });
    const e = createEnemy(w, { floor: 1, x: 700, facing: -1 });
    Object.assign(e, { state: 'walk', cooldown: 1e9 });
    w.alarmT = ALARM_TICKS;
    run(w, 120);
    // 통로 안(495 ± 59)으로 들어가지 않고 문 밖에서 대기
    expect(e.state).toBe('walk');
    expect(e.x).toBeGreaterThanOrEqual(495 + 59);

    // 차가 1층으로 내려와도 깔리지 않고, 문이 열리면 탑승한다
    w.elevators[0].call = { floor: 1 };
    w.alarmT = ALARM_TICKS;
    const evs = run(w, 110);
    expect(evs.some((ev) => ev.type === 'enemyBoard' && ev.id === e.id)).toBe(true);
    expect(e.state).not.toBe('dead');
  });
});
