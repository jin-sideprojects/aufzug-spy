import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { ITEM_KINDS } from '../../src/sim/items.js';
import { drawWorld, ITEM_ICONS } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
const def = { ...mini, items: [{ floor: 1, col: 2, kind: 'armor' }] };
const W = () => { const w = createWorld(def, 1); w.spawnT = 1e9; w.player.floor = 1; w.player.x = 900; return w; };
const glow = (w) => recordCalls((g) => drawWorld(g, w, { y: 1 })).filter((c) => c.op === 'fill' && c.style === getTheme().armor.itemGlow).length;

for (const theme of ['dark', 'light']) {
  test(`${theme}: 바닥 아이템이 보이고, 주운 뒤에는 사라진다`, () => {
    setTheme(theme);
    const w = W();
    expect(glow(w)).toBe(1);
    w.items[0].taken = true;
    expect(glow(w)).toBe(0);
  });
}

test('dark 테마의 캄캄한 층에서는 안 보인다(다른 물건처럼)', () => {
  setTheme('dark');
  const w = W(); w.floors[1].darkTicks = 50;
  expect(glow(w)).toBe(0);
});

test('모든 아이템 종류에 그림이 있다', () => {
  expect(Object.keys(ITEM_ICONS).sort()).toEqual(Object.keys(ITEM_KINDS).sort());
});
