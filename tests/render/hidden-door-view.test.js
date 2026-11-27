import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
const def = { ...mini, doors: [...mini.doors, { floor: 1, col: 7, kind: 'hidden' }] };
const W = (o = {}, dark = false) => { const w = createWorld(def, 1); w.spawnT = 1e9; w.player.floor = 1; Object.assign(w.doors.find((d) => d.kind === 'hidden'), o); if (dark) w.floors[1].darkTicks = 100; return w; };
const used = (w, key) => recordCalls((g) => drawWorld(g, w, { y: 1 })).filter((c) => ['fill', 'fillRect', 'stroke', 'strokeRect'].includes(c.op) && c.style === getTheme().hiddenDoor[key]).length;

for (const theme of ['dark', 'light']) {
  test(`${theme}: 드러나기 전에는 히든문을 그리지 않는다(밝을 때도 어두울 때도)`, () => {
    setTheme(theme);
    expect(used(W(), 'frame') + used(W(), 'star')).toBe(0);
    expect(used(W({}, true), 'frame') + used(W({}, true), 'star')).toBe(0);
  });
  test(`${theme}: 드러나면 밝을 때도 어두운 층에서도 금색 테두리와 별이 보인다`, () => {
    setTheme(theme);
    for (const dark of [false, true]) {
      const w = W({ revealed: true }, dark);
      expect(used(w, 'frame'), `dark=${dark}`).toBeGreaterThan(0);
      expect(used(w, 'star'), `dark=${dark}`).toBeGreaterThan(0);
    }
  });
  test(`${theme}: 쓴 히든문은 흐린 테두리만`, () => {
    setTheme(theme);
    const w = W({ revealed: true, used: true });
    expect(used(w, 'used')).toBeGreaterThan(0);
    expect(used(w, 'star')).toBe(0);
  });
}
