import { test, expect, afterEach } from 'vitest';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
const DEF = {
  id: 'stops', floors: 6,
  shafts: [{ id: 'A', col: 5, kind: 'manual', minFloor: 0, maxFloor: 5, startFloor: 5, stops: [0, 1, 4, 5] }],
  doors: [{ floor: 3, col: 11, kind: 'red' }, { floor: 2, col: 1, kind: 'blue' }], lights: [], spawn: { floor: 5, col: 1 }, exit: { floor: 0, col: 11 },
};
const draw = (y) => { const w = createWorld(DEF, 1); w.player.floor = y; return recordCalls((g) => drawWorld(g, w, { y })); };
for (const theme of ['dark', 'light']) {
  test(`${theme}: 통과 층(2·3)에는 창살, 호출 화살표는 정차 층에만`, () => {
    setTheme(theme); const T = getTheme();
    const calls = draw(2.5);                                       // floors ~0-5 in view
    expect(calls.filter((c) => c.op === 'fillRect' && c.style === T.shaftBar).length).toBe(2 * 5);   // 5 bars × 2 floors
    const arrows = calls.filter((c) => c.op === 'fill' && c.style === T.call.arrowDim).length;
    expect(arrows).toBe(2 * 4);                                    // 4 stops × ▲▼
  });
}
