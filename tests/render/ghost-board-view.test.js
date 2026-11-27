import { test, expect, afterEach } from 'vitest';
import { recordCalls, strokes } from '../helpers/fakeCtx.js';
import { drawStickman, GHOST_ALPHA } from '../../src/render/stickman.js';
import { drawLeaderboard, LEADERBOARD_LAYOUT } from '../../src/render/ui.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const pose = { action: 'walk', phase: 0.3, facing: 1 };

for (const theme of ['dark', 'light']) {
  test(`${theme}: 고스트 졸라맨 — 반투명 네온 단색, 주인공 옷 색 없음`, () => {
    setTheme(theme); const T = getTheme();
    const ghost = recordCalls((g) => drawStickman(g, pose, { x: 300, y: 600, scale: 1, role: 'ghost' }));
    const hero = recordCalls((g) => drawStickman(g, pose, { x: 300, y: 600, scale: 1, role: 'hero' }));
    const gs = strokes(ghost);
    expect(gs.length).toBeGreaterThan(3);
    expect(gs.every((s) => s.style === T.ghost.ink)).toBe(true);
    expect(gs.every((s) => s.alpha <= GHOST_ALPHA + 1e-9)).toBe(true);
    const ghostFills = ghost.filter((c) => c.op === 'fill').map((c) => c.style);
    expect(ghostFills).not.toContain(T.figure.outfit.color);
    expect(hero.filter((c) => c.op === 'fill').map((c) => c.style)).toContain(T.figure.outfit.color);
    expect(strokes(hero).some((s) => s.style === T.ghost.ink)).toBe(false);
    expect(ghost.some((c) => c.op === 'set' && c.args[0] === 'shadowColor' && c.args[1] === T.ghost.glow)).toBe(true);
  });

  test(`${theme}: 순위표 — 제목, 최대 10줄, 내 기록 강조와 YOU, 1~3위 메달, 이름은 칸 안으로`, () => {
    setTheme(theme); const T = getTheme();
    const rows = Array.from({ length: 12 }, (_, i) => ({ rank: i + 1, name: i === 4 ? 'A-very-long-player-name-from-Germany-Bundesland' : `Agent ${i + 1}`, time: 61 + i * 3, me: i === 4 }));
    const calls = recordCalls((g) => drawLeaderboard(g, T, { date: '2026-11-27', rows }));
    const tx = calls.filter((c) => c.op === 'fillText');
    const words = tx.map((c) => String(c.args[0]));
    expect(words).toContain(t('board.title'));
    expect(words).toContain(t('board.you'));
    expect(words.filter((w) => /^Agent /.test(w)).length).toBe(9);                 // 10 rows shown, one of them is mine
    expect(words).not.toContain('Agent 11');
    expect(calls.filter((c) => c.op === 'stroke' && c.style === T.ui.btnOnEdge).length).toBe(1);
    expect(calls.filter((c) => c.op === 'fill' && c.style === T.ui.badge).length).toBe(3);
    const nameCol = LEADERBOARD_LAYOUT.nameW;
    for (const c of tx.filter((x) => String(x.args[0]).startsWith('A-very'))) expect(c.args[3]).toBeLessThanOrEqual(nameCol);
    expect(calls.find((c) => c.op === 'fillRect' && c.style === T.ui.scrim).args).toEqual([0, 0, 1080, 1920]);
  });
}

test('내 기록이 10위 밖이면 마지막 줄에 따로 보여 준다', () => {
  const T = getTheme();
  const rows = Array.from({ length: 30 }, (_, i) => ({ rank: i + 1, name: `P${i + 1}`, time: 60 + i, me: i === 24 }));
  const words = recordCalls((g) => drawLeaderboard(g, T, { rows })).filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));
  expect(words).toContain('P25');
  expect(words).toContain('25');
  expect(words).not.toContain('P11');
});
