import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld, drawScene, formatTime } from '../../src/render/view.js';
import { setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const texts = (calls) => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));

test('formatTime: 초 → m:ss', () => {
  expect(formatTime(300)).toBe('5:00');
  expect(formatTime(65)).toBe('1:05');
  expect(formatTime(0)).toBe('0:00');
});

for (const theme of ['dark', 'light']) {
  test(`${theme}: HUD에 점수, 남은 시간, 목숨이 보인다`, () => {
    setTheme(theme);
    const w = createWorld(mini, 1);
    w.score = 1700; w.timeLeft = 125; w.lives = 2;
    const calls = recordCalls((g) => drawWorld(g, w, { y: 2 }));
    const tx = texts(calls);
    expect(tx).toContain(`${t('hud.score')} 1700`);
    expect(tx).toContain('2:05');
    expect(tx).toContain(`${t('hud.lives')} ${2}`);
  });

  test(`${theme}: 장면 화면 글자는 en.json에서`, () => {
    setTheme(theme);
    const w = createWorld(mini, 1); w.score = 2300; w.timeLeft = 42;
    const title = texts(recordCalls((g) => drawScene(g, 'title', w)));
    expect(title).toContain(t('title.name'));
    expect(title).toContain(t('title.tap'));
    const clear = texts(recordCalls((g) => drawScene(g, 'clear', w)));
    expect(clear).toContain(t('clear.title'));
    expect(clear).toContain(`${t('hud.score')} 2300`);
    const fail = texts(recordCalls((g) => drawScene(g, 'fail', w)));
    expect(fail).toContain(t('fail.title'));
    expect(texts(recordCalls((g) => drawScene(g, 'play', w)))).toEqual([]);
  });
}
