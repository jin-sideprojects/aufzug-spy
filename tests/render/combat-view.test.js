import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { drawWorld } from '../../src/render/view.js';
import { drawStickman, ACTIONS } from '../../src/render/stickman.js';
import { THEMES, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
const styles = (calls) => new Set(calls.filter((c) => ['fill', 'fillRect', 'stroke'].includes(c.op)).map((c) => c.style));
const scene = (mut) => { const w = createWorld(mini, 1); Object.assign(w.player, { floor: 1, x: 150 }); mut(w); return recordCalls((g) => drawWorld(g, w, { y: 1 })); };

for (const theme of ['dark', 'light']) {
  test(`${theme}: 적은 검은 양복 차림으로 그려진다`, () => {
    setTheme(theme);
    const s = styles(scene((w) => { createEnemy(w, { floor: 1, x: 600 }).state = 'walk'; }));
    expect(s.has(THEMES[theme].enemy.suit)).toBe(true);
  });

  test(`${theme}: 총알이 보인다(플레이어/적 색 구분)`, () => {
    setTheme(theme);
    const s = styles(scene((w) => { w.bullets.push({ floor: 1, x: 300, vx: 900, owner: 'player', high: true }, { floor: 1, x: 700, vx: -900, owner: 'enemy', high: false }); }));
    expect(s.has(THEMES[theme].bullet.player)).toBe(true);
    expect(s.has(THEMES[theme].bullet.enemy)).toBe(true);
  });

  test(`${theme}: 탈락은 회색(0.2초) → 회색 블록`, () => {
    setTheme(theme);
    const grey = styles(scene((w) => { Object.assign(w.player, { state: 'dead', deadT: 5 }); }));
    expect(grey.has(THEMES[theme].dead.tint)).toBe(true);
    const blocks = scene((w) => { Object.assign(w.player, { state: 'dead', deadT: 20 }); });
    expect([...styles(blocks)].some((c) => THEMES[theme].dead.blocks.includes(c))).toBe(true);
    expect(styles(blocks).has(THEMES[theme].dead.tint)).toBe(false);
  });
}

test('dark: 꺼진 층에서는 총알이 보이지 않는다(총구 불빛만)', () => {
  setTheme('dark');
  const s = styles(scene((w) => { w.floors[1].darkTicks = 50; w.bullets.push({ floor: 1, x: 300, vx: 900, owner: 'player', high: true }); }));
  expect(s.has(THEMES.dark.bullet.player)).toBe(false);
});

test('낮게 쏘는 자세(shootLow)는 엎드린 채 총을 든다', () => {
  expect(ACTIONS).not.toContain('shootLow');          // extra action, the core seven stay
  const low = recordCalls((g) => drawStickman(g, { action: 'shootLow', phase: 0, facing: 1 }, { x: 0, y: 0, scale: 1 }));
  const high = recordCalls((g) => drawStickman(g, { action: 'shoot', phase: 0, facing: 1 }, { x: 0, y: 0, scale: 1 }));
  const topY = (calls) => Math.min(...calls.filter((c) => c.world && Number.isFinite(c.world[1])).map((c) => c.world[1]));
  expect(topY(low)).toBeGreaterThan(topY(high) + 30);  // crouched: the figure's top is clearly lower
});
