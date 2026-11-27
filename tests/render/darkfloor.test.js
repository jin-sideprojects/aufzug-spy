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

const silStyles = (role) => {
  const calls = recordCalls((g) => drawStickman(g, { action: 'shoot', phase: 0.1, facing: 1 }, { x: 100, y: 300, scale: 1, silhouette: true, role }));
  return { calls, used: new Set(calls.filter((c) => ['fill', 'stroke', 'fillRect'].includes(c.op)).map((c) => c.style)) };
};

test('주인공 실루엣: 청록 테두리 + 모자, 붉은 테두리·선글라스 반짝임 없음', () => {
  setTheme('dark');
  const T = THEMES.dark.darkFloor, { calls, used } = silStyles('hero');
  expect(used.has(T.rimHero)).toBe(true);
  expect(used.has(T.rimEnemy)).toBe(false);
  expect(used.has(T.glint)).toBe(false);
  expect(calls.some((c) => c.op === 'ellipse')).toBe(true);     // fedora brim
});

test('적 실루엣: 붉은 테두리 + 선글라스 반짝임, 청록 테두리·모자 없음', () => {
  setTheme('dark');
  const T = THEMES.dark.darkFloor, { calls, used } = silStyles('enemy');
  expect(used.has(T.rimEnemy)).toBe(true);
  expect(used.has(T.glint)).toBe(true);
  expect(used.has(T.rimHero)).toBe(false);
  expect(calls.some((c) => c.op === 'ellipse' && c.style === undefined && c.args[2] > 40)).toBe(false); // no wide brim
});

test('실루엣은 희미하다: 테두리·반짝임은 어두운 색이고 옷 색·얼굴 색을 쓰지 않는다', () => {
  setTheme('dark');
  const D = THEMES.dark;
  const lum = (hex) => { const n = parseInt(hex.slice(1, 7), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
  expect(lum(D.darkFloor.rimHero)).toBeLessThan(0.45);
  expect(lum(D.darkFloor.rimEnemy)).toBeLessThan(0.45);
  for (const role of ['hero', 'enemy']) {
    const { used } = silStyles(role);
    for (const c of [D.figure.ink, D.figure.feature, D.figure.outfit.color, D.enemy.suit]) expect(used.has(c)).toBe(false);
  }
});

test('테마에 따라 졸라맨 선 색이 바뀐다', () => {
  const inkOf = (name) => { setTheme(name); return new Set(recordCalls((g) => drawStickman(g, { action: 'idle', phase: 0, facing: 1 }, { x: 0, y: 0, scale: 1 })).filter((c) => c.op === 'stroke').map((c) => c.style)); };
  expect(inkOf('dark').has(THEMES.dark.figure.ink)).toBe(true);
  expect(inkOf('light').has(THEMES.light.figure.ink)).toBe(true);
});

test('호출 램프: 호출 중이면 램프 색과 엘리베이터의 현재 층 숫자, 거절이면 빨간 램프', () => {
  setTheme('dark');
  const T = THEMES.dark.call;
  const draw = (mut) => { const w = createWorld(mini, 1); w.player.floor = 2; mut(w); return recordCalls((g) => drawWorld(g, w, { y: 2 })); };
  const styles = (calls) => new Set(calls.filter((c) => ['fill', 'fillRect'].includes(c.op)).map((c) => c.style));
  const none = draw(() => {}), called = draw((w) => { w.elevators[0].y = 0; w.elevators[0].call = { floor: 2 }; }),
    refused = draw((w) => { w.elevators[0].refuseT = 40; w.elevators[0].refuseFloor = 2; });
  expect(styles(none).has(T.lamp)).toBe(false);
  expect(styles(called).has(T.lamp)).toBe(true);
  expect(called.some((c) => c.op === 'fillText' && c.args[0] === '0')).toBe(true);
  expect(styles(refused).has(T.refused)).toBe(true);
  expect(styles(none).has(T.refused)).toBe(false);
});
