import { test, expect } from 'vitest';
import { INTRO_TICKS, INTRO_PARTS, createIntro, introPart, tapVisible, logoLight, shouldAutoIntro, markIntroSeen } from '../../src/game/intro.js';
import { createScenes } from '../../src/game/scenes.js';
import { INTRO_ENTRY, SETTINGS_ENTRY, inIntroEntry, inEntry } from '../../src/game/settingsScreen.js';
import { CONTROLS_TOP } from '../../src/input/layout.js';

const run = (intro, n) => { for (let i = 0; i < n; i++) intro.update(); };

test('인트로 길이는 600틱(60Hz에서 10초), 장면 경계는 180틱·360틱(3초·6초)', () => {
  expect(INTRO_TICKS).toBe(600);
  expect(INTRO_PARTS).toEqual([{ name: 'city', from: 0, to: 180 }, { name: 'roof', from: 180, to: 360 }, { name: 'logo', from: 360, to: 600 }]);
});

test('틱마다 한 칸씩 진행: city → roof → logo, 장면 안 진행률 0..1', () => {
  const it = createIntro();
  expect(it.tick).toBe(0);
  expect(introPart(0)).toEqual({ name: 'city', t: 0 });
  run(it, 90); expect(it.tick).toBe(90); expect(introPart(it.tick)).toEqual({ name: 'city', t: 0.5 });
  run(it, 90); expect(introPart(it.tick).name).toBe('roof');
  run(it, 180); expect(introPart(it.tick)).toEqual({ name: 'logo', t: 0 });
  expect(introPart(599).name).toBe('logo');
  expect(introPart(9999)).toEqual({ name: 'logo', t: 1 });
});

test('600틱이 지나면 저절로 끝나고(결과 end) 더 진행하지 않는다, onDone은 한 번만', () => {
  const done = [];
  const it = createIntro({ onDone: (r) => done.push(r) });
  run(it, 599); expect(it.done).toBe(false); expect(done).toEqual([]);
  run(it, 1); expect(it.done).toBe(true); expect(it.result).toBe('end');
  run(it, 50); expect(it.tick).toBe(600);
  expect(done).toEqual(['end']);
});

test('터치: 1·2장면(6초 전)에서는 건너뛰기(skip) → 바로 끝', () => {
  const done = [];
  const it = createIntro({ onDone: (r) => done.push(r) });
  run(it, 10);
  expect(it.tap()).toBe('skip');
  expect(it.done).toBe(true);
  expect(done).toEqual(['skip']);
  run(it, 10); expect(it.tick).toBe(10);           // a finished intro no longer advances
  expect(it.tap()).toBe(null);                     // second tap does nothing
  expect(done).toEqual(['skip']);
});

test('터치: 로고 장면(TAP TO START)에서는 시작(start)', () => {
  const it = createIntro();
  run(it, 359); expect(it.tap()).toBe('skip');
  const it2 = createIntro();
  run(it2, 360); expect(it2.tap()).toBe('start');
});

test('TAP TO START는 로고 장면에서만, 30틱마다 깜빡인다', () => {
  expect(tapVisible(100)).toBe(false);
  expect(tapVisible(359)).toBe(false);
  expect(tapVisible(360)).toBe(true);
  expect(tapVisible(389)).toBe(true);
  expect(tapVisible(390)).toBe(false);
  expect(tapVisible(420)).toBe(true);
});

test('로고 네온: 로고 장면 전에는 꺼짐(0), 켜지는 동안 깜빡이다가 1초 안에 완전히 켜짐(1), 틱만으로 정해짐', () => {
  expect(logoLight(0)).toBe(0);
  expect(logoLight(359)).toBe(0);
  const flicker = [];
  for (let k = 360; k < 420; k++) { const v = logoLight(k); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); flicker.push(v); }
  expect(flicker.some((v) => v === 0)).toBe(true);     // it flickers off at least once
  expect(flicker.some((v) => v > 0)).toBe(true);
  for (let k = 420; k < 600; k++) expect(logoLight(k)).toBe(1);
  expect(logoLight(377)).toBe(logoLight(377));
});

test('처음 실행할 때만 자동: introSeen이 없고 ?play·?record가 아닐 때', () => {
  expect(shouldAutoIntro({}, '')).toBe(true);
  expect(shouldAutoIntro({ introSeen: true }, '')).toBe(false);
  expect(shouldAutoIntro({}, '?play=1')).toBe(false);
  expect(shouldAutoIntro({}, '?record=1&bot=1')).toBe(false);
  expect(markIntroSeen({ muted: true })).toEqual({ muted: true, introSeen: true });
});

test('장면 흐름: title ⇄ intro, intro → play(시작), 다른 곳에서는 intro로 못 감', () => {
  const s = createScenes();
  s.go('intro'); expect(s.current).toBe('intro');
  s.go('title'); expect(s.current).toBe('title');
  s.go('intro'); s.go('play'); expect(s.current).toBe('play');
  expect(() => s.go('intro')).toThrow();
});

test('타이틀의 "인트로 보기" 버튼: 설정 버튼 아래, 게임 영역 안, 겹치지 않음', () => {
  const r = INTRO_ENTRY;
  expect(inIntroEntry(r.x + r.w / 2, r.y + r.h / 2)).toBe(true);
  expect(inEntry(r.x + r.w / 2, r.y + r.h / 2)).toBe(false);
  expect(inIntroEntry(SETTINGS_ENTRY.x + 5, SETTINGS_ENTRY.y + 5)).toBe(false);
  expect(r.y).toBeGreaterThan(SETTINGS_ENTRY.y + SETTINGS_ENTRY.h);
  expect(r.y + r.h).toBeLessThan(CONTROLS_TOP);
});
