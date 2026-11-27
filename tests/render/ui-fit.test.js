import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { fitFont, drawButton } from '../../src/render/ui.js';
import { drawScene } from '../../src/render/view.js';
import { SETTINGS_LAYOUT } from '../../src/game/settingsScreen.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import en from '../../src/i18n/en.json';

// fitFont measures at the starting size and scales down to fit; fillText also gets maxWidth so the
// browser never draws outside the box even if a font measures differently on a device.
afterEach(() => setTheme(DEFAULT_THEME));
const sizeOf = (font) => Number(/(\d+(?:\.\d+)?)px/.exec(font)[1]);

test('fitFont: 짧은 글은 원래 크기, 긴 글은 박스 폭에 맞게 줄이고 최소 크기는 지킨다', () => {
  const g = { font: '', measureText: (s) => ({ width: String(s).length * sizeOf(g.font) * 0.6 }) };
  const T = getTheme();
  expect(fitFont(g, T, 'OK', 400, 40)).toBe(40);
  const long = 'Bewegungssteuerung Einstellungen';                  // 32 chars → 768 px at 40
  const s = fitFont(g, T, long, 400, 40);
  expect(s).toBeLessThan(40);
  expect(g.measureText(long).width).toBeLessThanOrEqual(400);
  expect(fitFont(g, T, 'x'.repeat(500), 400, 40, 18)).toBe(18);      // never below the minimum
});

test('drawButton: 글자는 박스 안쪽 폭(maxWidth)을 넘지 않는다', () => {
  const calls = recordCalls((g) => drawButton(g, getTheme(), { x: 100, y: 100, w: 300, h: 90 }, 'Einstellungen für Bewegung und Neigung'));
  const txt = calls.find((c) => c.op === 'fillText');
  expect(txt.args[3]).toBeLessThanOrEqual(300 - 32);                  // maxWidth passed to fillText
});

for (const theme of ['dark', 'light']) {
  test(`${theme}: 설정 화면의 모든 버튼 글자에 박스 폭 제한이 걸린다(긴 번역 대비)`, () => {
    setTheme(theme);
    const w = createWorld(mini, 1);
    const calls = recordCalls((g) => drawScene(g, 'settings', w, { tilt: true, tiltSensitivity: 1, theme, controlsSide: 'right', muted: false }));
    const widths = Object.values(SETTINGS_LAYOUT).map((r) => r.w);
    const texts = calls.filter((c) => c.op === 'fillText');
    expect(texts.length).toBeGreaterThan(5);
    for (const tx of texts) expect(tx.args[3], String(tx.args[0])).toBeLessThanOrEqual(Math.max(1040, ...widths));
  });
}

test('장면 배너(제목·안내 줄)도 화면 폭 안으로 제한된다', () => {
  const w = createWorld(mini, 1);
  for (const scene of ['title', 'clear', 'fail']) {
    const calls = recordCalls((g) => drawScene(g, scene, w));
    for (const tx of calls.filter((c) => c.op === 'fillText')) expect(tx.args[3], `${scene}: ${tx.args[0]}`).toBeLessThanOrEqual(1000);
  }
});

test('en.json 키는 그대로(이 작업은 글자를 바꾸지 않음)', () => { expect(en['title.name']).toBe('STICKMAN ELEVATOR SPY'); });
