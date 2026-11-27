import { test, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import mini from '../fixtures/mini.json';
import stage01 from '../../stages/stage01.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld } from '../../src/render/view.js';
import { THEMES, STAGE_THEMES, STAGE_PALETTES, setTheme, setStage, getTheme, getStage, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => { setTheme(DEFAULT_THEME); setStage('office'); });
const keysDeep = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keysDeep(v, `${p}${k}.`) : [`${p}${k}`]));

test('스테이지 테마 6종', () => { expect(STAGE_THEMES).toEqual(['office', 'hotel', 'broadcast', 'bank', 'lab', 'hq']); });

test('각 테마는 dark/light 둘 다 있고, 바꾸는 색은 기본 테마에 있는 키만(구조 유지)', () => {
  const base = new Set(keysDeep(THEMES.dark));
  for (const s of STAGE_THEMES) for (const mode of ['dark', 'light']) {
    const o = STAGE_PALETTES[s][mode];
    expect(o, `${s}.${mode}`).toBeTruthy();
    for (const k of keysDeep(o)) expect(base.has(k), `${s}.${mode}.${k}`).toBe(true);
  }
});

test('게임 규칙에 중요한 색(문, 적, 총알, 출구, 어두운 층)은 테마가 바꾸지 않는다', () => {
  for (const s of STAGE_THEMES) for (const mode of ['dark', 'light']) {
    const ks = keysDeep(STAGE_PALETTES[s][mode]);
    for (const k of ks) expect(/^(door\.(red|blue)|enemy|bullet|exit|darkFloor|call|dead)/.test(k), `${s}.${mode}.${k}`).toBe(false);
  }
});

test('setStage는 getTheme의 벽 색을 바꾸고, 모르는 이름은 무시', () => {
  setStage('hotel');
  expect(getStage()).toBe('hotel');
  expect(getTheme().wallA).toBe(STAGE_PALETTES.hotel.dark.wallA);
  setStage('nope'); expect(getStage()).toBe('hotel');
  setTheme('light'); expect(getTheme().wallA).toBe(STAGE_PALETTES.hotel.light.wallA);
});

for (const s of ['office', 'hotel', 'broadcast', 'bank', 'lab', 'hq']) {
  test(`${s}: 벽 색과 소품 색이 그려지고, 창밖 야경 창문이 있다`, () => {
    setStage(s);
    const T = getTheme();
    const w = createWorld({ ...mini, floors: 3 }, 1); w.player.floor = 1;
    const calls = recordCalls((g) => drawWorld(g, w, { y: 1 }));
    const used = new Set(calls.filter((c) => ['fillRect', 'fill', 'stroke'].includes(c.op)).map((c) => c.style));
    expect(used.has(T.wallA) || used.has(T.wallB)).toBe(true);
    expect([T.prop.a, T.prop.b, T.prop.c].some((c) => used.has(c))).toBe(true);
    expect(used.has(T.city.lit) || used.has(T.city.far)).toBe(true);
  });
}

test('창밖 야경은 카메라보다 느리게 움직인다(시차)', () => {
  const w = createWorld({ ...mini, floors: 3 }, 1); w.player.floor = 1;
  const far = (camY) => recordCalls((g) => drawWorld(g, w, { y: camY })).filter((c) => c.op === 'fillRect' && c.style === getTheme().city.far).map((c) => c.world[1]);
  const a = far(1), b = far(1.5);
  expect(a.length).toBeGreaterThan(0);
  const floorShift = 0.5 * 320, skyShift = Math.abs(Math.min(...b) - Math.min(...a));
  expect(skyShift).toBeGreaterThan(0);
  expect(skyShift).toBeLessThan(floorShift);
});

test('stage01은 office 테마', () => { expect(stage01.theme).toBe('office'); });

test('scenery.js에도 색 값을 직접 쓰지 않는다', () => {
  expect(readFileSync('src/render/scenery.js', 'utf8').match(/['"`]#[0-9a-fA-F]{3,8}['"`]|rgba?\(/g)).toBe(null);
});
