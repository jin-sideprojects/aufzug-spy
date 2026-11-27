import { test, expect } from 'vitest';
import { createViewport, LOGICAL_W, LOGICAL_H } from '../../src/input/viewport.js';

test('논리 해상도 1080×1920', () => { expect([LOGICAL_W, LOGICAL_H]).toEqual([1080, 1920]); });

test('1600×1200(4:3 가로)에서 논리 화면이 가운데 맞고 좌우 여백이 생긴다', () => {
  const v = createViewport(1600, 1200);
  expect(v.scale).toBeCloseTo(1200 / 1920, 9);
  expect(v.offsetY).toBeCloseTo(0, 9);
  expect(v.offsetX).toBeCloseTo((1600 - 1080 * v.scale) / 2, 9);
  expect(v.offsetX).toBeGreaterThan(0);
});

test('세로로 긴 휴대폰(1080×2400)은 위아래 여백', () => {
  const v = createViewport(1080, 2400);
  expect(v.scale).toBe(1);
  expect(v.offsetX).toBe(0);
  expect(v.offsetY).toBe(240);
});

test('toLogical은 여백을 빼고 축척을 되돌린다; 버튼 중심 좌표가 왕복 변환 후 같다', () => {
  for (const [w, h] of [[1600, 1200], [768, 1024], [2560, 1080], [390, 844]]) {
    const v = createViewport(w, h);
    for (const [x, y] of [[800, 1740], [100, 1700], [0, 0], [1080, 1920]]) {
      const s = v.toScreen(x, y);
      const l = v.toLogical(s.x, s.y);
      expect(l.x).toBeCloseTo(x, 6); expect(l.y).toBeCloseTo(y, 6);
    }
    const tl = v.toLogical(v.offsetX, v.offsetY);
    expect(tl.x).toBeCloseTo(0, 6); expect(tl.y).toBeCloseTo(0, 6);
  }
});

test('여백(레터박스) 위 좌표는 논리 범위 밖으로 나온다(버튼에 맞지 않음)', () => {
  const v = createViewport(1600, 1200);
  expect(v.toLogical(5, 600).x).toBeLessThan(0);
});
