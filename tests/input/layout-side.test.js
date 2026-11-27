import { test, expect } from 'vitest';
import { BUTTON_LAYOUT, buttonLayout, CONTROLS_TOP } from '../../src/input/layout.js';
import { createViewport } from '../../src/input/viewport.js';
import { SETTINGS_LAYOUT, applySettingsAction, DEFAULT_SETTINGS, settingsHit } from '../../src/game/settingsScreen.js';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawScene } from '../../src/render/view.js';
import { t } from '../../src/i18n/index.js';

const MOVE = ['LEFT', 'RIGHT', 'UP', 'DOWN'], ACT = ['FIRE', 'JUMP'];

test('기본(left)은 지금 배치 그대로', () => { expect(buttonLayout('left')).toEqual(BUTTON_LAYOUT); expect(DEFAULT_SETTINGS.controlsSide).toBe('left'); });

test('"이동 패드 오른쪽": 이동은 오른쪽, 쏘기·점프는 왼쪽(좌우 거울)', () => {
  const r = buttonLayout('right');
  for (const k of MOVE) expect(r[k].x).toBeGreaterThan(540);
  for (const k of ['UP', 'DOWN', ...ACT]) expect(r[k].x).toBe(1080 - BUTTON_LAYOUT[k].x);
  expect([r.LEFT.x, r.RIGHT.x].sort()).toEqual([1080 - BUTTON_LAYOUT.RIGHT.x, 1080 - BUTTON_LAYOUT.LEFT.x].sort());   // mirrored, ◀▶ swapped
  for (const k of ACT) expect(r[k].x).toBeLessThan(540);
  expect(r.LEFT.x).toBeLessThan(r.RIGHT.x);     // ◀ stays left of ▶ after mirroring
});

for (const side of ['left', 'right']) {
  test(`${side}: 버튼이 아래 25% 안, 화면 안, 서로 겹치지 않음`, () => {
    const bs = Object.values(buttonLayout(side));
    for (const b of bs) { expect(b.x - b.r).toBeGreaterThanOrEqual(0); expect(b.x + b.r).toBeLessThanOrEqual(1080); expect(b.y - b.r).toBeGreaterThanOrEqual(CONTROLS_TOP); expect(b.y + b.r).toBeLessThanOrEqual(1920); }
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) expect(Math.hypot(bs[i].x - bs[j].x, bs[i].y - bs[j].y)).toBeGreaterThanOrEqual(bs[i].r + bs[j].r);
  });
  test(`${side}: safe area(홈 표시줄·노치) 안`, () => {
    for (const [w, h, ins] of [[390, 844, { top: 47, bottom: 34 }], [2400, 1080, { left: 48, right: 48, bottom: 24 }]]) {
      const v = createViewport(w, h, ins);
      for (const b of Object.values(buttonLayout(side))) {
        const lo = v.toScreen(b.x - b.r, b.y + b.r), hi = v.toScreen(b.x + b.r, b.y - b.r);
        expect(lo.x).toBeGreaterThanOrEqual((ins.left || 0) - 1e-9); expect(hi.x).toBeLessThanOrEqual(w - (ins.right || 0) + 1e-9);
        expect(lo.y).toBeLessThanOrEqual(h - (ins.bottom || 0) + 1e-9);
      }
    }
  });
}

test('설정: 조작 배치 버튼으로 left ↔ right, 설정 화면에 표시', () => {
  let s = { ...DEFAULT_SETTINGS };
  s = applySettingsAction(s, 'controlsSide'); expect(s.controlsSide).toBe('right');
  s = applySettingsAction(s, 'controlsSide'); expect(s.controlsSide).toBe('left');
  const r = SETTINGS_LAYOUT.controlsSide;
  expect(settingsHit(r.x + r.w / 2, r.y + r.h / 2)).toBe('controlsSide');
  for (const b of Object.values(SETTINGS_LAYOUT)) expect(b.y + b.h).toBeLessThanOrEqual(1440);
  const texts = recordCalls((g) => drawScene(g, 'settings', createWorld(mini, 1), { controlsSide: 'right' })).filter((c) => c.op === 'fillText').map((c) => c.args[0]);
  expect(texts).toContain(`${t('settings.controls')}: ${t('settings.controlsRight')}`);
});
