import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import presets from '../../stages/difficulty.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { LEVELS, applyLevel, resolveDifficulty } from '../../src/sim/difficulty.js';
import { loadStage, campaign } from '../../src/game/stages.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { BTN } from '../../src/sim/input.js';
import { randomCmds } from './helpers.js';

const base = resolveDifficulty('standard', presets);

describe('게임 난이도 쉬움 / 중간 / 어려움 (설정 메뉴)', () => {
  test('세 단계, 쉬움 = 지금 난이도 그대로(값도 리플레이도 바뀌지 않음)', () => {
    expect(LEVELS).toEqual(['easy', 'normal', 'hard']);
    expect(applyLevel(base, 'easy')).toEqual(base);
    for (const name of campaign()) {
      const a = createWorld(loadStage(name), 5), b = createWorld(loadStage(name, 'easy'), 5);
      const cmds = randomCmds(400, 9);
      for (const c of cmds) { step(a, c); step(b, c); }
      expect(worldHash(a), name).toBe(worldHash(b));
    }
  });

  test('중간·어려움: 더 자주·더 많이 나오고, 빠르고, 멀리 보고, 빨리 쏘고, 더 다가오고, 더 똑똑하다', () => {
    const e = applyLevel(base, 'easy'), n = applyLevel(base, 'normal'), h = applyLevel(base, 'hard');
    for (const [lo, hi] of [[e, n], [n, h]]) {
      expect(hi.spawnTicks[0]).toBeLessThan(lo.spawnTicks[0]);
      expect(hi.spawnTicks[1]).toBeLessThan(lo.spawnTicks[1]);
      expect(hi.maxEnemies).toBeGreaterThan(lo.maxEnemies);
      expect(hi.speed).toBeGreaterThan(lo.speed);
      expect(hi.sightPx).toBeGreaterThan(lo.sightPx);
      expect(hi.aimTicks).toBeLessThan(lo.aimTicks);
      expect(hi.fireCooldown).toBeLessThan(lo.fireCooldown);
      expect(hi.keepPx ?? 160).toBeLessThan(lo.keepPx ?? 160);
      expect(hi.smart ?? 0).toBeGreaterThan(lo.smart ?? 0);
    }
    for (const d of [n, h]) for (const k of ['aimTicks', 'fireCooldown', 'maxEnemies']) expect(Number.isInteger(d[k])).toBe(true);
    expect(h.aimTicks).toBeGreaterThanOrEqual(10);                       // the telegraph never disappears
    expect(n.level).toBe('normal'); expect(h.level).toBe('hard');
  });

  test('쉬움(easy)에서는 1·2스테이지에 감시카메라·폭탄이 없고 3스테이지부터 나온다', () => {
    for (const n of ['stage01', 'stage02']) {
      const e = loadStage(n, 'easy'), nm = loadStage(n, 'normal');
      expect(e.cameras).toEqual([]); expect(e.bombs).toEqual([]);
      expect(nm.cameras.length).toBeGreaterThan(0); expect(nm.bombs.length).toBeGreaterThan(0);
    }
    const s3 = loadStage('stage03', 'easy');
    expect(s3.cameras.length).toBeGreaterThan(0);
    expect(s3.bombs.length).toBeGreaterThan(0);
  });

  test('모르는 난이도는 오류, 난이도는 월드 해시에 들어간다', () => {
    expect(() => applyLevel(base, 'nightmare')).toThrow();
    expect(worldHash(createWorld(loadStage('stage01', 'easy'), 1))).not.toBe(worldHash(createWorld(loadStage('stage01', 'hard'), 1)));
  });
});

describe('적의 지능', () => {
  const W = (d) => { const w = createWorld({ ...mini, difficulty: { ...base, ...d } }, 4); w.spawnT = 1e9; return w; };

  test('어려울수록 플레이어에게 더 가까이 다가온다(keepPx)', () => {
    const dist = (level) => {
      const w = W(applyLevel(base, level));
      Object.assign(w.player, { floor: 1, x: 150, state: 'door', doorT: -1e9 });
      const e = createEnemy(w, { floor: 1, x: 1000, facing: -1 }); Object.assign(e, { state: 'walk', cooldown: 1e9 });
      w.player.state = 'idle';
      for (let i = 0; i < 400; i++) step(w, BTN.DOWN);
      return e.x - w.player.x;
    };
    expect(dist('hard')).toBeLessThan(dist('normal'));
    expect(dist('normal')).toBeLessThan(dist('easy'));
  });

  test('똑똑한 적(smart 1)은 엎드린 플레이어에게 낮게, 점프 중인 플레이어에게 높게 쏜다', () => {
    const aimAt = (cmdFn) => {
      const w = W({ smart: 1, highShot: 0.5 });
      Object.assign(w.player, { floor: 1, x: 150, facing: 1 });
      const e = createEnemy(w, { floor: 1, x: 500, facing: -1 }); Object.assign(e, { state: 'walk', cooldown: 1 });
      for (let i = 0; i < 40 && e.state !== 'aim'; i++) step(w, cmdFn(i));
      return e.aimHigh;
    };
    expect(aimAt(() => BTN.DOWN)).toBe(false);
    expect(aimAt((i) => (i === 0 ? BTN.JUMP : 0))).toBe(true);
  });

  test('쉬움(smart 없음)에서는 예전처럼 highShot 확률만 쓴다', () => {
    expect(applyLevel(base, 'easy').smart).toBeUndefined();
  });
});
