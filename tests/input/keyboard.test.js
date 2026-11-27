import { test, expect } from 'vitest';
import { createKeyboard } from '../../src/input/keyboard.js';
import { BTN } from '../../src/sim/input.js';

function fakeTarget() {
  const h = {};
  return { addEventListener: (t, f) => { (h[t] ||= []).push(f); }, fire: (t, e = {}) => (h[t] || []).forEach((f) => f({ preventDefault() {}, ...e })) };
}

test('화살표 = 방향, Space = JUMP, F / X = FIRE; 떼면 꺼짐; blur는 모두 뗌', () => {
  const tg = fakeTarget(), k = createKeyboard(tg);
  tg.fire('keydown', { code: 'ArrowUp' }); tg.fire('keydown', { code: 'KeyF' });
  expect(k.cmd()).toBe(BTN.UP | BTN.FIRE);
  tg.fire('keyup', { code: 'ArrowUp' });
  expect(k.cmd()).toBe(BTN.FIRE);
  tg.fire('keyup', { code: 'KeyF' });
  expect(k.cmd()).toBe(0);
  tg.fire('keydown', { code: 'KeyX' });
  expect(k.cmd()).toBe(BTN.FIRE);
  tg.fire('keydown', { code: 'Space' }); tg.fire('keydown', { code: 'ArrowLeft' });
  expect(k.cmd()).toBe(BTN.FIRE | BTN.JUMP | BTN.LEFT);
  tg.fire('blur');
  expect(k.cmd()).toBe(0);
});
