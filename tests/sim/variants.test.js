import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import presets from '../../stages/difficulty.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { createEnemy, shieldUp } from '../../src/sim/enemy.js';
import { fireBullet } from '../../src/sim/combat.js';
import { BTN } from '../../src/sim/input.js';
import { FAST_SPEED, FAST_AIM, SHIELD_SPEED, TICK_HZ } from '../../src/sim/constants.js';

const { variants: _v, ...standard } = presets.standard;
const world = (d = {}, seed = 1) => createWorld({ ...mini, difficulty: { ...standard, ...d } }, seed);
const hideAway = (w) => { w.player.state = 'door'; w.player.doorT = -1e9; };
function spawnedVariants(d, seed, n = 40) {
  const w = world({ maxEnemies: 1, spawnTicks: [5, 5], ...d }, seed);
  hideAway(w);
  const out = [];
  for (let i = 0; i < 40000 && out.length < n; i++) {
    step(w, 0);
    for (const ev of w.events) if (ev.type === 'enemySpawn') { out.push(w.enemies.find((e) => e.id === ev.id).variant); w.enemies = []; }
  }
  return out;
}

describe('적 변종(빠른 요원·방패 요원)', () => {
  test('난이도에 variants가 없으면 모두 basic', () => {
    expect(new Set(spawnedVariants({}, 1))).toEqual(new Set(['basic']));
  });

  test('variants 비율대로 섞여 나오고(world.rng), 같은 시드면 같은 순서', () => {
    const d = { variants: { fast: 0.3, shield: 0.3 } };
    const a = spawnedVariants(d, 3, 60), b = spawnedVariants(d, 3, 60);
    expect(a).toEqual(b);
    expect(a.filter((v) => v === 'fast').length).toBeGreaterThan(6);
    expect(a.filter((v) => v === 'shield').length).toBeGreaterThan(6);
    expect(a.filter((v) => v === 'basic').length).toBeGreaterThan(6);
    expect(new Set(spawnedVariants({ variants: { fast: 1 } }, 2, 10))).toEqual(new Set(['fast']));
  });

  test('변종은 월드 해시에 들어간다', () => {
    const w1 = world(), w2 = world();
    createEnemy(w1, { floor: 1, x: 400 }); createEnemy(w2, { floor: 1, x: 400, variant: 'fast' });
    expect(worldHash(w1)).not.toBe(worldHash(w2));
  });

  test(`빠른 요원: 걷기 ×${'FAST_SPEED'}, 조준 시간 ×${'FAST_AIM'}`, () => {
    const w = world(); w.spawnT = 1e9; hideAway(w);
    const b = createEnemy(w, { floor: 1, x: 400, facing: 1 }), f = createEnemy(w, { floor: 1, x: 400, facing: 1, variant: 'fast' });
    Object.assign(b, { state: 'walk' }); Object.assign(f, { state: 'walk', floor: 0, x: 200 });
    const bx = b.x, fx = f.x;
    for (let i = 0; i < 10; i++) step(w, 0);
    expect(b.x - bx).toBeCloseTo((w.difficulty.speed * 10) / TICK_HZ, 5);
    expect(f.x - fx).toBeCloseTo((w.difficulty.speed * FAST_SPEED * 10) / TICK_HZ, 5);

    const w2 = world({ aimTicks: 40 }); w2.spawnT = 1e9;
    Object.assign(w2.player, { floor: 1, x: 150 });
    const e = createEnemy(w2, { floor: 1, x: 420, facing: -1, variant: 'fast' });
    Object.assign(e, { state: 'walk', cooldown: 0 });
    let aimAt = -1, shotAt = -1;
    for (let i = 0; i < 120 && shotAt < 0; i++) { step(w2, BTN.DOWN); if (aimAt < 0 && e.state === 'aim') aimAt = w2.tick; if (w2.events.some((x) => x.type === 'shot' && x.owner === 'enemy')) shotAt = w2.tick; }
    expect(shotAt - aimAt).toBe(Math.round(40 * FAST_AIM));
  });

  test('방패 요원은 느리게 걷는다', () => {
    const w = world(); w.spawnT = 1e9; hideAway(w);
    const s = createEnemy(w, { floor: 1, x: 400, facing: 1, variant: 'shield' });
    s.state = 'walk';
    for (let i = 0; i < 10; i++) step(w, 0);
    expect(s.x - 400).toBeCloseTo((w.difficulty.speed * SHIELD_SPEED * 10) / TICK_HZ, 5);
  });

  describe('방패', () => {
    const setup = (state, facing) => {
      const w = world(); w.spawnT = 1e9; hideAway(w);
      const e = createEnemy(w, { floor: 1, x: 600, facing, variant: 'shield' });
      Object.assign(e, { state, stateT: 0, cooldown: 999 });
      return { w, e };
    };
    const shootAt = (w, fromX, dir) => {
      fireBullet(w, { owner: 'player', floor: 1, x: fromX, facing: dir, high: true });
      const evs = [];
      for (let i = 0; i < 40; i++) { step(w, 0); evs.push(...w.events); }
      return evs;
    };

    test('앞에서 쏜 총알은 방패가 막는다(총알 사라짐, 적 살아 있음, shieldBlock 이벤트)', () => {
      const { w, e } = setup('walk', -1);           // facing left, shot comes from the left
      e.stateT = 0;
      const evs = shootAt(w, 300, 1);
      expect(e.state).not.toBe('dead');
      expect(evs.some((x) => x.type === 'shieldBlock' && x.id === e.id)).toBe(true);
      expect(w.bullets.length).toBe(0);
    });

    test('뒤에서 쏘면 쓰러진다', () => {
      const { w, e } = setup('walk', 1);            // facing right, shot from the left hits its back
      shootAt(w, 300, 1);
      expect(e.state).toBe('dead');
    });

    test('조준·발사 중에는 방패가 내려가 앞에서도 맞는다', () => {
      expect(shieldUp({ variant: 'shield', state: 'walk' })).toBe(true);
      expect(shieldUp({ variant: 'shield', state: 'aim' })).toBe(false);
      expect(shieldUp({ variant: 'shield', state: 'shoot' })).toBe(false);
      expect(shieldUp({ variant: 'basic', state: 'walk' })).toBe(false);
      const { w, e } = setup('aim', -1);
      e.stateT = -1e6;                              // keep aiming
      shootAt(w, 300, 1);
      expect(e.state).toBe('dead');
    });

    test('점프킥은 방패와 상관없이 통한다', () => {
      const w = world(); w.spawnT = 1e9;
      Object.assign(w.player, { floor: 1, x: 520, facing: 1 });
      const e = createEnemy(w, { floor: 1, x: 600, facing: -1, variant: 'shield' });
      Object.assign(e, { state: 'walk', cooldown: 999 });
      for (let i = 0; i < 60 && e.state !== 'dead'; i++) step(w, i === 0 ? BTN.JUMP | BTN.RIGHT : BTN.RIGHT);
      expect(e.state).toBe('dead');
    });
  });
});

describe('발사 쿨다운은 홀수 fireCooldown에서도 0에 닿는다', () => {
  test('fireCooldown 75: 새 적의 쿨다운은 정수이고, 시간이 지나면 0이 되어 조준한다', () => {
    const w = world({ fireCooldown: 75 }); w.spawnT = 1e9;
    Object.assign(w.player, { floor: 1, x: 150 });
    const e = createEnemy(w, { floor: 1, x: 420, facing: -1 });
    expect(Number.isInteger(e.cooldown)).toBe(true);
    e.state = 'walk';
    let aimed = false;
    for (let i = 0; i < 200 && !aimed; i++) { step(w, BTN.DOWN); aimed = e.state === 'aim'; }
    expect(aimed).toBe(true);
    for (let i = 0; i < 300; i++) { step(w, BTN.DOWN); expect(e.cooldown).toBeGreaterThanOrEqual(0); }
  });
});
