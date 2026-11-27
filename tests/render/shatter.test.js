import { test, expect } from 'vitest';
import { createShatter, SHATTER_SECONDS } from '../../src/render/shatter.js';
import { THEMES, setTheme } from '../../src/render/theme.js';

test('shatter는 같은 시드에 같은 블록 배치, 모든 블록이 회색', () => {
  const a = createShatter(100, 200, 7), b = createShatter(100, 200, 7), c = createShatter(100, 200, 8);
  expect(a.blocks.length).toBeGreaterThanOrEqual(12);
  expect(a.blocks.length).toBeLessThanOrEqual(20);
  expect(a.blocks).toEqual(b.blocks);
  expect(a.blocks).not.toEqual(c.blocks);
  const palette = THEMES.dark.dead.blocks;   // grey shades live in theme.js
  expect(palette.length).toBeGreaterThanOrEqual(4);
  for (const c of palette) { const n = parseInt(c.slice(1), 16); expect(n >> 16).toBe((n >> 8) & 255); expect((n >> 8) & 255).toBe(n & 255); }
  for (const bl of a.blocks) expect(palette).toContain(bl.color);
});

test('step으로 흩어지고 SHATTER_SECONDS 뒤 done', () => {
  const s = createShatter(100, 200, 3);
  const x0 = s.blocks.map((b) => b.x);
  s.step(0.1);
  expect(s.blocks.some((b, i) => b.x !== x0[i])).toBe(true);
  expect(s.done).toBe(false);
  for (let i = 0; i < 20; i++) s.step(0.05);
  expect(s.done).toBe(true);
});

test('at(t)는 순수 함수: 같은 t에 같은 결과', () => {
  const s = createShatter(50, 80, 11);
  expect(s.at(0.3)).toEqual(s.at(0.3));
  expect(s.at(0)).toEqual(s.blocks.map((b) => ({ x: b.x, y: b.y, rot: b.rot, size: b.size, color: b.color, alpha: 1 })));
});

test('블록 색은 테마에서 온다(light 테마는 light 팔레트)', () => {
  setTheme('light');
  try { for (const b of createShatter(0, 0, 4).blocks) expect(THEMES.light.dead.blocks).toContain(b.color); } finally { setTheme('dark'); }
});
