import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { COL_PX, DOOR_ENTER_TICKS, DOOR_REACH_PX } from '../../src/sim/constants.js';
import { randomCmds, run } from './helpers.js';

// mini: red door floor 1 col 1 (x 135), blue door floor 1 col 10, exit floor 0 col 10 (x 945)
const RED_X = 1 * COL_PX + COL_PX / 2, BLUE_X = 10 * COL_PX + COL_PX / 2, EXIT_X = 10 * COL_PX + COL_PX / 2;
const repeat = (w, cmd, n) => { for (let i = 0; i < n; i++) step(w, cmd); };
const at = (floor, x) => { const w = createWorld(mini, 1); Object.assign(w.player, { floor, x }); return w; };

describe('빨간 문과 문서', () => {
  test('상수와 시작 상태: 문서 total = 빨간 문 수, 문은 모두 안 쓴 상태', () => {
    expect(DOOR_ENTER_TICKS).toBe(30);
    const w = createWorld(mini, 1);
    expect(w.docs).toEqual({ total: 1, collected: 0 });
    expect(w.doors.map((d) => d.used)).toEqual([false, false]);
  });

  test('빨간 문 앞에서 ▲를 누르면 문에 들어가 문서를 얻는다(약 30틱 뒤 나옴)', () => {
    const w = at(1, RED_X + 10);
    step(w, BTN.UP);
    expect(w.player.state).toBe('door');
    expect(w.docs.collected).toBe(1);
    expect(w.doors[0].used).toBe(true);
    expect(w.events).toContainEqual({ type: 'docCollected', floor: 1, col: 1 });
    repeat(w, 0, DOOR_ENTER_TICKS - 2);
    expect(w.player.state).toBe('door');
    repeat(w, 0, 2);
    expect(w.player.state).toBe('idle');
    expect(w.player.x).toBe(RED_X + 10);
  });

  test('문 안에 있는 동안 입력은 무시된다', () => {
    const w = at(1, RED_X);
    step(w, BTN.UP);
    repeat(w, BTN.RIGHT | BTN.JUMP, 10);
    expect(w.player.state).toBe('door');
    expect(w.player.x).toBe(RED_X);
  });

  test('같은 문은 두 번 셀 수 없다', () => {
    const w = at(1, RED_X);
    step(w, BTN.UP); repeat(w, 0, DOOR_ENTER_TICKS + 2);
    step(w, BTN.UP);
    expect(w.player.state).not.toBe('door');
    expect(w.docs.collected).toBe(1);
    expect(w.events.some((e) => e.type === 'docCollected')).toBe(false);
  });

  test('문에서 떨어져 있으면(DOOR_REACH_PX 밖) 들어가지 않는다', () => {
    const w = at(1, RED_X + DOOR_REACH_PX + 5);
    step(w, BTN.UP);
    expect(w.player.state).not.toBe('door');
    expect(w.docs.collected).toBe(0);
  });

  test('파란 문(적의 문)은 3라운드부터 들어가서 봉쇄한다 — 문서는 아니다', () => {
    const w = at(1, BLUE_X);
    step(w, BTN.UP);
    expect(w.player.state).toBe('door');
    expect(w.docs.collected).toBe(0);
    expect(w.doors.find((d) => d.kind === 'blue').sealed).toBe(true);
  });

  test('▲를 누르고 있어도 한 번만(나온 뒤 다시 들어가지 않음)', () => {
    const w = at(1, RED_X);
    repeat(w, BTN.UP, DOOR_ENTER_TICKS + 10);
    expect(w.player.state).not.toBe('door');
  });
});

describe('탈출', () => {
  test('문서를 다 모으지 않으면 탈출 지점에 가도 won이 아니다', () => {
    const w = at(0, EXIT_X - 100);
    repeat(w, BTN.RIGHT, 40);
    expect(w.status).toBe('playing');
    expect(w.events.some((e) => e.type === 'escape')).toBe(false);
  });

  test('다 모으고 0층 탈출 칸에서 ▲를 누르면 status=won', () => {
    const w = at(1, RED_X);
    step(w, BTN.UP); repeat(w, 0, DOOR_ENTER_TICKS + 1);
    Object.assign(w.player, { floor: 0, x: EXIT_X - 100 });
    for (let i = 0; i < 20; i++) step(w, BTN.RIGHT);
    expect(w.status).toBe('playing');                 // walking onto exit alone does not escape
    step(w, BTN.UP);
    const escaped = w.events.some((e) => e.type === 'escape');
    expect(w.status).toBe('won');
    expect(escaped).toBe(true);
    const t = w.tick; step(w, BTN.RIGHT);
    expect(w.tick).toBe(t);                       // the world stops after winning
  });

  test('탈출 칸이라도 0층이 아니면(엘리베이터 안 포함) 이기지 않는다', () => {
    const w = at(1, RED_X);
    step(w, BTN.UP); repeat(w, 0, DOOR_ENTER_TICKS + 1);
    Object.assign(w.player, { floor: 1, x: EXIT_X });
    repeat(w, 0, 5);
    expect(w.status).toBe('playing');
  });
});

test('결정론 유지', () => {
  const cmds = randomCmds(900, 11);
  expect(run(mini, 2, cmds)).toBe(run(mini, 2, cmds));
});
