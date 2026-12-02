import { test, expect, afterEach } from 'vitest';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { loadStage } from '../../src/game/stages.js';
import { drawWorld, hintSpots, HINT_TICKS } from '../../src/render/view.js';
import { HINT_BUBBLE } from '../../src/render/ui.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
// stage01: spawn floor 14 col 0, shaft A (manual, col 2) serves 8-14; floor 13: lamp col 8, bomb col 4
const W = (stage = 'stage01') => { const w = createWorld(loadStage(stage, 'normal'), 1); w.spawnT = 1e9; return w; };
const cam = (w) => ({ y: w.player.floor });
const bubbles = (w) => recordCalls((g) => drawWorld(g, w, cam(w))).filter((c) => c.op === 'stroke' && c.style === getTheme().hint.edge).length;

test('시작하자마자: 통로 앞이면 ▲▼ 호출 힌트', () => {
  const w = W();
  expect(hintSpots(w).map((h) => h.kind)).toEqual(['call']);
});

test('전등이 있는 층: 점프 사격 힌트, 폭탄 앞: 점프 넘기 힌트', () => {
  const w = W(); Object.assign(w.player, { floor: 13, x: 225 + 63 });
  const kinds = hintSpots(w).map((h) => h.kind).sort();
  expect(kinds).toEqual(['bomb', 'call', 'lamp']);
  w.lights.find((l) => l.floor === 13).state = 'broken';
  w.bombs.find((b) => b.floor === 13).armed = false;
  expect(hintSpots(w).map((h) => h.kind)).toEqual(['call']);
});

test('stage01 첫 구간에만(HINT_TICKS 뒤나 다른 스테이지에서는 없음), 엘리베이터 안에서는 호출 힌트 없음', () => {
  const w = W(); w.tick = HINT_TICKS;
  expect(hintSpots(w)).toEqual([]);
  expect(hintSpots(W('stage02'))).toEqual([]);
  const r = W(); Object.assign(r.player, { state: 'ride', ridingShaft: 'A' });
  expect(hintSpots(r).some((h) => h.kind === 'call')).toBe(false);
});

for (const theme of ['dark', 'light']) {
  test(`${theme}: 힌트 말풍선은 작고, HUD·임무 칩 아래, 화면 안`, () => {
    setTheme(theme);
    const w = W(); Object.assign(w.player, { floor: 13, x: 288 });
    expect(bubbles(w)).toBe(3);
    for (const h of hintSpots(w)) {
      const y = 1440 * 0.44 + (w.player.floor - h.floor) * 320 - h.up;
      expect(y - HINT_BUBBLE.h / 2).toBeGreaterThanOrEqual(170);
      expect(h.x - HINT_BUBBLE.w / 2).toBeGreaterThanOrEqual(0);
      expect(h.x + HINT_BUBBLE.w / 2).toBeLessThanOrEqual(1080);
    }
    expect(HINT_BUBBLE.w * HINT_BUBBLE.h).toBeLessThanOrEqual(140 * 90);
    w.tick = HINT_TICKS; expect(bubbles(w)).toBe(0);
  });
}
