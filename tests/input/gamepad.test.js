import { test, expect } from 'vitest';
import { createGamepad, DEADZONE } from '../../src/input/gamepad.js';
import { BTN } from '../../src/sim/input.js';

const pad = ({ axes = [0, 0], pressed = [] } = {}) => ({ connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })) });
const cmdOf = (...pads) => createGamepad(() => pads).cmd();

test('데드존 0.35', () => { expect(DEADZONE).toBe(0.35); });
test('스틱 0.2(데드존 안)는 입력 없음, 0.5는 RIGHT', () => {
  expect(cmdOf(pad({ axes: [0.2, 0] }))).toBe(0);
  expect(cmdOf(pad({ axes: [0.5, 0] }))).toBe(BTN.RIGHT);
  expect(cmdOf(pad({ axes: [-0.5, 0] }))).toBe(BTN.LEFT);
  expect(cmdOf(pad({ axes: [0, -0.6] }))).toBe(BTN.UP);     // stick up = negative y
  expect(cmdOf(pad({ axes: [0, 0.6] }))).toBe(BTN.DOWN);
});
test('십자키 12/13/14/15 = 위/아래/왼/오른', () => {
  expect(cmdOf(pad({ pressed: [12] }))).toBe(BTN.UP);
  expect(cmdOf(pad({ pressed: [13] }))).toBe(BTN.DOWN);
  expect(cmdOf(pad({ pressed: [14] }))).toBe(BTN.LEFT);
  expect(cmdOf(pad({ pressed: [15] }))).toBe(BTN.RIGHT);
});
test('A = JUMP, B 또는 X = FIRE', () => {
  expect(cmdOf(pad({ pressed: [0] }))).toBe(BTN.JUMP);
  expect(cmdOf(pad({ pressed: [1] }))).toBe(BTN.FIRE);
  expect(cmdOf(pad({ pressed: [2] }))).toBe(BTN.FIRE);
});
test('빈 슬롯(null)과 연결 끊긴 패드는 무시, 여러 패드는 합친다', () => {
  expect(cmdOf(null, { ...pad({ pressed: [0] }), connected: false })).toBe(0);
  expect(cmdOf(pad({ pressed: [15] }), null, pad({ pressed: [1] }))).toBe(BTN.RIGHT | BTN.FIRE);
});
test('getGamepads가 없거나 던져도 0', () => {
  expect(createGamepad(() => { throw new Error('no api'); }).cmd()).toBe(0);
  expect(createGamepad(() => undefined).cmd()).toBe(0);
});
