import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld } from '../../src/render/view.js';
import { drawStickman } from '../../src/render/stickman.js';
import { THEMES, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));

// mini: 3 floors, red door floor 1 col 1, blue door floor 1 col 10, light floor 1 col 8
const scene = (dark, flash) => {
  const w = createWorld(mini, 1);
  w.player.floor = 1; w.elevators[0].y = 0;
  if (dark) w.floors[1].darkTicks = 100;
  if (flash) w.flashes.push({ floor: 1, x: 300, facing: 1, ticks: 3 });
  const styles = recordCalls((g) => drawWorld(g, w, { y: 1 })).filter((c) => c.op === 'fill' || c.op === 'fillRect' || c.op === 'stroke').map((c) => c.style);
  return new Set(styles);
};

test('월드는 층별 어둠 상태와 총구 불빛 목록을 가진다(Task 7·8이 채움)', () => {
  const w = createWorld(mini, 1);
  expect(w.floors).toEqual([{ darkTicks: 0 }, { darkTicks: 0 }, { darkTicks: 0 }]);
  expect(w.flashes).toEqual([]);
});

test('dark: 불 켜진 층에는 문 색이 보이고, 꺼진 층에서는 문 색이 사라지고 실루엣 색이 쓰인다', () => {
  setTheme('dark');
  const T = THEMES.dark;
  const lit = scene(false), dark = scene(true);
  expect(lit.has(T.door.red)).toBe(true);
  expect(lit.has(T.door.blue)).toBe(true);
  expect(dark.has(T.door.red)).toBe(false);
  expect(dark.has(T.door.blue)).toBe(false);
  expect(dark.has(T.darkFloor.band)).toBe(true);
  expect(dark.has(T.darkFloor.silhouette)).toBe(true);
});

test('dark: 꺼진 층에서 총구 불빛만 밝게 그려진다', () => {
  setTheme('dark');
  const T = THEMES.dark;
  expect(scene(true, false).has(T.darkFloor.flash)).toBe(false);
  expect(scene(true, true).has(T.darkFloor.flash)).toBe(true);
});

test('light: 꺼진 층은 어둡게 덮는다(문은 그대로 보임)', () => {
  setTheme('light');
  const T = THEMES.light;
  const dark = scene(true);
  expect(dark.has(T.door.red)).toBe(true);
  expect(dark.has(T.darkFloor.band)).toBe(true);
});

test('실루엣 졸라맨은 실루엣 색과 테두리 색만 쓴다(얼굴·옷 색 없음)', () => {
  setTheme('dark');
  const T = THEMES.dark;
  const calls = recordCalls((g) => drawStickman(g, { action: 'shoot', phase: 0.1, facing: 1 }, { x: 100, y: 300, scale: 1, silhouette: true }));
  const used = new Set(calls.filter((c) => c.op === 'fill' || c.op === 'stroke').map((c) => c.style));
  for (const s of used) expect([T.darkFloor.silhouette, T.darkFloor.rim]).toContain(s);
  expect(used.has(T.darkFloor.silhouette)).toBe(true);
});

test('테마에 따라 졸라맨 선 색이 바뀐다', () => {
  const inkOf = (name) => { setTheme(name); return new Set(recordCalls((g) => drawStickman(g, { action: 'idle', phase: 0, facing: 1 }, { x: 0, y: 0, scale: 1 })).filter((c) => c.op === 'stroke').map((c) => c.style)); };
  expect(inkOf('dark').has(THEMES.dark.figure.ink)).toBe(true);
  expect(inkOf('light').has(THEMES.light.figure.ink)).toBe(true);
});
