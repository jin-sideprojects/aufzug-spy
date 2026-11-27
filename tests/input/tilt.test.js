import { test, expect } from 'vitest';
import { createTilt, TILT_DEADZONE_DEG, TILT_RUN_DEG } from '../../src/input/tilt.js';
import { BTN } from '../../src/sim/input.js';

const all = BTN.UP | BTN.DOWN | BTN.FIRE | BTN.JUMP;

test('데드존 ±8°, 달리기 ±20°', () => { expect([TILT_DEADZONE_DEG, TILT_RUN_DEG]).toEqual([8, 20]); });

test('기울기: calibrate 뒤 그 각도가 0, +10°는 RIGHT, +25°는 RIGHT|RUN', () => {
  const t = createTilt({ sensitivity: 1 });
  t.onOrientation(12); t.calibrate();
  expect(t.cmd()).toBe(0);
  t.onOrientation(22); expect(t.cmd()).toBe(BTN.RIGHT);
  t.onOrientation(37); expect(t.cmd()).toBe(BTN.RIGHT | BTN.RUN);
  t.onOrientation(2); expect(t.cmd()).toBe(BTN.LEFT);
  t.onOrientation(-14); expect(t.cmd()).toBe(BTN.LEFT | BTN.RUN);
});

test('민감도 2는 절반 각도로 같은 입력, 0.5는 두 배 각도', () => {
  const hi = createTilt({ sensitivity: 2 }); hi.onOrientation(5); expect(hi.cmd()).toBe(BTN.RIGHT);
  const lo = createTilt({ sensitivity: 0.5 }); lo.onOrientation(10); expect(lo.cmd()).toBe(0);
  lo.onOrientation(17); expect(lo.cmd()).toBe(BTN.RIGHT);
});

test('민감도는 0.5~2로 제한', () => {
  expect(createTilt({ sensitivity: 9 }).sensitivity).toBe(2);
  expect(createTilt({ sensitivity: 0.1 }).sensitivity).toBe(0.5);
});

test('기울기 모드는 UP/DOWN/FIRE/JUMP 비트를 절대 만들지 않는다', () => {
  const t = createTilt({ sensitivity: 2 });
  for (let a = -90; a <= 90; a += 0.5) { t.onOrientation(a); expect(t.cmd() & all).toBe(0); }
});

test('센서 값이 없거나(null) 꺼져 있으면 0', () => {
  const t = createTilt({ sensitivity: 1 });
  expect(t.cmd()).toBe(0);
  t.onOrientation(null); expect(t.cmd()).toBe(0);
  t.onOrientation(40); t.enabled = false; expect(t.cmd()).toBe(0);
});
