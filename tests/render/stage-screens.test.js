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

test('클리어: 다음 스테이지가 있으면 다음 스테이지 안내, 20스테이지 뒤에도 무한(21+) 이어짐', () => {
  const mid = screen('stage10', 'clear');
  expect(mid).toContain(t('clear.next'));
  expect(mid).not.toContain(t('clear.final'));
  const s20 = screen('stage20', 'clear');
  expect(s20).toContain(t('clear.next'));
  expect(screen('stage19', 'fail')).toContain(t('result.again'));    // failing never skips ahead
});

test('승급(promotion) 씬: 3단계 타임라인(장비·포즈·배지 스탬프)과 반투명 백드롭·커스터마이징 버튼이 표시된다', () => {
  const calls = recordCalls((g) => drawScene(g, 'promotion', createWorld(loadStage('stage10'), 1), { nextRank: 2 }, 2500));
  const tx = texts(calls);
  expect(tx).toContain(t('promo.title'));
  expect(tx).toContain('LV.1 → LV.2');
  expect(tx).toContain(`${t('promo.agent')}2`);
  expect(tx).toContain(`${t('promo.gear')}: ${t('promo.gear.2')}`);
  expect(tx).toContain(t('promo.bonus'));
  expect(tx).toContain(`${t('promo.next')} 11`);
  expect(tx).toContain(t('promo.skip'));
  expect(tx).toContain(t('custom.entry'));
});
