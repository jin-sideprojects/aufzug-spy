import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import stage01 from '../../stages/stage01.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld, step } from '../../src/sim/world.js';
import { loadStage } from '../../src/game/stages.js';
import { BTN } from '../../src/sim/input.js';
import { COL_PX } from '../../src/sim/constants.js';
import { drawWorld, ARROW_PLATE, callArrowSpot } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
const fills = (w, y = 1) => recordCalls((g) => drawWorld(g, w, { y })).filter((c) => c.op === 'fill').map((c) => c.style);
const count = (arr, s) => arr.filter((x) => x === s).length;
const W = (kind = 'manual') => { const w = createWorld({ ...mini, shafts: [{ ...mini.shafts[0], kind }] }, 1); w.spawnT = 1e9; return w; };

for (const theme of ['dark', 'light']) {
  test(`${theme}: 수동·화물 통로 층마다 ▲▼ 한 쌍(은은하게), 자동 통로에는 없음`, () => {
    setTheme(theme); const T = getTheme();
    for (const kind of ['manual', 'cargo']) expect(count(fills(W(kind)), T.call.arrowDim)).toBe(2 * 3);   // 3 floors visible, 2 arrows each
    expect(count(fills(W('auto')), T.call.arrowDim)).toBe(0);
  });
  test(`${theme}: 누른 방향만 밝게, 거절되면 빨갛게`, () => {
    setTheme(theme); const T = getTheme();
    const w = W(); Object.assign(w.elevators[0], { y: 0, vy: 0, doors: 'closed', parked: true }); w.player.x = 5 * COL_PX - 15;
    step(w, BTN.DOWN);
    let f = fills(w);
    expect(count(f, T.call.arrowLit)).toBe(1);
    expect(count(f, T.call.arrowDim)).toBe(5);
    const r = W(); Object.assign(r.elevators[0], { y: 0, vy: 0, doors: 'closed', parked: true, rider: 'enemy' }); r.player.x = 5 * COL_PX - 15;
    step(r, BTN.UP);
    f = fills(r);
    expect(f).toContain(T.call.refused);
    expect(count(f, T.call.arrowLit)).toBe(0);
  });
}

test('화살표 판은 호출 패널(층 숫자 칸)과 겹치지 않는다', () => {
  // call panel: 92 px tall starting 250 px above the floor → bottom 158 px above; plate top 150 px above
  expect(ARROW_PLATE.top).toBeLessThan(250 - 92);
  expect(ARROW_PLATE.top - ARROW_PLATE.h).toBeGreaterThan(0);
});

test('stage01~10: 화살표 판은 문·출구와 같은 칸에 놓이지 않는다(가능한 한)', () => {
  for (let n = 1; n <= 10; n++) {
    const def = loadStage(`stage${String(n).padStart(2, '0')}`), w = createWorld(def, 1);
    for (const s of def.shafts.filter((s) => s.kind !== 'auto')) for (let f = s.minFloor; f <= s.maxFloor; f++) {
      const { side } = callArrowSpot(w, s, f), col = s.col + side;
      const both = [s.col - 1, s.col + 1].every((c) => def.doors.some((d) => d.floor === f && d.col === c) || def.shafts.some((x) => x.col === c) || c < 0 || c > 11);
      if (!both) expect(def.doors.some((d) => d.floor === f && d.col === col), `${def.id} ${s.id} f${f}`).toBe(false);
    }
  }
  expect(stage01.id).toBe('stage01');
});
