import { test, expect } from 'vitest';
import { parseDevQuery } from '../../src/game/devQuery.js';
import { loadStage } from '../../src/game/stages.js';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';

test('parseDevQuery: ?stage, ?level, ?seed 파싱 (1~20 및 21+ 무한 스테이지)', () => {
  expect(parseDevQuery('')).toMatchObject({ stageName: 'stage01', seed: 1, rank: null, scene: null, skipAutoIntro: false });
  expect(parseDevQuery('?stage=stage07&play=1')).toMatchObject({ stageName: 'stage07', scene: 'play', skipAutoIntro: true });
  expect(parseDevQuery('?level=15')).toMatchObject({ stageName: 'stage15', skipAutoIntro: true });
  expect(parseDevQuery('?level=25&seed=42')).toMatchObject({ stageName: 'stage25', seed: 42, skipAutoIntro: true });
  expect(parseDevQuery('?stage=stage31&seed=9')).toMatchObject({ stageName: 'stage31', seed: 9 });
});

test('parseDevQuery: ?scene=promotion&rank=1..5 (및 ?tier) 파싱', () => {
  expect(parseDevQuery('?scene=promotion&rank=3')).toMatchObject({ scene: 'promotion', rank: 3, skipAutoIntro: true });
  expect(parseDevQuery('?scene=promotion&tier=5')).toMatchObject({ scene: 'promotion', rank: 5, skipAutoIntro: true });
  expect(parseDevQuery('?level=999&rank=0')).toMatchObject({ stageName: 'stage999', rank: null });
});

test('결정론 및 worldHash 순수성: 디버그 쿼리로 진입해도 sim/step과 worldHash에 디버그 플래그가 섞이지 않는다', () => {
  const q = parseDevQuery('?level=23&seed=7');
  const a = createWorld(loadStage(q.stageName, 'easy', q.seed), q.seed);
  const b = createWorld(loadStage('stage23', 'easy', 7), 7);
  expect(worldHash(a)).toBe(worldHash(b));
  for (let i = 0; i < 60; i++) { step(a, BTN.RIGHT); step(b, BTN.RIGHT); }
  expect(worldHash(a)).toBe(worldHash(b));
});
