import { test, expect, describe } from 'vitest';
import { createWorld, step } from '../../src/sim/world.js';
import { loadStage } from '../../src/game/stages.js';
import { killEnemy } from '../../src/sim/combat.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { COL_PX, DOOR_SPAWN_COOLDOWN, SPAWN_MIN_PX } from '../../src/sim/constants.js';

const centre = (col) => col * COL_PX + COL_PX / 2;

// player parked (untouchable) on a floor; enemies are cleared every `clearEvery` ticks so spawning never stalls
function spawnLog(stage, seed, floor, ticks = 20000, clearEvery = 240) {
  const w = createWorld(loadStage(stage), seed);
  Object.assign(w.player, { floor, state: 'door', doorT: -1e9 });
  const log = [];
  for (let i = 0; i < ticks; i++) {
    step(w, 0);
    for (const ev of w.events) if (ev.type === 'enemySpawn') log.push({ tick: w.tick, door: ev.door, floor: ev.floor, x: ev.x });
    if (w.tick % clearEvery === 0) for (const e of w.enemies) killEnemy(w, e, 'test');
  }
  return { w, log };
}

describe('적 생성이 한 문에 몰리지 않는다', () => {
  test('같은 파란 문은 연달아 쓰이지 않고, 한 번 쓰면 DOOR_SPAWN_COOLDOWN 동안 쉰다', () => {
    for (const seed of [1, 2, 3]) {
      const { log } = spawnLog('stage01', seed, 12);
      expect(log.length).toBeGreaterThan(20);
      const lastUse = new Map();
      log.forEach((s, i) => {
        if (i > 0) expect(s.door, `seed ${seed} spawn ${i}`).not.toBe(log[i - 1].door);
        if (lastUse.has(s.door)) expect(s.tick - lastUse.get(s.door)).toBeGreaterThanOrEqual(DOOR_SPAWN_COOLDOWN);
        lastUse.set(s.door, s.tick);
      });
    }
  });

  test('플레이어가 한 층에 머물러도 생성이 여러 층으로 나뉜다(한 문이 절반을 넘지 않음)', () => {
    for (const floor of [12, 9, 3]) {
      const { log } = spawnLog('stage01', 4, floor);
      const byDoor = {};
      for (const s of log) byDoor[s.door] = (byDoor[s.door] || 0) + 1;
      expect(Object.keys(byDoor).length, `floor ${floor}`).toBeGreaterThanOrEqual(3);
      expect(Math.max(...Object.values(byDoor)) / log.length, `floor ${floor} ${JSON.stringify(byDoor)}`).toBeLessThanOrEqual(0.5);
    }
  });

  test('살아 있는 적(엘리베이터 밖)이 이미 있는 층의 문에서는 나오지 않는다', () => {
    const w = createWorld(loadStage('stage01'), 5);
    Object.assign(w.player, { floor: 12, state: 'door', doorT: -1e9 });
    w.difficulty.maxEnemies = 10;
    for (let i = 0; i < 6000; i++) {
      const occupied = new Set(w.enemies.filter((e) => e.state !== 'dead' && e.state !== 'ride').map((e) => e.floor));
      step(w, 0);
      for (const ev of w.events) if (ev.type === 'enemySpawn') expect(occupied.has(ev.floor), `tick ${w.tick} floor ${ev.floor}`).toBe(false);
    }
  });

  test(`플레이어 바로 옆(${'SPAWN_MIN_PX'} 안)의 파란 문에서는 나오지 않는다`, () => {
    const def = loadStage('stage01');
    const blue = def.doors.find((d) => d.kind === 'blue' && d.floor === 12);
    const w = createWorld(def, 6);
    Object.assign(w.player, { floor: 12, x: centre(blue.col) - 60, state: 'door', doorT: -1e9 });
    for (let i = 0; i < 8000; i++) {
      step(w, 0);
      for (const ev of w.events) if (ev.type === 'enemySpawn' && ev.floor === 12) expect(Math.abs(ev.x - w.player.x)).toBeGreaterThanOrEqual(SPAWN_MIN_PX);
      if (w.tick % 240 === 0) for (const e of w.enemies) killEnemy(w, e, 'test');
    }
  });

  test('쓸 수 있는 문이 하나도 없으면 그 차례는 건너뛴다(오류 없음)', () => {
    const def = loadStage('stage01');
    const w = createWorld(def, 7);
    w.difficulty.maxEnemies = 10;
    Object.assign(w.player, { floor: 7, state: 'door', doorT: -1e9 });
    for (const d of w.doors.filter((d) => d.kind === 'blue')) createEnemy(w, { floor: d.floor, x: 1000 });
    for (const e of w.enemies) e.state = 'walk';
    const before = w.enemies.length;
    for (let i = 0; i < 1000; i++) { step(w, 0); for (const e of w.enemies) { e.cooldown = 999; e.x = 1000; } }
    expect(w.enemies.length).toBe(before);
  });
});
