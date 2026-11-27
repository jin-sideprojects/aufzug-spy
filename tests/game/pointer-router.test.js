import { test, expect } from 'vitest';
import { createScenes, MENU_LOCK_MS } from '../../src/game/scenes.js';
import { createTouchPad } from '../../src/input/touch.js';
import { createPointerRouter } from '../../src/game/pointerRouter.js';
import { BUTTON_LAYOUT } from '../../src/input/layout.js';
import { BTN } from '../../src/sim/input.js';

const R = BUTTON_LAYOUT.RIGHT;
const setup = () => {
  let now = 0;
  const touch = createTouchPad(BUTTON_LAYOUT), menu = [];
  const scenes = createScenes({ now: () => now, onEnter: () => touch.reset() });
  const route = createPointerRouter({ scenes, touch, onMenuDown: (x, y) => menu.push([x, y]) });
  return { touch, scenes, route, menu, tick: (ms) => { now += ms; } };
};

test('F2: ▶를 누른 채 clear로 넘어가면 버튼이 풀린다(장면 진입 시 reset)', () => {
  const s = setup();
  s.scenes.go('play');
  s.route('down', 1, R.x, R.y);
  expect(s.touch.cmd()).toBe(BTN.RIGHT);
  s.scenes.update({ status: 'won' });
  expect(s.touch.cmd()).toBe(0);
});

test('F2: 메뉴 장면에서도 up/cancel은 터치 패드에 전달된다', () => {
  const s = setup();
  s.scenes.go('play');
  s.route('down', 1, R.x, R.y);
  s.scenes.update({ status: 'won' });     // (reset) then a stale pointer moves/ups in the menu
  s.route('down', 2, R.x, R.y);           // menu tap: must not press the pad
  expect(s.touch.cmd()).toBe(0);
  s.route('up', 2, R.x, R.y);
  expect(s.touch.cmd()).toBe(0);
  expect(s.menu.length).toBe(1);
});

test('F4: clear/fail 화면은 MENU_LOCK_MS 동안 넘길 수 없다', () => {
  const s = setup();
  expect(MENU_LOCK_MS).toBeGreaterThanOrEqual(500);
  s.scenes.go('play');
  s.scenes.update({ status: 'lost' });
  expect(s.scenes.canAdvance()).toBe(false);
  s.tick(MENU_LOCK_MS - 1); expect(s.scenes.canAdvance()).toBe(false);
  s.tick(2); expect(s.scenes.canAdvance()).toBe(true);
});

test('타이틀은 바로 넘길 수 있다', () => {
  const s = setup();
  expect(s.scenes.canAdvance()).toBe(true);
});
