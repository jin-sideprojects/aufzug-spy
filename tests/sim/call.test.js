import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { CALL_SPEED, CALL_HOLD_TICKS, DOOR_TICKS, COL_PX, TICK_HZ } from '../../src/sim/constants.js';
import { randomCmds, run } from './helpers.js';

// mini: 3 floors; shaft A at col 5 (centre 495, doorway edge 440); player spawns on floor 2
const DOORWAY_X = 5 * COL_PX - 15;            // standing just in front of the shaft
const el = (w) => w.elevators[0];
const repeat = (w, cmd, n) => { for (let i = 0; i < n; i++) step(w, cmd); };
const arrived = (w, floor) => el(w).y === floor && el(w).doors === 'opening' && el(w).doorT === 0;

// world with car A parked (closed, empty) on `carFloor`, player at the doorway on floor 2
function setup({ kind = 'manual', carFloor = 0, doors = 'closed', parked = true } = {}) {
  const def = { ...mini, shafts: [{ ...mini.shafts[0], kind }] };
  const w = createWorld(def, 1);
  Object.assign(el(w), { y: carFloor, vy: 0, doors, doorT: 0, parked });
  w.player.x = DOORWAY_X;
  return w;
}
// press once on `t0`, then keep running `cmdAfter`; returns ticks from the press to arrival
function ticksToArrive(w, cmdPress, cmdAfter = () => 0, floor = 2, max = 2000) {
  step(w, cmdPress);
  for (let n = 1; n <= max; n++) { if (arrived(w, floor)) return n - 1; step(w, cmdAfter(n)); }
  return Infinity;
}

describe('빈 엘리베이터 부르기', () => {
  test('상수', () => { expect(CALL_SPEED).toBe(0.8); });

  test('비어 있고 다른 층에 있는 일반 엘리베이터를 ▲로 부르면, 멀리 있을수록 더 빠르게 와서 문이 열린다', () => {
    const n1 = ticksToArrive(setup({ carFloor: 1 }), BTN.UP);
    expect(Math.abs(n1 - (1 / CALL_SPEED) * TICK_HZ)).toBeLessThanOrEqual(1);
    const w = setup({ carFloor: 0 });
    const n2 = ticksToArrive(w, BTN.UP);
    expect(n2 / 2).toBeLessThan(n1);
    repeat(w, 0, DOOR_TICKS);
    expect(el(w).doors).toBe('open');
  });

  test('▼로도 부를 수 있고, 통로 앞에서는 엎드리지 않는다', () => {
    const w = setup({ carFloor: 0 });
    step(w, BTN.DOWN);
    expect(w.player.state).not.toBe('duck');
    expect(el(w).call).toMatchObject({ floor: 2, btn: 'down' });   // btn: which arrow lights (display only)
  });

  test('호출이 접수되면 이벤트가 나온다', () => {
    const w = setup({ carFloor: 1 });
    step(w, BTN.UP);
    expect(w.events).toContainEqual({ type: 'call', shaftId: 'A', floor: 2 });
  });

  test('화물용은 두 배 걸린다', () => {
    const nNormal = ticksToArrive(setup({ carFloor: 0 }), BTN.UP);
    const nCargo = ticksToArrive(setup({ kind: 'cargo', carFloor: 0 }), BTN.UP);
    expect(Math.abs(nCargo - nNormal * 2)).toBeLessThanOrEqual(2);
  });

  test('자동 엘리베이터는 호출 신호를 무시한다(▼는 엎드리기 그대로)', () => {
    const w = setup({ kind: 'auto', carFloor: 0, parked: false });
    step(w, BTN.UP);
    expect(el(w).call).toBe(null);
    expect(w.events.some((e) => e.type === 'call' || e.type === 'callRefused')).toBe(false);
    step(w, 0); step(w, BTN.DOWN);
    expect(w.player.state).toBe('duck');
  });

  test('오는 중에 다시 눌러도 도착 시간이 같다', () => {
    const once = ticksToArrive(setup({ carFloor: 0 }), BTN.UP);
    const mashed = ticksToArrive(setup({ carFloor: 0 }), BTN.UP, (n) => (n % 6 < 3 ? BTN.UP : 0));
    expect(mashed).toBe(once);
  });

  test('통로 앞이 아닌 곳에서 ▼는 엎드리기 그대로다', () => {
    const w = setup({ carFloor: 0 });
    w.player.x = 1 * COL_PX + 45;
    step(w, BTN.DOWN);
    expect(w.player.state).toBe('duck');
    expect(el(w).call).toBe(null);
  });

  test('처음부터 문이 열린 채 다른 층에 서 있던 차는 문부터 닫고 온다(+DOOR_TICKS)', () => {
    const nClosed = ticksToArrive(setup({ carFloor: 0 }), BTN.UP);
    const nOpen = ticksToArrive(setup({ carFloor: 0, doors: 'open', parked: false }), BTN.UP);
    expect(Math.abs(nOpen - (nClosed + DOOR_TICKS))).toBeLessThanOrEqual(1);
  });

  test('플레이어가 떠나도 호출된 층까지 와서 문을 열고, 아무도 안 타면 닫고 그 층에 멈춰 있다', () => {
    const w = setup({ carFloor: 0 }); w.spawnT = 1e9;
    step(w, BTN.UP);
    repeat(w, BTN.LEFT, 40);                                  // walks away
    let n = 0; while (!arrived(w, 2) && n++ < 400) step(w, 0);
    expect(arrived(w, 2)).toBe(true);
    repeat(w, 0, DOOR_TICKS + CALL_HOLD_TICKS + DOOR_TICKS + 2);
    expect(el(w).doors).toBe('closed');
    repeat(w, 0, 300);
    expect(el(w).doors).toBe('closed');
    expect(el(w).y).toBe(2);
  });

  test('같은 층에 문 닫고 서 있는 빈 차는 ▲로 문이 열린다', () => {
    const w = setup({ carFloor: 2 });
    step(w, BTN.UP);
    expect(el(w).doors).toBe('opening');
  });

  test('호출로 온 차에 타면 문이 저절로 닫히지 않는다', () => {
    const w = setup({ carFloor: 1 });
    step(w, BTN.UP);
    let n = 0; while (el(w).doors !== 'open' && n++ < 400) step(w, 0);
    for (let i = 0; i < 20 && Math.abs(w.player.x - (5 * COL_PX + COL_PX / 2)) >= 27; i++) step(w, BTN.RIGHT);
    step(w, 0);
    expect(w.player.state).toBe('ride');
    repeat(w, 0, CALL_HOLD_TICKS + 30);
    expect(el(w).doors).toBe('open');
  });
});

describe('호출 거절', () => {
  test('적이 타고 있으면 호출되지 않고 거절 램프가 켜진다', () => {
    const w = setup({ carFloor: 0 });
    el(w).rider = 'enemy';
    step(w, BTN.UP);
    expect(el(w).call).toBe(null);
    expect(el(w).refuseT).toBeGreaterThan(0);
    expect(w.events).toContainEqual({ type: 'callRefused', shaftId: 'A', floor: 2 });
  });

  test('다른 층의 호출로 움직이는 중이면 거절', () => {
    const w = setup({ carFloor: 0 });
    el(w).call = { floor: 1 };
    step(w, BTN.UP);
    expect(el(w).call).toEqual({ floor: 1 });
    expect(el(w).refuseT).toBeGreaterThan(0);
  });

  test('거절 램프는 잠깐 뒤 꺼진다', () => {
    const w = setup({ carFloor: 0 });
    el(w).rider = 'enemy';
    step(w, BTN.UP);
    repeat(w, 0, 120);
    expect(el(w).refuseT).toBe(0);
  });
});

test('결정론 테스트는 계속 통과한다(호출 포함 입력)', () => {
  const cmds = randomCmds(900, 7);
  expect(run(mini, 3, cmds)).toBe(run(mini, 3, cmds));
});
