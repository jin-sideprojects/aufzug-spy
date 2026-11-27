import { test, expect } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld, GAME_H } from '../../src/render/view.js';
import { getTheme } from '../../src/render/theme.js';
import { COL_PX, FLOOR_PX } from '../../src/sim/constants.js';

test('F1: 통로는 다니는 층 범위에만 그려진다', () => {
  const def = { ...mini, shafts: [{ ...mini.shafts[0], minFloor: 1, maxFloor: 2, startFloor: 2 }] };
  const w = createWorld(def, 1); w.player.floor = 1;
  const T = getTheme();
  const calls = recordCalls((g) => drawWorld(g, w, { y: 1 }));
  const shaftRects = calls.filter((c) => c.op === 'fillRect' && c.style === T.shaft && c.args[0] === 5 * COL_PX + 2);
  // camera on floor 1 → floor 1's line sits at the anchor (44% of the game area); floor 0's band is the next FLOOR_PX below
  const floor1Line = GAME_H * 0.44;
  expect(shaftRects.some((c) => c.world[1] < floor1Line)).toBe(true);            // drawn on floors 1-2
  expect(shaftRects.some((c) => c.world[1] > floor1Line + 20 && c.world[1] < floor1Line + FLOOR_PX)).toBe(false); // not on floor 0
});
