import { test, expect } from 'vitest';
import { createScenes } from '../../src/game/scenes.js';

test('scenes: title → play → (won) clear → title', () => {
  const s = createScenes();
  expect(s.current).toBe('title');
  s.go('play'); expect(s.current).toBe('play');
  s.update({ status: 'playing' }); expect(s.current).toBe('play');
  s.update({ status: 'won' }); expect(s.current).toBe('clear');
  s.go('title'); expect(s.current).toBe('title');
});

test('scenes: (lost, 목숨 0) fail → title', () => {
  const s = createScenes();
  s.go('play');
  s.update({ status: 'lost' }); expect(s.current).toBe('fail');
  s.go('title'); expect(s.current).toBe('title');
});

test('scenes: 허용되지 않는 이동은 거부', () => {
  const s = createScenes();
  expect(() => s.go('clear')).toThrow();
  s.go('play');
  expect(() => s.go('fail')).toThrow();              // only the world decides win/lose
});

test('scenes: 바뀔 때 onEnter가 불린다(새 판 시작 등)', () => {
  const seen = [];
  const s = createScenes({ onEnter: (name) => seen.push(name) });
  s.go('play'); s.update({ status: 'won' }); s.go('title');
  expect(seen).toEqual(['play', 'clear', 'title']);
});

test('scenes: clear → play (다음 스테이지로 바로), fail에서는 안 됨', () => {
  const s = createScenes();
  s.go('play'); s.update({ status: 'won' });
  s.go('play'); expect(s.current).toBe('play');
  s.update({ status: 'lost' });
  expect(() => s.go('play')).toThrow();
});

test('scenes: title → settings → title', () => {
  const s = createScenes();
  s.go('settings'); expect(s.current).toBe('settings');
  expect(() => s.go('play')).toThrow();
  s.go('title'); expect(s.current).toBe('title');
});
