import { test, expect } from 'vitest';
import { createTouchPad } from '../../src/input/touch.js';
import { BTN } from '../../src/sim/input.js';

const layout = { LEFT: { x: 100, y: 1700, r: 80 }, RIGHT: { x: 300, y: 1700, r: 80 }, UP: { x: 200, y: 1560, r: 80 }, DOWN: { x: 200, y: 1840, r: 80 }, FIRE: { x: 800, y: 1740, r: 100 }, JUMP: { x: 970, y: 1590, r: 90 } };

test('버튼 안에서 down → 그 버튼 비트가 켜진다', () => {
  const t = createTouchPad(layout);
  t.onPointer('down', 1, 210, 1570);
  expect(t.cmd()).toBe(BTN.UP);
});

test('버튼 밖 down은 아무 비트도 켜지 않는다', () => {
  const t = createTouchPad(layout);
  t.onPointer('down', 1, 540, 1000);
  expect(t.cmd()).toBe(0);
});

test('누른 채 버튼 밖으로 move → 비트가 꺼진다', () => {
  const t = createTouchPad(layout);
  t.onPointer('down', 1, 200, 1560);
  t.onPointer('move', 1, 500, 1300);
  expect(t.cmd()).toBe(0);
});

test('누른 채 옆 버튼으로 미끄러지면 그 버튼으로 바뀐다(십자패드 굴리기)', () => {
  const t = createTouchPad(layout);
  t.onPointer('down', 1, 100, 1700);
  t.onPointer('move', 1, 300, 1700);
  expect(t.cmd()).toBe(BTN.RIGHT);
});

test('누르지 않은 포인터의 move(마우스 hover)는 무시', () => {
  const t = createTouchPad(layout);
  t.onPointer('move', 9, 200, 1560);
  expect(t.cmd()).toBe(0);
});

test('pointer 1이 UP을 누른 채 pointer 2가 FIRE → 두 비트 모두 켜짐', () => {
  const t = createTouchPad(layout);
  t.onPointer('down', 1, 200, 1560);
  t.onPointer('down', 2, 800, 1740);
  expect(t.cmd()).toBe(BTN.UP | BTN.FIRE);
});

test('pointer 2를 떼도 pointer 1의 UP은 유지', () => {
  const t = createTouchPad(layout);
  t.onPointer('down', 1, 200, 1560);
  t.onPointer('down', 2, 800, 1740);
  t.onPointer('up', 2, 800, 1740);
  expect(t.cmd()).toBe(BTN.UP);
});

test('cancel은 up과 같다', () => {
  const t = createTouchPad(layout);
  t.onPointer('down', 1, 200, 1560);
  t.onPointer('cancel', 1, 0, 0);
  expect(t.cmd()).toBe(0);
});

test('reset은 모든 포인터를 뗀다(앱이 백그라운드로 갈 때)', () => {
  const t = createTouchPad(layout);
  t.onPointer('down', 1, 200, 1560); t.onPointer('down', 2, 800, 1740);
  t.reset();
  expect(t.cmd()).toBe(0);
});
