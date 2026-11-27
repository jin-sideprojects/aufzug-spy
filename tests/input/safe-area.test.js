import { test, expect } from 'vitest';
import { createViewport, LOGICAL_W, LOGICAL_H, readSafeInsets } from '../../src/input/viewport.js';
import { BUTTON_LAYOUT } from '../../src/input/layout.js';

const iphone = { top: 47, right: 0, bottom: 34, left: 0 };

test('safe area 안쪽에 논리 화면 전체(버튼 영역 포함)가 들어간다', () => {
  const v = createViewport(390, 844, iphone);
  expect(v.offsetY).toBeGreaterThanOrEqual(47);
  expect(v.offsetY + LOGICAL_H * v.scale).toBeLessThanOrEqual(844 - 34 + 1e-9);
  for (const b of Object.values(BUTTON_LAYOUT)) {
    const bottom = v.toScreen(b.x, b.y + b.r), left = v.toScreen(b.x - b.r, b.y), right = v.toScreen(b.x + b.r, b.y);
    expect(bottom.y).toBeLessThanOrEqual(844 - 34 + 1e-9);
    expect(left.x).toBeGreaterThanOrEqual(0); expect(right.x).toBeLessThanOrEqual(390);
  }
});

test('가로 노치(좌우 inset)도 피한다', () => {
  const v = createViewport(2400, 1080, { top: 0, right: 48, bottom: 24, left: 48 });
  expect(v.offsetX).toBeGreaterThanOrEqual(48);
  expect(v.offsetX + LOGICAL_W * v.scale).toBeLessThanOrEqual(2400 - 48 + 1e-9);
  expect(v.offsetY + LOGICAL_H * v.scale).toBeLessThanOrEqual(1080 - 24 + 1e-9);
});

test('inset이 없으면 예전과 같다, 왕복 변환은 inset이 있어도 정확', () => {
  const a = createViewport(1600, 1200), b = createViewport(1600, 1200, { top: 0, right: 0, bottom: 0, left: 0 });
  expect([a.scale, a.offsetX, a.offsetY]).toEqual([b.scale, b.offsetX, b.offsetY]);
  const v = createViewport(390, 844, iphone);
  const s = v.toScreen(800, 1745), l = v.toLogical(s.x, s.y);
  expect(l.x).toBeCloseTo(800, 6); expect(l.y).toBeCloseTo(1745, 6);
});

test('readSafeInsets: CSS env() 값을 읽어 숫자로, 못 읽으면 0', () => {
  const fakeStyle = { paddingTop: '47px', paddingRight: '0px', paddingBottom: '34px', paddingLeft: '' };
  expect(readSafeInsets(() => fakeStyle)).toEqual({ top: 47, right: 0, bottom: 34, left: 0 });
  expect(readSafeInsets(() => { throw new Error('no DOM'); })).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
});
