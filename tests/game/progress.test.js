import { test, expect } from 'vitest';
import { defaultProgress, normalizeProgress, loadProgress, saveProgress, recordStageClear, recordLastPlayed, resumeLevel, stageNumToName } from '../../src/game/progress.js';
import { parseDevQuery } from '../../src/game/devQuery.js';

function fakeStore() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
}

test('progress: 클리어·최고점수·최고기록·해금·마지막 레벨을 저장하고 복원한다', () => {
  const store = fakeStore();
  expect(loadProgress(store)).toEqual(defaultProgress());

  let p = recordStageClear(defaultProgress(), 1, { score: 1200, timeLeft: 210, allMissions: true });
  p = recordStageClear(p, 1, { score: 800, timeLeft: 180, allMissions: false }); // lower score does not overwrite best
  p = recordStageClear(p, 2, { score: 1600, timeLeft: 240, allMissions: false });
  p = recordLastPlayed(p, 3);
  saveProgress(p, store);

  const loaded = loadProgress(store);
  expect(loaded.cleared).toEqual([1, 2]);
  expect(loaded.missions).toEqual([1]);
  expect(loaded.bestScores).toEqual({ 1: 1200, 2: 1600 });
  expect(loaded.bestTimes).toEqual({ 1: 210, 2: 240 });
  expect(loaded.highestUnlockedLevel).toBe(3);
  expect(loaded.lastPlayedLevel).toBe(3);
  expect(resumeLevel(loaded)).toBe(3);
  expect(stageNumToName(resumeLevel(loaded))).toBe('stage03');
});

test('progress: 깨진 JSON/음수/해금 초과 lastPlayed는 안전하게 정규화한다', () => {
  const broken = { getItem: () => '{not-json', setItem: () => {} };
  expect(loadProgress(broken)).toEqual(defaultProgress());
  const norm = normalizeProgress({ cleared: [2, 2, -1], highestUnlockedLevel: 2, lastPlayedLevel: 99, bestScores: { 2: 500, bad: 10 } });
  expect(norm.cleared).toEqual([2]);
  expect(norm.highestUnlockedLevel).toBe(3);
  expect(norm.bestScores).toEqual({ 2: 500 });
  expect(resumeLevel(norm)).toBe(3);
});

test('devQuery: ?stage= / ?level= 지정 시 hasExplicitStage=true, 없으면 false(이어하기 허용)', () => {
  expect(parseDevQuery('').hasExplicitStage).toBe(false);
  expect(parseDevQuery('?stage=stage05').hasExplicitStage).toBe(true);
  expect(parseDevQuery('?level=12').hasExplicitStage).toBe(true);
  expect(parseDevQuery('?seed=7').hasExplicitStage).toBe(false);
});
