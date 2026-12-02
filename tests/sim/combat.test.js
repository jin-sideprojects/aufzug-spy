import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import stage01raw from '../../stages/stage01.json';
import { loadStage } from '../../src/game/stages.js';
const stage01 = loadStage('stage01');
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { BULLET_SPEED, PLAYER_FIRE_COOLDOWN, ENEMY_FIRE_COOLDOWN, MAX_ENEMIES, ENEMY_SPAWN_TICKS, DEATH_TICKS, COL_PX } from '../../src/sim/constants.js';

// mini: floors 0-2, shaft A col 5 (x 450..540, centre 495) starting on floor 2
const SHAFT_X = 495;
const repeat = (w, cmd, n) => { for (let i = 0; i < n; i++) step(w, cmd); };
const world = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; return w; };   // no random spawns in unit tests
const put = (w, floor, x, extra = {}) => Object.assign(w.player, { floor, x, state: 'idle', ...extra });

test('상수', () => {
  expect([BULLET_SPEED, PLAYER_FIRE_COOLDOWN, ENEMY_FIRE_COOLDOWN, MAX_ENEMIES]).toEqual([900, 18, 60, 4]);
  expect(ENEMY_SPAWN_TICKS).toEqual([120, 240]);   // round 2: more frequent (was [180, 360])
});

describe('총', () => {
  test('플레이어 총알이 같은 층 적에 맞으면 적 dead, 이벤트 enemyDown', () => {
    const w = world(); put(w, 1, 150, { facing: 1 });
    const e = createEnemy(w, { floor: 1, x: 400, facing: -1 });
    let down = null;
    step(w, BTN.FIRE);
    expect(w.bullets.length).toBe(1);
    expect(w.bullets[0]).toMatchObject({ floor: 1, owner: 'player', high: true });
    expect(w.flashes.length).toBe(1);
    for (let i = 0; i < 40 && !down; i++) { step(w, 0); down = w.events.find((ev) => ev.type === 'enemyDown'); }
    expect(e.state).toBe('dead');
    expect(down).toMatchObject({ id: e.id, cause: 'shot' });
    expect(w.bullets.length).toBe(0);
  });

  test('FIRE를 누르고 있으면 PLAYER_FIRE_COOLDOWN마다 한 발', () => {
    const w = world(); put(w, 1, 150);
    let shots = 0;
    for (let i = 0; i < PLAYER_FIRE_COOLDOWN * 3; i++) { step(w, BTN.FIRE); shots += w.events.filter((e) => e.type === 'shot' && e.owner === 'player').length; }
    expect(shots).toBe(3);
  });

  test('엎드린 플레이어는 high 총알에 맞지 않는다', () => {
    const w = world(); put(w, 1, 150);
    w.bullets.push({ floor: 1, x: 400, vx: -BULLET_SPEED, owner: 'enemy', high: true });
    repeat(w, BTN.DOWN, 30);
    expect(w.player.state).toBe('duck');
  });

  test('서 있으면 high 총알에 맞는다; 엎드려도 low 총알에는 맞는다', () => {
    const a = world(); put(a, 1, 150);
    a.bullets.push({ floor: 1, x: 400, vx: -BULLET_SPEED, owner: 'enemy', high: true });
    repeat(a, 0, 30);
    expect(a.player.state).toBe('dead');
    const b = world(); put(b, 1, 150);
    b.bullets.push({ floor: 1, x: 400, vx: -BULLET_SPEED, owner: 'enemy', high: false });
    repeat(b, BTN.DOWN, 30);
    expect(b.player.state).toBe('dead');
  });

  test('점프하면 low 총알을 넘는다', () => {
    const w = world(); put(w, 1, 150);
    w.bullets.push({ floor: 1, x: 420, vx: -BULLET_SPEED, owner: 'enemy', high: false });
    step(w, BTN.JUMP); repeat(w, 0, 30);
    expect(w.player.state).not.toBe('dead');
  });

  test('통로에 서 있는 엘리베이터는 총알이 통과하고, 움직이는 차체는 막는다', () => {
    const w = world(); put(w, 1, 150);
    Object.assign(w.elevators[0], { y: 1, vy: 0, doors: 'closed', parked: true });
    w.bullets.push({ floor: 1, x: 900, vx: -BULLET_SPEED, owner: 'enemy', high: true });
    repeat(w, 0, 60);
    expect(w.player.state).toBe('dead');

    const w2 = world(); put(w2, 1, 150);
    Object.assign(w2.elevators[0], { y: 1, vy: 1, doors: 'closed' });
    w2.bullets.push({ floor: 1, x: 900, vx: -BULLET_SPEED, owner: 'enemy', high: true });
    repeat(w2, 0, 60);
    expect(w2.player.state).not.toBe('dead');
    expect(w2.bullets.length).toBe(0);
  });

  test('적은 같은 층의 플레이어를 보면 조준한 뒤 쏜다(쿨다운 ENEMY_FIRE_COOLDOWN)', () => {
    const w = world(); put(w, 1, 150, { facing: -1 });
    const e = createEnemy(w, { floor: 1, x: 420, facing: -1 });
    e.state = 'walk';
    const shots = [];
    for (let i = 0; i < 200; i++) { step(w, 0); w.bullets = w.bullets.filter((b) => b.owner !== 'enemy'); for (const ev of w.events) if (ev.type === 'shot' && ev.owner === 'enemy') shots.push(w.tick); }
    expect(w.player.state).not.toBe('dead');
    expect(shots.length).toBeGreaterThanOrEqual(2);
    expect(shots[1] - shots[0]).toBeGreaterThanOrEqual(ENEMY_FIRE_COOLDOWN);
  });
});

describe('점프킥', () => {
  test('점프킥(점프 중 적과 겹침)은 적을 쓰러뜨린다', () => {
    const w = world(); put(w, 1, 380, { facing: 1 });
    const e = createEnemy(w, { floor: 1, x: 420, facing: -1 });
    e.state = 'walk'; e.cooldown = 999;
    step(w, BTN.JUMP | BTN.RIGHT);
    let down = w.events.find((ev) => ev.type === 'enemyDown');   // the parabola reaches kick height on the first jump tick
    for (let i = 0; i < 20 && !down; i++) { step(w, BTN.RIGHT); down = w.events.find((ev) => ev.type === 'enemyDown'); }
    expect(down).toMatchObject({ id: e.id, cause: 'kick' });
    expect(w.player.state).not.toBe('dead');
  });
});

describe('깔림', () => {
  const called = (w) => { Object.assign(w.elevators[0], { y: 2, vy: 0, doors: 'closed', parked: false, call: { floor: 0 } }); };

  test('내려오는 엘리베이터가 통로 안의 플레이어를 지나가도 깔려 죽지 않는다', () => {
    const w = world(); put(w, 1, SHAFT_X);
    w.lives = 1;
    called(w);
    let ev = null;
    for (let i = 0; i < 120 && !ev; i++) { step(w, 0); ev = w.events.find((x) => x.type === 'playerDown'); }
    expect(ev).toBeUndefined();
    expect(w.player.state).not.toBe('dead');
    expect(w.status).toBe('playing');
  });

  test('통로 밖(복도)에 서 있어도 깔리지 않는다', () => {
    const w = world(); put(w, 1, SHAFT_X - COL_PX);
    called(w);
    repeat(w, 0, 200);
    expect(w.player.state).not.toBe('dead');
  });

  test('엘리베이터가 통로 안의 적을 지나가도 적은 죽지 않고 자유롭게 오간다', () => {
    const w = world(); put(w, 2, 100);
    const e = createEnemy(w, { floor: 1, x: SHAFT_X, facing: 1 });
    e.state = 'walk'; e.cooldown = 999;
    called(w);
    let ev = null;
    for (let i = 0; i < 120 && !ev; i++) { step(w, 0); ev = w.events.find((x) => x.type === 'enemyDown'); }
    expect(ev).toBeUndefined();
    expect(e.state).not.toBe('dead');
  });

  test('플레이어와 적이 통로 안에 있어도 깔리지 않고 상태는 결정론적이다', () => {
    const make = () => {
      const w = world(); put(w, 1, SHAFT_X - 10);
      const e = createEnemy(w, { floor: 1, x: SHAFT_X + 10, facing: -1 });
      e.state = 'walk'; e.cooldown = 999;
      called(w);
      let tickP = -1, tickE = -1;
      for (let i = 0; i < 120; i++) { step(w, 0); for (const ev of w.events) { if (ev.type === 'playerDown') tickP = w.tick; if (ev.type === 'enemyDown') tickE = w.tick; } }
      return { w, tickP, tickE };
    };
    const a = make(), b = make();
    expect(a.tickP).toBe(-1);
    expect(a.tickE).toBe(-1);
    expect(worldHash(a.w)).toBe(worldHash(b.w));
  });
});

describe('적 생성', () => {
  test('적은 파란 문에서 나오고, 수는 스테이지 난이도의 maxEnemies를 넘지 않는다', () => {
    const w = createWorld(stage01, 3);
    w.player.state = 'door'; w.player.doorT = -1e9;          // keep the player out of reach so the run lasts
    const blueXs = stage01raw.doors.filter((d) => d.kind === 'blue').map((d) => `${d.floor}:${d.col * COL_PX + COL_PX / 2}`);
    let maxAlive = 0, spawned = 0;
    for (let i = 0; i < 8000; i++) {
      step(w, 0);
      for (const ev of w.events) if (ev.type === 'enemySpawn') { spawned++; expect(blueXs).toContain(`${ev.floor}:${ev.x}`); }
      maxAlive = Math.max(maxAlive, w.enemies.filter((e) => e.state !== 'dead').length);
    }
    expect(spawned).toBeGreaterThanOrEqual(w.difficulty.maxEnemies);
    expect(maxAlive).toBeLessThanOrEqual(w.difficulty.maxEnemies);
    expect(maxAlive).toBeGreaterThan(0);
  });

  test('생성 간격은 world.rng로 정해져 시드마다 다르고 같은 시드면 같다', () => {
    const firstSpawn = (seed) => { const w = createWorld(stage01, seed); w.player.state = 'door'; w.player.doorT = -1e9; for (let i = 0; i < 2000; i++) { step(w, 0); if (w.events.some((e) => e.type === 'enemySpawn')) return w.tick; } return -1; };
    expect(firstSpawn(1)).toBe(firstSpawn(1));
    const ticks = new Set([1, 2, 3, 4, 5].map(firstSpawn));
    expect(ticks.size).toBeGreaterThan(1);
    const [lo, hi] = stage01.difficulty.spawnTicks;
    for (const t of ticks) { expect(t).toBeGreaterThanOrEqual(lo); expect(t).toBeLessThanOrEqual(hi + 1); }
  });
});
