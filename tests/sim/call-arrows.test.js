import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { COL_PX, CALL_PRESS_TICKS } from '../../src/sim/constants.js';

// mini: shaft A col 5 serving 0-2; the player stands at the doorway on floor 2
const DOORWAY_X = 5 * COL_PX - 15;
function setup(carFloor = 0, rider = null) {
  const w = createWorld(mini, 1); w.spawnT = 1e9;
  Object.assign(w.elevators[0], { y: carFloor, vy: 0, doors: 'closed', doorT: 0, parked: true, rider });
  w.player.x = DOORWAY_X;
  return w;
}

describe('호출 버튼 기록(화살표 표시용, 호출 규칙은 그대로)', () => {
  test('▲로 부르면 call.btn = up, 누른 표시 press = {floor, btn, t}', () => {
    const w = setup();
    step(w, BTN.UP);
    expect(w.elevators[0].call).toMatchObject({ floor: 2, btn: 'up' });
    expect(w.elevators[0].callPress).toEqual({ floor: 2, btn: 'up', t: CALL_PRESS_TICKS });
  });

  test('▼로 부르면 down', () => {
    const w = setup();
    step(w, BTN.DOWN);
    expect(w.elevators[0].call).toMatchObject({ floor: 2, btn: 'down' });
    expect(w.elevators[0].callPress.btn).toBe('down');
  });

  test('거절돼도 누른 버튼이 남는다(빨간 표시용), 호출은 생기지 않는다', () => {
    const w = setup(0, 'enemy');
    step(w, BTN.UP);
    expect(w.elevators[0].call).toBe(null);
    expect(w.elevators[0].refuseT).toBeGreaterThan(0);
    expect(w.elevators[0].callPress).toMatchObject({ floor: 2, btn: 'up' });
  });

  test('누른 표시는 CALL_PRESS_TICKS 뒤 꺼진다', () => {
    const w = setup(2);                   // car already here: the press just opens it
    step(w, BTN.UP);
    for (let i = 0; i < CALL_PRESS_TICKS + 2; i++) step(w, 0);
    expect(w.elevators[0].callPress.t).toBe(0);
  });

  test('도착 시간은 버튼 기록 전과 같다(▲·▼ 같은 호출)', () => {
    const arrive = (cmd) => { const w = setup(); step(w, cmd); for (let n = 1; n < 2000; n++) { if (w.elevators[0].y === 2 && w.elevators[0].doors === 'opening') return n; step(w, 0); } return -1; };
    expect(arrive(BTN.UP)).toBe(arrive(BTN.DOWN));
    expect(arrive(BTN.UP)).toBeGreaterThan(0);
  });

  test('화살표 기록(callPress)과 탑승자의 탭 기록은 서로 섞이지 않는다', () => {
    const w = setup(2);                                   // car here: ▲ opens it
    step(w, BTN.UP); expect(w.elevators[0].callPress.btn).toBe('up');
    for (let i = 0; i < 40 && Math.abs(w.player.x - (5 * COL_PX + COL_PX / 2)) >= 27; i++) step(w, BTN.RIGHT);
    step(w, 0);
    expect(w.player.state).toBe('ride');
    for (let i = 0; i < 40; i++) step(w, 0);              // doors stay open with the rider; let go of ▶
    for (let i = 0; i < 3; i++) step(w, BTN.DOWN);         // a short tap: exactly one floor down
    for (let i = 0; i < 200 && !(w.elevators[0].y === 1 && w.elevators[0].vy === 0); i++) step(w, 0);
    expect(w.elevators[0].y).toBe(1);
    expect(w.elevators[0].callPress).toMatchObject({ floor: 2, btn: 'up' });
  });

  test('누른 버튼은 월드 해시에 들어간다', () => {
    const a = setup(), b = setup();
    step(a, BTN.UP); step(b, BTN.DOWN);
    expect(worldHash(a)).not.toBe(worldHash(b));
  });
});
