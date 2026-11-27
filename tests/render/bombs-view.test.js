import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { createFx } from '../../src/render/fx.js';
import { drawWorld } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
const def = { ...mini, lights: [], bombs: [{ floor: 1, col: 8 }] };
const W = () => { const w = createWorld(def, 1); w.spawnT = 1e9; w.player.floor = 1; w.player.x = 300; return w; };
const count = (w, key) => recordCalls((g) => drawWorld(g, w, { y: 1 })).filter((c) => ['fill', 'fillRect'].includes(c.op) && c.style === getTheme().bomb[key]).length;

for (const theme of ['dark', 'light']) {
  test(`${theme}: 설치된 폭탄은 몸통과 빨간 불이 보이고, 터진 뒤에는 없다`, () => {
    setTheme(theme);
    const w = W();
    expect(count(w, 'body')).toBeGreaterThan(0);
    const lit = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31].map((t) => { w.tick = t; return count(w, 'led'); });
    expect(lit).toContain(0); expect(lit.some((n) => n > 0)).toBe(true);           // blinking
    w.bombs[0].armed = false;
    expect(count(w, 'body')).toBe(0);
  });
}

test('dark 테마의 캄캄한 층에서는 깜박이는 빨간 불만 보인다', () => {
  setTheme('dark');
  const w = W(); w.floors[1].darkTicks = 60;
  expect(count(w, 'body')).toBe(0);
  const lit = [0, 4, 8, 12, 16, 20, 24, 28].map((t) => { w.tick = t; return count(w, 'led'); });
  expect(lit.some((n) => n > 0)).toBe(true);
});

test('폭발: 불꽃·먼지·화면 흔들림', () => {
  const fx = createFx(), w = W();
  w.events = [{ type: 'bombBlast', floor: 1, col: 8 }];
  fx.ingest(w);
  expect(fx.items.filter((i) => i.kind === 'spark').length).toBeGreaterThan(8);
  expect(fx.items.some((i) => i.kind === 'dust')).toBe(true);
  expect(fx.shake).toBeGreaterThan(0);
});
