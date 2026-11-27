import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { createFx } from '../../src/render/fx.js';
import { drawWorld, ARMOR_BLINK_TICKS } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const W = (o = {}) => { const w = createWorld(mini, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: 300 }, o); return w; };
const draw = (w) => recordCalls((g) => drawWorld(g, w, { y: 1 }));
const texts = (calls) => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));
const styles = (calls) => new Set(calls.filter((c) => ['fill', 'fillRect', 'stroke'].includes(c.op)).map((c) => c.style));

for (const theme of ['dark', 'light']) {
  test(`${theme}: 시간 방탄이면 HUD에 ARMOR 남은 초, 캐릭터에 빛 테두리`, () => {
    setTheme(theme);
    const calls = draw(W({ armorT: 1381 }));
    expect(texts(calls)).toContain(`${t('hud.armor')} 24`);
    expect(styles(calls).has(getTheme().armor.glow)).toBe(true);
  });
  test(`${theme}: 방탄 아이템을 가지면 방패 아이콘(캐릭터·HUD)`, () => {
    setTheme(theme);
    const calls = draw(W({ armorItem: true }));
    expect(calls.filter((c) => c.op === 'fill' && c.style === getTheme().armor.item).length).toBeGreaterThanOrEqual(2);
    expect(texts(calls).some((s) => s.startsWith(t('hud.armor')))).toBe(false);
  });
}

test('남은 5초부터 깜박인다(보였다 안 보였다)', () => {
  const shown = (armorT) => texts(draw(W({ armorT }))).some((s) => s.startsWith(t('hud.armor')));
  expect(shown(ARMOR_BLINK_TICKS + 1)).toBe(true);
  const seq = [ARMOR_BLINK_TICKS - 1, ARMOR_BLINK_TICKS - 11, ARMOR_BLINK_TICKS - 21, ARMOR_BLINK_TICKS - 31].map(shown);
  expect(seq).toContain(true); expect(seq).toContain(false);
});

test('방탄이 없으면 아무것도 안 그린다', () => {
  const calls = draw(W());
  expect(texts(calls).some((s) => s.startsWith(t('hud.armor')))).toBe(false);
  expect(styles(calls).has(getTheme().armor.glow)).toBe(false);
});

test('방탄이 총알을 막으면 불꽃', () => {
  const fx = createFx(), w = W();
  w.events = [{ type: 'armorBlock', source: 'item', floor: 1, x: 300 }];
  fx.ingest(w);
  expect(fx.items.filter((i) => i.kind === 'spark').length).toBeGreaterThan(0);
});
