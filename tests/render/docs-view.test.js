import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld, drawScene } from '../../src/render/view.js';
import { THEMES, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const draw = (w, camY) => recordCalls((g) => drawWorld(g, w, { y: camY }));
const texts = (calls) => calls.filter((c) => c.op === 'fillText').map((c) => c.args[0]);
const fills = (calls) => new Set(calls.filter((c) => c.op === 'fillRect' || c.op === 'fill').map((c) => c.style));

for (const theme of ['dark', 'light']) {
  test(`${theme}: HUD에 ★ 모은 수/전체`, () => {
    setTheme(theme);
    const w = createWorld(mini, 1);
    expect(texts(draw(w, 2))).toContain(`${t('hud.docs')} 0/1`);
    w.docs.collected = 1;
    expect(texts(draw(w, 2))).toContain(`${t('hud.docs')} 1/1`);
  });

  test(`${theme}: 쓴 빨간 문은 열린 문(어두운 안쪽)으로, 문 안의 플레이어는 보이지 않는다`, () => {
    setTheme(theme);
    const T = THEMES[theme];
    const w = createWorld(mini, 1);
    Object.assign(w.player, { floor: 1, x: 135 });
    expect(fills(draw(w, 1)).has(T.door.used)).toBe(false);
    w.doors[0].used = true;
    expect(fills(draw(w, 1)).has(T.door.used)).toBe(true);
    const visible = draw(w, 1).filter((c) => c.op === 'stroke' && c.style === T.figure.ink).length;
    w.player.state = 'door'; w.player.doorT = 15;   // mid-way (entering/leaving fades are drawn)
    const hidden = draw(w, 1).filter((c) => c.op === 'stroke' && c.style === T.figure.ink).length;
    expect(visible).toBeGreaterThan(0);
    expect(hidden).toBe(0);
  });

  test(`${theme}: 문서를 다 모으기 전에는 출구가 잠긴 색, 다 모으면 열린 색`, () => {
    setTheme(theme);
    const T = THEMES[theme];
    const w = createWorld(mini, 1);
    w.player.floor = 0;
    expect(fills(draw(w, 0)).has(T.exit.locked)).toBe(true);
    expect(fills(draw(w, 0)).has(T.exit.fill)).toBe(false);
    w.docs.collected = 1;
    expect(fills(draw(w, 0)).has(T.exit.fill)).toBe(true);
  });

  test(`${theme}: 탈출 표시는 clear 장면이 맡는다(게임 화면에는 배너를 겹쳐 그리지 않음)`, () => {
    setTheme(theme);
    const w = createWorld(mini, 1);
    w.status = 'won';
    expect(texts(draw(w, 2))).not.toContain(t('hud.escaped'));
    expect(texts(recordCalls((g) => drawScene(g, 'clear', w)))).toContain(t('clear.title'));
  });
}
