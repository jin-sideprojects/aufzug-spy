import { test, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { drawIntro, cityCameraY, shadowX } from '../../src/render/intro.js';
import { drawScene } from '../../src/render/view.js';
import { createWorld } from '../../src/sim/world.js';
import { THEMES, setTheme, getTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const texts = (calls) => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));

test('1장면: 카메라가 천천히 내려간다(틱이 늘면 cameraY가 늘고, 0..1 범위)', () => {
  expect(cityCameraY(0)).toBe(0);
  expect(cityCameraY(180)).toBe(1);
  let prev = -1;
  for (let k = 0; k <= 180; k += 10) { const v = cityCameraY(k); expect(v).toBeGreaterThanOrEqual(prev); prev = v; }
  expect(cityCameraY(30)).toBeLessThan(30 / 180);      // eases in (slow start)
});

test('2장면: 선글라스 요원 그림자가 창문 앞을 왼쪽에서 오른쪽으로 지나간다', () => {
  expect(shadowX(200)).toBeLessThan(shadowX(270));
  expect(shadowX(270)).toBeLessThan(shadowX(340));
});

for (const theme of ['dark', 'light']) {
  test(`${theme}: 장면마다 그려지고 글자는 en.json에서`, () => {
    setTheme(theme);
    const city = texts(recordCalls((g) => drawIntro(g, 60)));
    expect(city).toContain(t('intro.skip'));
    const roof = recordCalls((g) => drawIntro(g, 270));
    expect(texts(roof)).toContain(t('intro.skip'));
    expect(roof.some((c) => c.style === getTheme().doc.floppy)).toBe(true);        // the floppy disk in his hand
    const logoOn = texts(recordCalls((g) => drawIntro(g, 480)));
    expect(logoOn).toContain(t('intro.logoTop'));
    expect(logoOn).toContain(t('intro.logoBottom'));
    expect(logoOn).toContain(t('intro.tap'));
    expect(logoOn).not.toContain(t('intro.skip'));
    expect(texts(recordCalls((g) => drawIntro(g, 450)))).not.toContain(t('intro.tap'));   // blink off
  });

  test(`${theme}: 1장면에서 적 본부 빌딩이 화면 아래에서 올라온다`, () => {
    setTheme(theme);
    const towerTop = (k) => Math.min(...recordCalls((g) => drawIntro(g, k)).filter((c) => c.op === 'fillRect' && c.style === getTheme().intro.tower).map((c) => c.world[1]));
    expect(towerTop(170)).toBeLessThan(towerTop(20));
  });

  test(`${theme}: 타이틀에 "인트로 보기" 버튼`, () => {
    setTheme(theme);
    expect(texts(recordCalls((g) => drawScene(g, 'title', createWorld(mini, 1))))).toContain(t('title.intro'));
  });
}

test('인트로 색은 theme.intro 그룹(두 테마 같은 키)', () => {
  expect(Object.keys(THEMES.dark.intro).sort()).toEqual(Object.keys(THEMES.light.intro).sort());
});

test('인트로 그리기 코드에는 색 값을 직접 쓰지 않는다', () => {
  for (const f of ['src/render/intro.js', 'src/game/intro.js']) {
    expect(readFileSync(f, 'utf8').match(/['"`]#[0-9a-fA-F]{3,8}['"`]|rgba?\(/g), f).toBe(null);
  }
});
