import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld } from '../../src/render/view.js';
import { THEMES, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
const draw = (mut) => { const w = createWorld(mini, 1); w.player.floor = 1; mut(w); return recordCalls((g) => drawWorld(g, w, { y: 1 })); };
const fillsOf = (calls, color) => calls.filter((c) => c.op === 'fill' && c.style === color);
const lampTopY = (calls, T) => { const i = calls.findIndex((c, k) => c.op === 'fill' && c.style === T.lamp.shade); const mv = calls.slice(0, i).reverse().find((c) => c.op === 'moveTo'); return mv.world[1]; };

for (const theme of ['dark', 'light']) {
  const T = THEMES[theme];
  test(`${theme}: 매달린 전등은 빛 원뿔, 떨어지는 전등은 아래로 내려오고 빛이 없다, 부서진 전등은 바닥 파편`, () => {
    setTheme(theme);
    const hanging = draw(() => {});
    expect(fillsOf(hanging, T.lamp.cone).length).toBe(1);
    const falling = draw((w) => { Object.assign(w.lights[0], { state: 'falling', fallT: 10 }); });
    expect(fillsOf(falling, T.lamp.cone).length).toBe(0);
    expect(lampTopY(falling, T)).toBeGreaterThan(lampTopY(hanging, T) + 50);
    const broken = draw((w) => { w.lights[0].state = 'broken'; });
    expect(fillsOf(broken, T.lamp.cone).length).toBe(0);
    expect(fillsOf(broken, T.lamp.shade).length).toBeGreaterThan(1);    // shards
  });
}
