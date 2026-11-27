import { test, expect } from 'vitest';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { loadStage } from '../../src/game/stages.js';
import { drawScene, stageNumber } from '../../src/render/view.js';
import { t } from '../../src/i18n/index.js';

const texts = (calls) => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));
const screen = (stage, scene) => texts(recordCalls((g) => drawScene(g, scene, createWorld(loadStage(stage), 1))));

test('stageNumber: stage03 → 3, proto → null', () => {
  expect(stageNumber('stage03')).toBe(3);
  expect(stageNumber('stage10')).toBe(10);
  expect(stageNumber('proto')).toBe(null);
});

test('타이틀과 결과 화면에 STAGE n', () => {
  expect(screen('stage04', 'title')).toContain(`${t('hud.stage')} 4`);
  expect(screen('stage04', 'fail')).toContain(`${t('hud.stage')} 4`);
});

test('클리어: 다음 스테이지가 있으면 다음 스테이지 안내, 10스테이지는 전부 클리어', () => {
  const mid = screen('stage09', 'clear');
  expect(mid).toContain(t('clear.next'));
  expect(mid).not.toContain(t('clear.final'));
  const last = screen('stage10', 'clear');
  expect(last).toContain(t('clear.final'));
  expect(last).toContain(t('result.again'));
  expect(screen('stage09', 'fail')).toContain(t('result.again'));    // failing never skips ahead
});
