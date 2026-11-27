import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import presets from '../../stages/difficulty.json';
import stage01 from '../../stages/stage01.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { DEFAULT_DIFFICULTY, resolveDifficulty } from '../../src/sim/difficulty.js';
import { loadStage } from '../../src/game/stages.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { ENEMY_FIRE_COOLDOWN, ENEMY_SPAWN_TICKS, MAX_ENEMIES, ENEMY_AIM_TICKS, ENEMY_HIGH_SHOT, ENEMY_SIGHT_PX, ENEMY_SPEED } from '../../src/sim/constants.js';

describe('스테이지별 난이도 설정 (stages/difficulty.json)', () => {
  test('standard 프리셋 = 지금까지의 난이도 값(나중 스테이지용)', () => {
    const { variants, ...standard } = presets.standard;
    expect(variants).toEqual({ fast: 0.2, shield: 0.1 });       // standard stages (5-6) add some variants
    expect(standard).toEqual({ maxEnemies: MAX_ENEMIES, spawnTicks: ENEMY_SPAWN_TICKS, aimTicks: ENEMY_AIM_TICKS, highShot: ENEMY_HIGH_SHOT, fireCooldown: ENEMY_FIRE_COOLDOWN, sightPx: ENEMY_SIGHT_PX, speed: ENEMY_SPEED });
    expect(DEFAULT_DIFFICULTY).toEqual(standard);
  });

  test('easy 프리셋은 standard보다 쉽다(적 수 적고 조준이 길다), 적은 엘리베이터를 그대로 탄다', () => {
    expect(presets.easy.maxEnemies).toBeLessThan(presets.standard.maxEnemies);
    expect(presets.easy.aimTicks).toBeGreaterThan(presets.standard.aimTicks);
    expect(presets.easy.ridesElevators ?? true).toBe(true);
  });

  test('stage01은 easy를 쓴다(무료 구간 첫 판)', () => { expect(stage01.difficulty).toBe('easy'); });

  test('resolveDifficulty: 이름 → 프리셋, 객체 → 기본값 위에 덮어쓰기, 없으면 standard, 모르는 이름은 오류', () => {
    expect(resolveDifficulty(undefined, presets)).toEqual(presets.standard);
    const { variants, ...standard } = presets.standard;
    expect(resolveDifficulty('easy', presets)).toEqual({ ...standard, ...presets.easy });          // variants not inherited
    expect(resolveDifficulty({ maxEnemies: 1 }, presets)).toEqual({ ...standard, maxEnemies: 1 });
    expect(() => resolveDifficulty('nightmare', presets)).toThrow();
  });

  test('loadStage는 난이도를 풀어서 월드에 넘긴다', () => {
    const w = createWorld(loadStage('stage01'), 1);
    const { variants, ...standard } = presets.standard;
    expect(w.difficulty).toEqual({ ...standard, ...presets.easy });
  });

  test('createWorld는 이름이 안 풀린 난이도 문자열을 거부한다', () => {
    expect(() => createWorld({ ...mini, difficulty: 'easy' }, 1)).toThrow();
  });
});

describe('적은 월드의 난이도 값을 따른다', () => {
  const world = (d) => createWorld({ ...mini, difficulty: { ...presets.standard, ...d } }, 2);

  test('동시에 나오는 적 수 maxEnemies', () => {
    const w = world({ maxEnemies: 1, spawnTicks: [10, 10] });
    w.player.state = 'door'; w.player.doorT = -1e9;
    let max = 0;
    for (let i = 0; i < 3000; i++) { step(w, 0); max = Math.max(max, w.enemies.filter((e) => e.state !== 'dead').length); }
    expect(max).toBe(1);
  });

  test('조준 시간 aimTicks', () => {
    const w = world({ aimTicks: 45 });
    w.spawnT = 1e9;
    Object.assign(w.player, { floor: 1, x: 150 });
    const e = createEnemy(w, { floor: 1, x: 420, facing: -1 });
    Object.assign(e, { state: 'walk', cooldown: 0 });
    let aimAt = -1, shotAt = -1;
    for (let i = 0; i < 120 && shotAt < 0; i++) { step(w, BTNDOWN()); if (aimAt < 0 && e.state === 'aim') aimAt = w.tick; if (w.events.some((x) => x.type === 'shot' && x.owner === 'enemy')) shotAt = w.tick; }
    expect(shotAt - aimAt).toBe(45);
  });

  test('발사 쿨다운 fireCooldown', () => {
    const w = world({ fireCooldown: 100 });
    w.spawnT = 1e9; w.player.state = 'door'; w.player.doorT = -1e9;
    const e = createEnemy(w, { floor: 1, x: 300 });
    Object.assign(e, { state: 'aim', stateT: 1e6, cooldown: 0 });
    step(w, 0);
    expect(e.cooldown).toBe(100);
  });

  test('난이도는 월드 해시에 들어간다(다른 난이도 = 다른 리플레이)', () => {
    expect(worldHash(world({ aimTicks: 30 }))).not.toBe(worldHash(world({ aimTicks: 31 })));
  });
});

function BTNDOWN() { return 8; }   // duck so high shots miss; the test only needs the timing
