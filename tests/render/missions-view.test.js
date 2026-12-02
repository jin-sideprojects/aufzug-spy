import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld, drawScene, missionLabel } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const withHidden = { ...mini, doors: [...mini.doors, { floor: 1, col: 7, kind: 'hidden' }] };
const ALL = [{ type: 'seal', count: 1 }, { type: 'hidden' }, { type: 'noHit', allow: 2 }, { type: 'time', seconds: 120 }];
const W = (missions = ALL) => { const w = createWorld({ ...withHidden, missions }, 1); w.spawnT = 1e9; w.player.floor = 1; return w; };
const texts = (calls) => calls.filter((c) => c.op === 'fillText');

test('임무 라벨: SEAL 0/1, HIDDEN DOOR, HITS 0/2 (allow 0이면 NO HIT), EXIT BY 2:00', () => {
  const w = W();
  expect(w.missions.map(missionLabel)).toEqual([`${t('mission.seal')} 0/1`, t('mission.hidden'), `${t('mission.hits')} 0/2`, `${t('mission.time')} 2:00`]);
  expect(missionLabel({ type: 'noHit', allow: 0, progress: 0 })).toBe(t('mission.noHit'));
  expect(missionLabel({ type: 'seal', doors: [{ floor: 5, col: 0 }], progress: 0, target: 1 })).toBe(`${t('mission.seal')} F5 0/1`);
});

for (const theme of ['dark', 'light']) {
  test(`${theme}: HUD 아래 임무 칩 — 진행 중 흰색, 달성 초록 ✓, 실패 빨강`, () => {
    setTheme(theme); const T = getTheme();
    const w = W();
    w.missions[0].state = 'done'; w.missions[0].progress = 1;
    w.missions[2].state = 'failed';
    const tx = texts(recordCalls((g) => drawWorld(g, w, { y: 1 })));
    const chip = (s) => tx.find((c) => String(c.args[0]).includes(s));
    expect(chip(t('mission.seal')).args[0]).toMatch(/^✓ /);
    expect(chip(t('mission.seal')).style).toBe(T.mission.done);
    expect(chip(t('mission.hits')).style).toBe(T.mission.failed);
    expect(chip(t('mission.hidden')).style).toBe(T.mission.pending);
  });
}

test('임무가 없으면 칩을 그리지 않는다', () => {
  const tx = texts(recordCalls((g) => drawWorld(g, W([]), { y: 1 }))).map((c) => String(c.args[0]));
  expect(tx.some((s) => s.includes(t('mission.seal')) || s.includes(t('mission.time')))).toBe(false);
});

test('출구: 문서를 다 모아도 임무가 남으면 잠긴 색, 다 되면 초록', () => {
  const T = getTheme(), w = W([{ type: 'seal', count: 1 }]);
  w.player.floor = 0; w.docs.collected = w.docs.total;
  const fills = () => recordCalls((g) => drawWorld(g, w, { y: 0 })).filter((c) => c.op === 'fillRect').map((c) => c.style);
  expect(fills()).toContain(T.exit.locked);
  expect(fills()).not.toContain(T.exit.fill);
  w.doors.find((d) => d.kind === 'blue').sealed = true; w.missions[0].state = 'done';
  expect(fills()).toContain(T.exit.fill);
});

test('실패 화면에 실패한 임무를 적는다', () => {
  const w = W(); w.missions[3].state = 'failed';
  const tx = texts(recordCalls((g) => drawScene(g, 'fail', w))).map((c) => String(c.args[0]));
  expect(tx).toContain(`${t('mission.failed')} ${t('mission.time')} 2:00`);
});
