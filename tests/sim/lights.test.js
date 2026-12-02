import { test, expect } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { LIGHT_FALL_TICKS, DARK_TICKS, ENEMY_FIRE_COOLDOWN, BULLET_H, BODY_H } from '../../src/sim/constants.js';
import { randomCmds, run } from './helpers.js';

// mini: light on floor 1 col 8 (x 765); shaft col 5 (450..540)
const LIGHT_X = 765;
const repeat = (w, cmd, n) => { for (let i = 0; i < n; i++) step(w, cmd); };
const world = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: 600, facing: 1 }); return w; };
const jumpShot = (w) => { step(w, BTN.JUMP); repeat(w, 0, 8); step(w, BTN.FIRE); };

test('상수와 시작 상태', () => {
  expect([LIGHT_FALL_TICKS, DARK_TICKS]).toEqual([20, 180]);
  expect(world().lights).toEqual([{ floor: 1, col: 8, state: 'hanging', fallT: 0 }]);
});

test('점프 중 쏜 총알이 전등을 맞히면 falling', () => {
  const w = world();
  jumpShot(w);
  expect(w.bullets[0].up).toBe(true);
  let ev = null;
  for (let i = 0; i < 20 && !ev; i++) { step(w, 0); ev = w.events.find((e) => e.type === 'lightShot'); }
  expect(ev).toEqual({ type: 'lightShot', floor: 1, col: 8 });
  expect(w.lights[0].state).toBe('falling');
  expect(w.bullets.length).toBe(0);
});

test('서서 쏜 총알은 전등 아래로 지나간다', () => {
  const w = world();
  step(w, BTN.FIRE); repeat(w, 0, 40);
  expect(w.lights[0].state).toBe('hanging');
});

test('떨어진 전등 아래 칸의 적은 dead', () => {
  const w = world();
  const e = createEnemy(w, { floor: 1, x: LIGHT_X + 20, facing: -1 }); e.stateT = -1000;
  const far = createEnemy(w, { floor: 1, x: LIGHT_X + 200, facing: -1 }); far.stateT = -1000;
  jumpShot(w);
  let ev = null;
  for (let i = 0; i < 60 && !ev; i++) { step(w, 0); ev = w.events.find((x) => x.type === 'enemyDown' && x.id === e.id); }
  expect(ev).toMatchObject({ cause: 'light' });
  expect(far.state).not.toBe('dead');
  expect(w.lights[0].state).toBe('broken');
});

test('전등이 떨어지면 그 층 darkTicks = DARK_TICKS, 시간이 지나면 0으로', () => {
  const w = world();
  jumpShot(w);
  let landed = false;
  for (let i = 0; i < 60 && !landed; i++) { step(w, 0); landed = w.events.some((e) => e.type === 'lightDown'); }
  expect(landed).toBe(true);
  expect(w.floors[1].darkTicks).toBe(DARK_TICKS);
  expect(w.floors[0].darkTicks).toBe(0);
  repeat(w, 0, DARK_TICKS);
  expect(w.floors[1].darkTicks).toBe(0);
});

test('어두운 동안 적 발사 쿨다운 2배', () => {
  const w = world();
  w.player.state = 'door'; w.player.doorT = -1e9;        // out of sight, keeps the test simple
  w.floors[1].darkTicks = 100;
  const e = createEnemy(w, { floor: 1, x: 300, facing: 1 });
  Object.assign(e, { state: 'aim', stateT: 19, cooldown: 0 });
  step(w, 0);
  expect(e.state).toBe('shoot');
  expect(e.cooldown).toBe(ENEMY_FIRE_COOLDOWN * 2);
});

test('부서진 전등은 다시 맞지 않는다', () => {
  const w = world();
  jumpShot(w); repeat(w, 0, 60);
  repeat(w, 0, 20); jumpShot(w);
  let again = false;
  for (let i = 0; i < 30; i++) { step(w, 0); again ||= w.events.some((e) => e.type === 'lightShot'); }
  expect(again).toBe(false);
});

test('결정론 유지', () => {
  const cmds = randomCmds(900, 21);
  expect(run(mini, 4, cmds)).toBe(run(mini, 4, cmds));
});

test('점프 중 쏜 총알은 전등 높이(BULLET_H.up)로 날아가 서 있는 적의 머리 위를 지나간다', () => {
  expect(BULLET_H.up).toBeGreaterThan(BODY_H.stand);       // over a standing body
  const w = world();
  w.lights[0].state = 'broken';                             // no light in the way
  const e = createEnemy(w, { floor: 1, x: 700, facing: -1 }); Object.assign(e, { state: 'walk', stateT: 0, cooldown: 999 });
  jumpShot(w);
  expect(w.bullets[0].up).toBe(true);
  repeat(w, 0, 30);
  expect(e.state).not.toBe('dead');
});

test('서서 쏜 총알은 지금처럼 적을 맞힌다', () => {
  const w = world();
  const e = createEnemy(w, { floor: 1, x: 700, facing: -1 }); Object.assign(e, { state: 'walk', stateT: 0, cooldown: 999 });
  step(w, BTN.FIRE); repeat(w, 0, 20);
  expect(e.state).toBe('dead');
});

test('깨진 전등 조각 위를 걸어서 지나가면 경보가 울리고, 점프로 넘으면 울리지 않는다', () => {
  const w = world();
  w.lights[0].state = 'broken';
  Object.assign(w.player, { floor: 1, x: 700, state: 'idle' });
  repeat(w, BTN.RIGHT, 20);
  expect(w.alarmT).toBeGreaterThan(0);

  const w2 = world();
  w2.lights[0].state = 'broken';
  Object.assign(w2.player, { floor: 1, x: 680, state: 'idle' });
  step(w2, BTN.JUMP | BTN.RIGHT);
  repeat(w2, BTN.RIGHT, 36);
  expect(w2.alarmT).toBe(0);
});
