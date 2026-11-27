import { test, expect } from 'vitest';
import { SETTINGS_LAYOUT, settingsHit, applySettingsAction, DEFAULT_SETTINGS } from '../../src/game/settingsScreen.js';

test('설정 화면의 각 버튼 중심을 누르면 그 동작', () => {
  for (const [name, r] of Object.entries(SETTINGS_LAYOUT)) expect(settingsHit(r.x + r.w / 2, r.y + r.h / 2)).toBe(name);
  expect(settingsHit(5, 5)).toBe(null);
});

test('기울기 켜기/끄기, 민감도 0.5~2(0.25 단위), 기준 각도', () => {
  let s = { ...DEFAULT_SETTINGS };
  expect(s).toMatchObject({ tilt: false, tiltSensitivity: 1 });
  s = applySettingsAction(s, 'tiltToggle'); expect(s.tilt).toBe(true);
  s = applySettingsAction(s, 'sensUp'); expect(s.tiltSensitivity).toBe(1.25);
  for (let i = 0; i < 10; i++) s = applySettingsAction(s, 'sensUp');
  expect(s.tiltSensitivity).toBe(2);
  for (let i = 0; i < 10; i++) s = applySettingsAction(s, 'sensDown');
  expect(s.tiltSensitivity).toBe(0.5);
  expect(applySettingsAction(s, 'calibrate')).toEqual(s);   // calibration lives in the tilt reader, not in settings
});

test('난이도: 기본 쉬움, 누를 때마다 쉬움 → 중간 → 어려움 → 쉬움 (라이트 모드 항목은 없음)', () => {
  let s = { ...DEFAULT_SETTINGS };
  expect(s.difficulty).toBe('easy');
  expect(Object.keys(SETTINGS_LAYOUT)).not.toContain('theme');
  s = applySettingsAction(s, 'difficulty'); expect(s.difficulty).toBe('normal');
  s = applySettingsAction(s, 'difficulty'); expect(s.difficulty).toBe('hard');
  s = applySettingsAction(s, 'difficulty'); expect(s.difficulty).toBe('easy');
  expect(applySettingsAction({ ...s, difficulty: 'bogus' }, 'difficulty').difficulty).toBe('easy');
});

import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawScene, drawWorld } from '../../src/render/view.js';
import { t } from '../../src/i18n/index.js';

const texts = (calls) => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));

test('설정 화면: 제목, 기울기 켜짐/꺼짐, 민감도 값, 기준 각도, 난이도, 돌아가기(모두 en.json), 테마 항목 없음', () => {
  const w = createWorld(mini, 1);
  const off = texts(recordCalls((g) => drawScene(g, 'settings', w, { tilt: false, tiltSensitivity: 1.25, difficulty: 'easy' })));
  expect(off).toContain(t('settings.title'));
  expect(off).toContain(`${t('settings.tilt')}: ${t('settings.off')}`);
  expect(off).toContain(`${t('settings.sensitivity')} ×1.25`);
  expect(off).toContain(t('settings.calibrate'));
  expect(off).toContain(`${t('settings.difficulty')}: ${t('difficulty.easy')}`);
  expect(off.some((s) => s.startsWith(t('settings.theme')))).toBe(false);
  expect(off).toContain(t('settings.back'));
  const on = texts(recordCalls((g) => drawScene(g, 'settings', w, { tilt: true, tiltSensitivity: 1, difficulty: 'hard' })));
  expect(on).toContain(`${t('settings.tilt')}: ${t('settings.on')}`);
  expect(on).toContain(`${t('settings.difficulty')}: ${t('difficulty.hard')}`);
});

test('타이틀 화면에 설정 버튼', () => {
  const w = createWorld(mini, 1);
  expect(texts(recordCalls((g) => drawScene(g, 'title', w)))).toContain(t('title.settings'));
});

test('달리는 플레이어는 run 자세로 그려진다(걷기와 다름)', () => {
  const draw = (running) => { const w = createWorld(mini, 1); Object.assign(w.player, { state: 'walk', running, animPhase: 0.3 }); return recordCalls((g) => drawWorld(g, w, { y: 2 })).filter((c) => c.op === 'lineTo').map((c) => c.world); };
  expect(draw(true)).not.toEqual(draw(false));
});

test('센서 권한이 거부되면 설정 화면에 알림을 보여 준다(조용히 무시하지 않음)', () => {
  const w = createWorld(mini, 1);
  const shown = texts(recordCalls((g) => drawScene(g, 'settings', w, { tilt: false, tiltSensitivity: 1, tiltDenied: true })));
  expect(shown).toContain(t('settings.tiltDenied'));
  const normal = texts(recordCalls((g) => drawScene(g, 'settings', w, { tilt: false, tiltSensitivity: 1 })));
  expect(normal).not.toContain(t('settings.tiltDenied'));
});
