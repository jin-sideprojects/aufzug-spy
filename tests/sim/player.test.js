import { test, expect, describe } from 'vitest';
import stage01 from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { alignedFloor } from '../../src/sim/elevator.js';
import { COL_PX, COLS, DOOR_TICKS, JUMP_TICKS, WALK_SPEED, JUMP_HEIGHT_PX, BOARD_REACH_PX } from '../../src/sim/constants.js';
import { jumpHeight } from '../../src/sim/player.js';

// stage01: 3 floors, shaft A at col 5 (x 450..540, centre 495) starting on floor 2; spawn floor 2 col 2
const CENTER = 5 * COL_PX + COL_PX / 2;
const repeat = (w, cmd, n) => { for (let i = 0; i < n; i++) step(w, cmd); return w; };
const until = (w, cmd, pred, max = 1000) => { for (let i = 0; i < max && !pred(w); i++) step(w, cmd); expect(pred(w)).toBe(true); return w; };
const el = (w) => w.elevators[0];
const boardedWorld = () => {
  const w = until(createWorld(stage01, 1), BTN.RIGHT, (x) => Math.abs(x.player.x - CENTER) < BOARD_REACH_PX);
  step(w, 0);
  expect(w.player.state).toBe('ride');
  return w;
};

describe('복도', () => {
  test('constants', () => { expect([WALK_SPEED, JUMP_TICKS, JUMP_HEIGHT_PX]).toEqual([360, 36, 110]); });

  test('◀▶로 걷고 벽(col 0, col 11 끝)을 넘지 않는다', () => {
    const w = createWorld(stage01, 1);
    el(w).y = 0;                                    // car away from floor 2 → the shaft column is walkable
    const x0 = w.player.x;
    step(w, BTN.RIGHT);
    expect(w.player.x).toBeCloseTo(x0 + WALK_SPEED / 60, 9);
    expect(w.player.state).toBe('walk');
    repeat(w, BTN.RIGHT, 600);
    expect(w.player.x).toBe(COLS * COL_PX - COL_PX / 2);
    repeat(w, BTN.LEFT, 600);
    expect(w.player.x).toBe(COL_PX / 2);
    expect(w.player.facing).toBe(-1);
    step(w, 0);
    expect(w.player.state).toBe('idle');
  });

  test('복도에서 ▼는 엎드리기(움직이지 않음), 점프 중에는 다른 점프 불가', () => {
    const w = createWorld(stage01, 1);
    const x0 = w.player.x;
    step(w, BTN.DOWN | BTN.RIGHT);
    expect(w.player.state).toBe('duck');
    expect(w.player.x).toBe(x0);
    step(w, 0);
    step(w, BTN.JUMP);
    expect(w.player.state).toBe('jump');
    repeat(w, BTN.JUMP, 10);                        // held
    step(w, 0); step(w, BTN.JUMP);                  // released and pressed again mid-air
    expect(w.player.jumpT).toBe(13);                // not restarted
    expect(jumpHeight(w.player)).toBeGreaterThan(0);
    repeat(w, 0, JUMP_TICKS);
    expect(w.player.state).toBe('idle');
    expect(jumpHeight(w.player)).toBe(0);
  });

  test('점프는 누를 때 한 번만(누르고 있어도 착지 후 다시 뛰지 않음)', () => {
    const w = createWorld(stage01, 1);
    repeat(w, BTN.JUMP, JUMP_TICKS + 5);
    expect(w.player.state).not.toBe('jump');
  });

  test('animPhase는 0~1 안에서 걷는 동안 증가한다', () => {
    const w = createWorld(stage01, 1);
    const a = w.player.animPhase; step(w, BTN.LEFT);
    expect(w.player.animPhase).toBeGreaterThan(a);
    repeat(w, BTN.LEFT, 300);
    expect(w.player.animPhase).toBeGreaterThanOrEqual(0);
    expect(w.player.animPhase).toBeLessThan(1);
  });
});

describe('타기 / 내리기', () => {
  test('통로 앞에서 문이 열린 엘리베이터에 ▲/▼ 없이 들어서면 탑승(state ride)', () => {
    const w = boardedWorld();
    expect(w.player.ridingShaft).toBe('A');
    expect(w.player.x).toBe(CENTER);
    expect(el(w).rider).toBe('player');
  });

  test('▶를 계속 누른 채 걸어가면 열린 엘리베이터 앞에서도 멈추지 않고 지나간다; 멈추면 탑승', () => {
    const w = createWorld(stage01, 1);
    repeat(w, BTN.RIGHT, 80);
    expect(w.player.state).toBe('walk');
    expect(w.player.x).toBeGreaterThan(CENTER + BOARD_REACH_PX);
    const w2 = boardedWorld();
    expect(w2.player.state).toBe('ride');
    step(w2, 0);
    step(w2, BTN.RIGHT);
    expect(w2.player.state).toBe('walk');
    expect(w2.player.x).toBeGreaterThan(CENTER);
  });

  test('문이 닫혀 서 있는 엘리베이터에는 타지 않고 걸어서 지나간다', () => {
    const w = createWorld(stage01, 1);
    Object.assign(el(w), { y: 2, vy: 0, doors: 'closed', parked: true });
    repeat(w, BTN.RIGHT, 200);
    expect(w.player.state).not.toBe('ride');
    expect(w.player.x).toBeGreaterThan(6 * COL_PX);
    expect(el(w).rider).toBe(null);
  });

  test('탑승 중 ▲▼는 엘리베이터 drive가 되고 플레이어는 엘리베이터와 같이 움직인다', () => {
    const w = boardedWorld();
    repeat(w, BTN.DOWN, DOOR_TICKS + 20);
    expect(el(w).y).toBeLessThan(2);
    expect(w.player.floor).toBe(el(w).y);
    expect(w.player.x).toBe(CENTER);
  });

  test('탑승 중 ▼는 엎드리기가 아니라 drive -1이다', () => {
    const w = boardedWorld();
    repeat(w, BTN.DOWN, DOOR_TICKS + 5);
    expect(w.player.state).toBe('ride');
    expect(el(w).vy).toBeLessThan(0);
  });

  test('탑승 중 정렬되어 문이 열렸을 때 ◀▶로 내린다; 움직이는 동안(층 사이)에는 못 내린다', () => {
    const w = boardedWorld();
    until(w, BTN.DOWN, (x) => el(x).y < 1.6 && el(x).y > 1.3);
    expect(alignedFloor(el(w))).toBe(null);
    for (let i = 0; i < 5; i++) { step(w, BTN.LEFT | BTN.DOWN); expect(w.player.state).toBe('ride'); }
    expect(w.player.state).toBe('ride');
    until(w, BTN.DOWN, (x) => el(x).y === 0);
    until(w, 0, (x) => el(x).doors === 'open');
    step(w, BTN.LEFT);
    expect(w.player.state).toBe('walk');
    expect(w.player.floor).toBe(0);
    expect(w.player.ridingShaft).toBe(null);
    expect(el(w).rider).toBe(null);
    expect(w.player.x).toBeLessThan(5 * COL_PX);
    repeat(w, BTN.LEFT, 20);
    expect(w.player.state).toBe('walk');           // walks away, does not re-board
  });
});

describe('타이밍 보너스', () => {
  const approaching = (doorT) => {
    const w = createWorld(stage01, 1);
    Object.assign(el(w), { y: 2, vy: 0, doors: 'closing', doorT });
    w.player.x = 5 * COL_PX + COL_PX / 2 - BOARD_REACH_PX - 2;   // in the doorway, one step before the pull point
    return w;
  };
  test('문이 닫히는 마지막 25% 구간에 탑승하면 world.events에 {type:"lateBoard"}', () => {
    const w = approaching(9);
    step(w, BTN.RIGHT); step(w, 0);
    expect(w.player.state).toBe('ride');
    expect(w.events).toContainEqual(expect.objectContaining({ type: 'lateBoard' }));
  });
  test('일찍 타면 lateBoard 없음', () => {
    const w = approaching(1);
    step(w, BTN.RIGHT); step(w, 0);
    expect(w.player.state).toBe('ride');
    expect(w.events.some((e) => e.type === 'lateBoard')).toBe(false);
  });
  test('대기중인 엘리베이터를 점프로 뛰어넘으면 탑승하지 않고 통과한다', () => {
    const w = createWorld(stage01, 1);
    Object.assign(el(w), { y: 2, vy: 0, doors: 'open', rider: null });
    w.player.x = 5 * COL_PX - 20;
    step(w, BTN.RIGHT | BTN.JUMP);
    repeat(w, BTN.RIGHT, JUMP_TICKS);
    expect(w.player.state).not.toBe('ride');
    expect(w.player.x).toBeGreaterThan(6 * COL_PX);

    // 반대쪽에서 걸어서 되돌아와 멈추면 정상 탑승한다
    until(w, BTN.LEFT, (world) => Math.abs(world.player.x - CENTER) < BOARD_REACH_PX);
    step(w, 0);
    expect(w.player.state).toBe('ride');
  });
  test('점프 착지 지점이 열린 엘리베이터 문 안쪽이면 착지 후 멈출 때 탑승한다', () => {
    const w = createWorld(stage01, 1);
    Object.assign(el(w), { y: 2, vy: 0, doors: 'open', rider: null });
    w.player.x = 5 * COL_PX - 130;
    step(w, BTN.RIGHT | BTN.JUMP);
    repeat(w, BTN.RIGHT, JUMP_TICKS - 2);
    expect(w.player.state).toBe('jump');
    until(w, BTN.RIGHT, (world) => world.player.state !== 'jump' && Math.abs(world.player.x - CENTER) < BOARD_REACH_PX);
    step(w, 0);
    expect(w.player.state).toBe('ride');
  });
  test('열린 엘리베이터 근처(탑승 직전·하차 직후)에서는 ▼로 바로 앉을 수 있다', () => {
    const w = boardedWorld();
    step(w, 0);                                    // release exitLock
    step(w, BTN.RIGHT);                            // step out onto floor 2 (x = c + HALF_ZONE + 1)
    expect(w.player.state).toBe('walk');
    step(w, BTN.DOWN);
    expect(w.player.state).toBe('duck');
  });
  test('다른 층 호출이 걸려 있던 엘리베이터에 타면 호출이 초기화되고 원하는 층에서 내릴 수 있다', () => {
    const w = createWorld(stage01, 1);
    Object.assign(el(w), { y: 1, vy: 0, doors: 'open', rider: null, call: { floor: 0, enemy: true } });
    w.player.floor = 1;
    w.player.x = CENTER - 10;
    step(w, 0);
    expect(w.player.state).toBe('ride');
    expect(el(w).call).toBe(null);
    // 위로 한 층(2층) 이동해 멈춰 문이 열리면 내린다
    repeat(w, BTN.UP, 6);
    repeat(w, 0, 60);
    expect(Math.round(el(w).y)).toBe(2);
    expect(el(w).doors).toBe('open');
  });
});
