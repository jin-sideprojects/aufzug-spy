import { test, expect } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { fireBullet } from '../../src/sim/combat.js';

const world = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; return w; };

test('바로 붙어 선 플레이어도 적의 총에 맞는다(총구보다 가까워도)', () => {
  const w = world();
  Object.assign(w.player, { floor: 1, x: 600, state: 'idle' });
  const e = createEnemy(w, { floor: 1, x: 609, facing: -1 });
  Object.assign(e, { state: 'walk', cooldown: 999 });
  fireBullet(w, { owner: 'enemy', floor: 1, x: e.x, facing: -1, high: true });
  step(w, 0);
  expect(w.player.state).toBe('dead');
});

test('바로 붙어 선 적도 플레이어 총에 맞는다', () => {
  const w = world();
  Object.assign(w.player, { floor: 1, x: 600, facing: 1 });
  const e = createEnemy(w, { floor: 1, x: 615, facing: -1 });
  Object.assign(e, { state: 'walk', cooldown: 999 });
  fireBullet(w, { owner: 'player', floor: 1, x: 600, facing: 1, high: true });
  step(w, 0);
  expect(e.state).toBe('dead');
});

test('등 뒤에 붙어 있는 상대는 맞지 않는다(쏘는 방향만)', () => {
  const w = world();
  Object.assign(w.player, { floor: 1, x: 600, state: 'idle' });
  const e = createEnemy(w, { floor: 1, x: 590, facing: -1 });
  Object.assign(e, { state: 'walk', cooldown: 999 });
  fireBullet(w, { owner: 'enemy', floor: 1, x: e.x, facing: -1, high: true });
  step(w, 0);
  expect(w.player.state).not.toBe('dead');
});
