import { test, expect, describe } from 'vitest';
import presets from '../../stages/difficulty.json';
import { createWorld } from '../../src/sim/world.js';
import { loadStage, stageNames, campaign, nextStage } from '../../src/game/stages.js';
import { COLS } from '../../src/sim/constants.js';
import { resolveDifficulty } from '../../src/sim/difficulty.js';
import { shaftStops, servesFloor } from '../../src/sim/building.js';

const CAMPAIGN = Array.from({ length: 20 }, (_, i) => `stage${String(i + 1).padStart(2, '0')}`);
const THEMES = [
  'office', 'office', 'hotel', 'hotel', 'broadcast', 'broadcast', 'bank', 'bank', 'lab', 'hq',
  'office', 'hotel', 'broadcast', 'bank', 'lab', 'hq', 'bank', 'lab', 'hq', 'hq',
];
const CURVE = ['easy', 'normal', 'standard', 'hard', 'elite', 'master', 'legend'];

function reachableFloors(def) {
  const seen = new Set([def.spawn.floor]), queue = [def.spawn.floor];
  while (queue.length) {
    const f = queue.shift();
    for (const s of def.shafts) if (servesFloor(s, f)) for (const g of shaftStops(s)) if (!seen.has(g)) { seen.add(g); queue.push(g); }
  }
  return seen;
}

describe('캠페인 20스테이지', () => {
  test('순서: stage01~stage20, 다음 스테이지 이어가기', () => {
    expect(campaign()).toEqual(CAMPAIGN);
    for (const n of CAMPAIGN) expect(stageNames()).toContain(n);
    expect(nextStage('stage01')).toBe('stage02');
    expect(nextStage('stage10')).toBe('stage11');
    expect(nextStage('stage19')).toBe('stage20');
    expect(nextStage('stage20')).toBe('stage21');
    expect(nextStage('stage21')).toBe('stage22');
    expect(nextStage('proto')).toBe(null);
  });

  test('21레벨 이상 무한 구간: 시드·레벨 결정론 및 난이도 상한(Cap) 유지', () => {
    const a = loadStage('stage21', 'easy', 7), b = loadStage('stage21', 'easy', 7);
    expect(a).toEqual(b);
    expect(a.id).toBe('stage21');
    expect(a.floors).toBeLessThanOrEqual(24);
    expect(a.bombs.length).toBeLessThanOrEqual(6);
    expect(a.cameras.length).toBeLessThanOrEqual(3);
    expect(a.hazards.length).toBeLessThanOrEqual(12);
    expect(a.difficultyName).toBe('legend');
    expect(() => createWorld(loadStage('stage35', 'hard', 3), 3)).not.toThrow();
  });

  test('빌딩 테마 순서', () => {
    expect(CAMPAIGN.map((n) => loadStage(n).theme)).toEqual(THEMES);
  });

  test('무료는 1~3스테이지', () => {
    expect(CAMPAIGN.map((n) => !!loadStage(n).free)).toEqual(CAMPAIGN.map((_, i) => i < 3));
  });

  test('층수 15~24, 갈수록 줄지 않는다; 마지막은 24층', () => {
    const fl = CAMPAIGN.map((n) => loadStage(n).floors);
    for (const f of fl) { expect(f).toBeGreaterThanOrEqual(15); expect(f).toBeLessThanOrEqual(24); }
    for (let i = 1; i < fl.length; i++) expect(fl[i]).toBeGreaterThanOrEqual(fl[i - 1]);
    expect(fl[19]).toBe(24);
  });

  test('난이도 프리셋 곡선 easy→normal→standard→hard→elite→master→legend, 스테이지 순서대로 내려가지 않는다', () => {
    for (const p of CURVE) expect(presets[p], p).toBeTruthy();
    const order = CAMPAIGN.map((n) => CURVE.indexOf(stageDiffName(n)));
    for (const i of order) expect(i).toBeGreaterThanOrEqual(0);
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeGreaterThanOrEqual(order[i - 1]);
    expect(order[0]).toBe(0); expect(order[19]).toBe(CURVE.length - 1);
    const d = CURVE.map((p) => loadStageLike(p));
    for (let i = 1; i < d.length; i++) {
      expect(d[i].maxEnemies).toBeGreaterThanOrEqual(d[i - 1].maxEnemies);
      expect(d[i].aimTicks).toBeLessThanOrEqual(d[i - 1].aimTicks);
      expect(d[i].fireCooldown).toBeLessThanOrEqual(d[i - 1].fireCooldown);
      expect(d[i].spawnTicks[0]).toBeLessThanOrEqual(d[i - 1].spawnTicks[0]);
      const vv = (x) => (x.variants?.fast || 0) + (x.variants?.shield || 0);
      expect(vv(d[i])).toBeGreaterThanOrEqual(vv(d[i - 1]));
    }
    expect(presets.easy.variants).toBeUndefined();          // stage01 stays as tuned (bot 80%)
    expect(presets.elite.variants.shield).toBeGreaterThan(0);
  });

  test('엘리베이터가 갈수록 복잡해진다: 통로 수 3→4, 화물·자동 통로 등장', () => {
    const shafts = CAMPAIGN.map((n) => loadStage(n).shafts);
    for (let i = 1; i < shafts.length; i++) expect(shafts[i].length).toBeGreaterThanOrEqual(shafts[i - 1].length);
    expect(shafts[9].length).toBe(4);
    expect(shafts.slice(2).every((s) => s.some((x) => x.kind === 'cargo'))).toBe(true);
    expect(shafts.every((s) => s.some((x) => x.kind === 'auto'))).toBe(true);
  });

  test('빨간 문(문서) 5~8개, 늘어나기만 한다', () => {
    const reds = CAMPAIGN.map((n) => loadStage(n).doors.filter((d) => d.kind === 'red').length);
    for (const r of reds) { expect(r).toBeGreaterThanOrEqual(5); expect(r).toBeLessThanOrEqual(8); }
    for (let i = 1; i < reds.length; i++) expect(reds[i]).toBeGreaterThanOrEqual(reds[i - 1]);
  });

  test('스테이지 임무 배정(1~20스테이지)', () => {
    const kinds = (n) => (loadStage(n).missions || []).map((m) => (m.type === 'seal' ? (m.doors ? 'sealDoors' : `seal${m.count}`) : m.type === 'noHit' ? `noHit${m.allow}` : m.type === 'time' ? `time${m.seconds}` : m.type));
    expect(CAMPAIGN.map(kinds)).toEqual([
      [], ['seal1'], ['hidden'], ['seal2'], ['time150'], ['hidden', 'sealDoors'], ['noHit2'], ['seal2', 'time120'], ['hidden', 'sealDoors'], ['noHit2', 'seal2'],
      ['seal2'], ['hidden', 'time160'], ['noHit2', 'seal2'], ['hidden', 'sealDoors'], ['seal3', 'time150'], ['noHit1', 'hidden'], ['sealDoors'], ['noHit1', 'time140'], ['hidden', 'seal3', 'noHit1'], ['noHit0', 'seal3', 'time150'],
    ]);
  });

  describe.each([['stage06', 3], ['stage09', 12]])('%s 단일 환승 퍼즐', (name, transfer) => {
    const def = loadStage(name);
    const hidden = def.doors.find((d) => d.kind === 'hidden');
    const sealTargets = def.missions.find((m) => m.type === 'seal').doors;
    const targets = [...new Set([hidden.floor, ...sealTargets.map((d) => d.floor)])];
    test('목표 층(히든문·봉쇄 대상)에 서는 통로는 수동·화물 하나(Y)뿐', () => {
      for (const f of targets) {
        const here = def.shafts.filter((s) => servesFloor(s, f));
        expect(here.length, `floor ${f}`).toBe(1);
        expect(here[0].kind).not.toBe('auto');
      }
    });
    test(`Y가 다른 통로와 만나는 층은 환승 층 ${transfer} 하나뿐이고, 시작층 통로로는 바로 못 간다`, () => {
      const Y = def.shafts.find((s) => servesFloor(s, targets[0]));
      const meets = shaftStops(Y).filter((f) => def.shafts.some((o) => o !== Y && servesFloor(o, f)));
      expect(meets).toEqual([transfer]);
      for (const s of def.shafts.filter((x) => servesFloor(x, def.spawn.floor))) for (const f of targets) expect(servesFloor(s, f)).toBe(false);
    });
    test('어느 정차 층에서 내려도 수동·화물만으로 시작층·출구·모든 빨간 문·목표 층에 갈 수 있다(복귀 경로)', () => {
      const manual = def.shafts.filter((s) => s.kind !== 'auto');
      const stopsAll = [...new Set(def.shafts.flatMap(shaftStops))];
      for (const from of stopsAll) {
        const r = reachableFloors({ ...def, shafts: manual, spawn: { floor: from, col: 0 } });
        for (const f of [def.spawn.floor, def.exit.floor, ...targets, ...def.doors.filter((d) => d.kind === 'red').map((d) => d.floor)]) expect(r.has(f), `${from}→${f}`).toBe(true);
      }
    });
  });

  describe.each(CAMPAIGN)('%s', (name) => {
    const def = loadStage(name, 'normal');
    test('id·옥상 시작·1층 탈출, createWorld가 받아들인다', () => {
      expect(def.id).toBe(name);
      expect(def.spawn.floor).toBe(def.floors - 1);
      expect(def.exit.floor).toBe(0);
      expect(() => createWorld(def, 1)).not.toThrow();
    });
    test('모든 층·문서·탈출이 통로로 이어진다', () => {
      const r = reachableFloors(def);
      for (let f = 0; f < def.floors; f++) expect(r.has(f), `floor ${f}`).toBe(true);
    });
    test('통로 칸 위에 문·전등·출구·시작이 없고, 같은 층에서 겹치지 않는다; 통로끼리 칸이 다르다', () => {
      const shaftCols = new Set(def.shafts.map((s) => s.col));
      expect(shaftCols.size).toBe(def.shafts.length);
      const things = [...def.doors, { ...def.exit, kind: 'exit' }, { ...def.spawn, kind: 'spawn' }];
      for (const d of [...things, ...def.lights]) { expect(shaftCols.has(d.col), JSON.stringify(d)).toBe(false); expect(d.col).toBeLessThan(COLS); }
      const keys = things.map((d) => `${d.floor}:${d.col}`);
      expect(new Set(keys).size).toBe(keys.length);
    });
    test('자동 엘리베이터 없이도(수동·화물만으로) 모든 층에 갈 수 있다', () => {
      const r = reachableFloors({ ...def, shafts: def.shafts.filter((s) => s.kind !== 'auto') });
      for (let f = 0; f < def.floors; f++) expect(r.has(f), `${name} floor ${f}`).toBe(true);
    });
    test('히든문 1개, 그 층에 전등이 있고 문서 층·1층이 아니다', () => {
      const hidden = def.doors.filter((d) => d.kind === 'hidden');
      expect(hidden.length).toBe(1);
      const h = hidden[0];
      expect(def.lights.some((l) => l.floor === h.floor)).toBe(true);
      expect(def.lights.some((l) => l.floor === h.floor && l.col === h.col)).toBe(false);
      expect(def.doors.some((d) => d.kind === 'red' && d.floor === h.floor)).toBe(false);
      expect(h.floor).toBeGreaterThan(0);
    });
    if (name !== 'stage01') {
      test('바닥 아이템: 방탄 1~2개 + 직원 카드 1장(5라운드), 문 칸과 겹치지 않는다', () => {
        const armor = def.items.filter((i) => i.kind === 'armor');
        expect(armor.length).toBeGreaterThanOrEqual(1);
        expect(armor.length).toBeLessThanOrEqual(2);
        expect(def.items.filter((i) => i.kind !== 'armor').map((i) => i.kind)).toEqual(['card']);
        for (const it of def.items) {
          expect(def.doors.some((d) => d.floor === it.floor && d.col === it.col), JSON.stringify(it)).toBe(false);
        }
      });
    }
    test('복도 폭탄: stage01 2개, 2~4 3개, 5~7 4개, 8~14 5개, 15~20 6개, 대부분 문서 층에', () => {
      const n = Number(name.slice(5)), want = n === 1 ? 2 : n <= 4 ? 3 : n <= 7 ? 4 : n <= 14 ? 5 : 6;
      expect(def.bombs.length).toBe(want);
      const reds = new Set(def.doors.filter((d) => d.kind === 'red').map((d) => d.floor));
      expect(def.bombs.filter((b) => reds.has(b.floor)).length).toBeGreaterThanOrEqual(Math.ceil(want / 2));
    });
    test('파란 문은 층마다 흩어져 있다(최소 5개, 4층 넘게 비는 구간 없음)', () => {
      const blue = [...new Set(def.doors.filter((d) => d.kind === 'blue').map((d) => d.floor))].sort((a, b) => a - b);
      expect(blue.length).toBeGreaterThanOrEqual(5);
      for (let i = 1; i < blue.length; i++) expect(blue[i] - blue[i - 1], `${name} blue gap`).toBeLessThanOrEqual(4);
    });
  });
});

function stageDiffName(n) {
  // stage files name their preset; loadStage resolves it, so read the name back from the raw file through the catalogue
  return loadStage(n).difficultyName;
}
function loadStageLike(preset) { return resolveDifficulty(preset, presets); }
