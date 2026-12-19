import { test, expect, afterEach } from 'vitest';
import { recordCalls } from '../helpers/fakeCtx.js';
import { STAGE_SELECT_LAYOUT, drawStageSelect, stageSelectHit, stageSelectModel } from '../../src/render/ui.js';
import { getTheme, setTheme, DEFAULT_THEME, stageAccent, STAGE_THEMES } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const texts = (calls) => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));

test('모델: 페이지 0(1~10)·페이지 1(11~20)·페이지 2(21+ 무한), 무료 1~3, 구매 전 4+ 잠김, 진행 기록 반영', () => {
  const m = stageSelectModel({ cleared: [1, 2], missions: [2] }, { unlocked: false, selected: 3, page: 0 });
  expect(m.stages.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(m.stages.map((s) => s.theme)).toEqual(['office', 'office', 'hotel', 'hotel', 'broadcast', 'broadcast', 'bank', 'bank', 'lab', 'hq']);
  expect(m.stages.map((s) => s.free)).toEqual([true, true, true, false, false, false, false, false, false, false]);
  expect(m.stages.map((s) => s.locked)).toEqual([false, false, false, true, true, true, true, true, true, true]);
  expect(m.stages[0]).toMatchObject({ cleared: true, missions: false });
  expect(m.stages[1]).toMatchObject({ cleared: true, missions: true });
  expect(stageSelectModel({}, { unlocked: true, page: 1 }).stages.map((s) => s.n)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  expect(stageSelectModel({}, { unlocked: true, page: 2, seed: 5 }).stages.map((s) => s.n)).toEqual([21, 22, 23, 24, 25, 26, 27, 28, 29, 30]);
  expect(m.selected).toBe(3);
});

test('카드 10장 + 티어 탭 3개 + 페이지 버튼: 화면 안, 서로 겹치지 않음; 아래에 데일리 카드·뒤로 버튼', () => {
  const { tabs, cards, prevPage, nextPage, daily, back } = STAGE_SELECT_LAYOUT;
  expect(tabs.length).toBe(3);
  expect(cards.length).toBe(10);
  const all = [...tabs, ...cards, prevPage, nextPage, daily, back];
  for (const r of all) { expect(r.x).toBeGreaterThanOrEqual(16); expect(r.x + r.w).toBeLessThanOrEqual(1064); expect(r.y).toBeGreaterThanOrEqual(0); expect(r.y + r.h).toBeLessThanOrEqual(1920); }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${i}/${j}`).toBe(true);
  }
  for (let ti = 0; ti < 3; ti++) { const r = tabs[ti]; expect(stageSelectHit(r.x + r.w / 2, r.y + r.h / 2)).toBe(`tab${ti}`); }
  for (let n = 1; n <= 10; n++) { const r = cards[n - 1]; expect(stageSelectHit(r.x + r.w / 2, r.y + r.h / 2, 0)).toBe(n); expect(stageSelectHit(r.x + r.w / 2, r.y + r.h / 2, 2)).toBe(20 + n); }
  expect(stageSelectHit(prevPage.x + 10, prevPage.y + 10)).toBe('prevPage');
  expect(stageSelectHit(nextPage.x + 10, nextPage.y + 10)).toBe('nextPage');
  expect(stageSelectHit(daily.x + 10, daily.y + 10)).toBe('daily');
  expect(stageSelectHit(back.x + 10, back.y + 10)).toBe('back');
});

test('빌딩 테마마다 포인트 색이 다르다(theme.js의 stageAccent)', () => {
  for (const th of ['dark', 'light']) { setTheme(th); expect(new Set(STAGE_THEMES.map(stageAccent)).size).toBe(STAGE_THEMES.length); }
});

for (const theme of ['dark', 'light']) {
  test(`${theme}: 제목·번호·테마 이름·FREE 미표시·자물쇠·배지·선택 강조·잠긴 카드 가독성`, () => {
    setTheme(theme); const T = getTheme();
    const m = stageSelectModel({ cleared: [1], missions: [1] }, { unlocked: false, selected: 2 });
    const calls = recordCalls((g) => drawStageSelect(g, T, m));
    const tx = texts(calls);
    expect(tx).toContain(t('select.title'));
    for (let n = 1; n <= 10; n++) expect(tx).toContain(String(n));
    for (const th of STAGE_THEMES) expect(tx).toContain(t(`stagetheme.${th}`));
    expect(tx).not.toContain(t('select.free'));
    expect(tx).toContain(t('title.continue'));
    const fills = calls.filter((c) => c.op === 'fill' || c.op === 'fillRect').map((c) => c.style);
    expect(fills.filter((s) => s === T.ui.lock).length).toBe(7 * 2);           // 7 locks, body + shackle base
    for (const th of STAGE_THEMES) expect(fills, th).toContain(stageAccent(th));
    expect(fills.filter((s) => s === T.ui.badge).length).toBe(2);               // stage 1: cleared + missions
    expect(fills.filter((s) => s === T.ui.badgeOff).length).toBe(2 * 2);         // stages 2-3 (open, not cleared); locked ones show no badges
    expect(calls.filter((c) => c.op === 'stroke' && c.style === T.ui.btnOnEdge).length).toBe(2);
    for (const c of calls.filter((x) => x.op === 'fillText')) expect(c.args[3]).toBeLessThanOrEqual(1000);
    // an opaque screen under everything (the pad area must not show through), and on locked cards the
    // theme name is drawn brightly (U.text) and stops before the padlock
    expect(calls.find((c) => c.op === 'fillRect' && c.style === T.ui.screen).args).toEqual([0, 0, 1080, 1920]);
    const { cards } = STAGE_SELECT_LAYOUT;
    const hq = calls.find((c) => c.op === 'fillText' && c.args[0] === t('stagetheme.hq'));
    expect(hq.style).toBe(T.ui.text);
    expect(hq.args[1] + hq.args[3]).toBeLessThanOrEqual(cards[9].x + cards[9].w - 80 - 30);
  });
}

test('미션지 진행 모드: cleared/ready/locked 3단계 상태, 기본 선택=이어하기 레벨, BEST 점수·21+ 시드 표시', () => {
  const T = getTheme();
  const m = stageSelectModel({ cleared: [1, 2], missions: [1], bestScores: { 1: 1500 }, highestUnlockedLevel: 3, lastPlayedLevel: 3 }, { page: 0 });
  expect(m.selected).toBe(3);
  expect(m.stages.slice(0, 4).map((s) => s.status)).toEqual(['cleared', 'cleared', 'ready', 'locked']);
  expect(m.stages.map((s) => s.locked)).toEqual([false, false, false, true, true, true, true, true, true, true]);
  const calls = recordCalls((g) => drawStageSelect(g, T, m));
  expect(texts(calls)).toContain(`${t('select.best')} 1500`);
  const mInf = stageSelectModel({ highestUnlockedLevel: 25 }, { page: 2, seed: 42, selected: 22 });
  expect(texts(recordCalls((g) => drawStageSelect(g, T, mInf)))).toContain(`${t('select.seed')} #42`);
});
