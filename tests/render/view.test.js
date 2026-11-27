import { test, expect } from 'vitest';
import { loadStage } from '../../src/game/stages.js';
const stage01 = loadStage('stage01');
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { drawWorld, drawControls, createCamera, updateCamera } from '../../src/render/view.js';
import { BUTTON_LAYOUT } from '../../src/input/layout.js';

test('drawWorld/drawControls는 여러 상태에서 오류 없이 그리고 월드를 바꾸지 않는다', () => {
  const w = createWorld(stage01, 1), cam = createCamera(w);
  const cmds = [0, BTN.RIGHT, BTN.RIGHT | BTN.JUMP, BTN.DOWN, BTN.LEFT];
  for (let i = 0; i < 400; i++) {
    step(w, cmds[(i >> 4) % cmds.length]);
    if (i % 25 === 0) {
      const before = JSON.stringify(w);
      updateCamera(cam, w, 1 / 60);
      const calls = recordCalls((g) => { drawWorld(g, w, cam); drawControls(g, BUTTON_LAYOUT, (n) => n === 'UP'); });
      expect(calls.length).toBeGreaterThan(50);
      expect(JSON.stringify(w)).toBe(before);
    }
  }
});

test('카메라는 플레이어 층으로 부드럽게 다가간다', () => {
  const w = createWorld(stage01, 1), cam = { y: 0 };
  updateCamera(cam, w, 1 / 60);
  expect(cam.y).toBeGreaterThan(0);
  expect(cam.y).toBeLessThan(w.player.floor);
  for (let i = 0; i < 600; i++) updateCamera(cam, w, 1 / 60);
  expect(cam.y).toBe(w.player.floor);
});

test('버튼 배치는 아래 25% 안, 화면 밖으로 나가지 않고 서로 겹치지 않는다', () => {
  const bs = Object.values(BUTTON_LAYOUT);
  for (const b of bs) { expect(b.x - b.r).toBeGreaterThanOrEqual(0); expect(b.x + b.r).toBeLessThanOrEqual(1080); expect(b.y - b.r).toBeGreaterThanOrEqual(1440); expect(b.y + b.r).toBeLessThanOrEqual(1920); }
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) expect(Math.hypot(bs[i].x - bs[j].x, bs[i].y - bs[j].y)).toBeGreaterThanOrEqual(bs[i].r + bs[j].r);
});
