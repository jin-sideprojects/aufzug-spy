import { test, expect, afterEach } from 'vitest';
import { recordCalls } from '../helpers/fakeCtx.js';
import { buttonLayout, CONTROLS_TOP } from '../../src/input/layout.js';
import { PAUSE_BUTTON, PAUSE_LAYOUT, drawPauseButton, drawPauseOverlay, pauseHit } from '../../src/render/ui.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const texts = (calls) => calls.filter((c) => c.op === 'fillText');

test('일시정지 버튼: 조작 영역 안(HUD·임무 칩과 안 겹침), 양쪽 배치의 어떤 버튼과도 겹치지 않음', () => {
  const b = PAUSE_BUTTON;
  expect(b.y - b.r).toBeGreaterThanOrEqual(CONTROLS_TOP);
  expect(b.x).toBe(540);                                           // centred: same place for both pad sides
  for (const side of ['left', 'right']) for (const o of Object.values(buttonLayout(side))) expect(Math.hypot(o.x - b.x, o.y - b.y)).toBeGreaterThanOrEqual(o.r + b.r + 8);
});

for (const theme of ['dark', 'light']) {
  test(`${theme}: 일시정지 버튼 — 두 막대 아이콘, 누르면 네온`, () => {
    setTheme(theme); const T = getTheme();
    const idle = recordCalls((g) => drawPauseButton(g, T, false)), on = recordCalls((g) => drawPauseButton(g, T, true));
    expect(idle.filter((c) => c.op === 'fillRect' && c.style === T.controls.icon).length).toBe(2);
    expect(on.some((c) => c.op === 'stroke' && c.style === T.controls.onStroke)).toBe(true);
    expect(idle.some((c) => c.op === 'stroke' && c.style === T.controls.onStroke)).toBe(false);
  });

  test(`${theme}: 일시정지 오버레이 — 화면 전체 가림막, 카드, PAUSED, 버튼 4개(재개·다시 시작·설정·타이틀)`, () => {
    setTheme(theme); const T = getTheme();
    const calls = recordCalls((g) => drawPauseOverlay(g, T, { stage: 3, selected: 'resume' }));
    const scrim = calls.find((c) => c.op === 'fillRect' && c.style === T.ui.scrim);
    expect(scrim.args).toEqual([0, 0, 1080, 1920]);
    const tx = texts(calls).map((c) => String(c.args[0]));
    expect(tx).toContain(t('hud.paused'));
    expect(tx).toContain(`${t('hud.stage')} 3`);
    for (const k of ['pause.resume', 'pause.restart', 'pause.settings', 'pause.title']) expect(tx).toContain(t(k));
    for (const c of texts(calls)) expect(c.args[3]).toBeLessThanOrEqual(PAUSE_LAYOUT.card.w);
    expect(calls.filter((c) => c.op === 'stroke' && c.style === T.ui.btnOnEdge).length).toBe(1);   // the selected one
  });
}

test('버튼 자리는 카드 안에 있고 서로 겹치지 않으며, pauseHit가 동작 이름을 돌려준다', () => {
  const { card, buttons } = PAUSE_LAYOUT, list = Object.entries(buttons);
  expect(list.map(([k]) => k)).toEqual(['resume', 'restart', 'settings', 'title']);
  for (const [, r] of list) { expect(r.x).toBeGreaterThanOrEqual(card.x); expect(r.x + r.w).toBeLessThanOrEqual(card.x + card.w); expect(r.y + r.h).toBeLessThanOrEqual(card.y + card.h); }
  for (let i = 1; i < list.length; i++) expect(list[i][1].y).toBeGreaterThanOrEqual(list[i - 1][1].y + list[i - 1][1].h);
  for (const [k, r] of list) expect(pauseHit(r.x + r.w / 2, r.y + r.h / 2)).toBe(k);
  expect(pauseHit(10, 10)).toBe(null);
  expect(pauseHit(PAUSE_BUTTON.x, PAUSE_BUTTON.y)).toBe(null);
});
