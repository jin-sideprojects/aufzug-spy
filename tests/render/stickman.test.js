import { describe, test, expect } from 'vitest';
import { recordCalls, strokes } from '../helpers/fakeCtx.js';
import { drawStickman, ACTIONS } from '../../src/render/stickman.js';

import { getTheme } from '../../src/render/theme.js';
const POP_INK = getTheme().figure.ink; // active theme's line colour
const at = (x = 100, y = 200) => ({ x, y, scale: 1 });

describe('drawStickman', () => {
  test('drawStickman은 같은 pose에 같은 그리기 호출을 만든다', () => {
    const a = recordCalls((ctx) => drawStickman(ctx, { action: 'walk', phase: 0.25, facing: 1 }, at()));
    const b = recordCalls((ctx) => drawStickman(ctx, { action: 'walk', phase: 0.25, facing: 1 }, at()));
    expect(a.length).toBeGreaterThan(20);
    expect(a).toEqual(b);
  });

  test('facing -1은 좌우 반전된다', () => {
    const X = 100;
    const firstInk = (facing) => strokes(recordCalls((ctx) => drawStickman(ctx, { action: 'walk', phase: 0.25, facing }, at(X)))).find((s) => s.style === POP_INK);
    const r = firstInk(1), l = firstInk(-1);
    expect(r.points.length).toBe(l.points.length);
    r.points.forEach((p, i) => {
      expect(l.points[i][0] - X).toBeCloseTo(-(p[0] - X), 6);
      expect(l.points[i][1]).toBeCloseTo(p[1], 6);
    });
    expect(r.points.some((p) => Math.abs(p[0] - X) > 1)).toBe(true); // 실제로 x가 0이 아닌 점이 있어야 반전이 의미 있다
  });

  test('phase가 다르면 걷기 포즈가 달라지고, phase 0과 1은 같은 포즈(순환)', () => {
    const draw = (phase) => recordCalls((ctx) => drawStickman(ctx, { action: 'walk', phase, facing: 1 }, at()));
    expect(draw(0.25)).not.toEqual(draw(0.5));
    expect(strokes(draw(0))).toEqual(strokes(draw(1)));
  });

  test('7개 동작이 모두 그려지고 서로 다르다', () => {
    expect(ACTIONS).toEqual(['idle', 'walk', 'run', 'jump', 'duck', 'shoot', 'ride']);
    const sigs = ACTIONS.map((action) => JSON.stringify(strokes(recordCalls((ctx) => drawStickman(ctx, { action, phase: 0.3, facing: 1 }, at())))));
    sigs.forEach((s) => expect(s.length).toBeGreaterThan(100));
    expect(new Set(sigs).size).toBe(ACTIONS.length);
  });

  test('scale은 크기를, x/y는 위치를 바꾼다', () => {
    const big = strokes(recordCalls((ctx) => drawStickman(ctx, { action: 'idle', phase: 0, facing: 1 }, { x: 0, y: 0, scale: 2 }))).find((s) => s.style === POP_INK);
    const one = strokes(recordCalls((ctx) => drawStickman(ctx, { action: 'idle', phase: 0, facing: 1 }, { x: 0, y: 0, scale: 1 }))).find((s) => s.style === POP_INK);
    big.points.forEach((p, i) => { expect(p[0]).toBeCloseTo(one.points[i][0] * 2, 6); expect(p[1]).toBeCloseTo(one.points[i][1] * 2, 6); });
  });

  test('tint를 주면 선 색이 모두 tint 계열이고, alpha는 globalAlpha에 반영된다', () => {
    const calls = recordCalls((ctx) => drawStickman(ctx, { action: 'idle', phase: 0, facing: 1 }, { ...at(), tint: '#888888', alpha: 0.5 }));
    const ss = strokes(calls);
    expect(ss.length).toBeGreaterThan(0);
    ss.forEach((s) => expect(s.style).not.toBe(POP_INK));
    expect(ss.some((s) => s.alpha === 0.5)).toBe(true);
  });

  test('시간을 스스로 읽지 않는다: Date.now/performance.now가 바뀌어도 결과가 같다', () => {
    const now = Date.now;
    const a = recordCalls((ctx) => drawStickman(ctx, { action: 'idle', phase: 0.4, facing: 1 }, at()));
    Date.now = () => 123456789;
    try {
      const b = recordCalls((ctx) => drawStickman(ctx, { action: 'idle', phase: 0.4, facing: 1 }, at()));
      expect(a).toEqual(b);
    } finally { Date.now = now; }
  });

  test('cosmeticTier 1~5는 단계별 의상·액세서리 레이어가 추가되고 서로 다르며 좌우 반전된다(실루엣 제외)', () => {
    const tiers = [1, 2, 3, 4, 5].map((cosmeticTier) => JSON.stringify(recordCalls((ctx) => drawStickman(ctx, { action: 'salute', phase: 0.25, facing: 1 }, { ...at(), role: 'hero', cosmeticTier }))));
    expect(new Set(tiers).size).toBe(5);
    const flipped = JSON.stringify(recordCalls((ctx) => drawStickman(ctx, { action: 'salute', phase: 0.25, facing: -1 }, { ...at(), role: 'hero', cosmeticTier: 4 })));
    expect(flipped).not.toBe(tiers[3]);
    const sil1 = recordCalls((ctx) => drawStickman(ctx, { action: 'idle', phase: 0, facing: 1 }, { ...at(), role: 'hero', silhouette: true, cosmeticTier: 1 }));
    const sil4 = recordCalls((ctx) => drawStickman(ctx, { action: 'idle', phase: 0, facing: 1 }, { ...at(), role: 'hero', silhouette: true, cosmeticTier: 4 }));
    expect(sil1).toEqual(sil4);
  });

  test('faceShape / headgear(balaclava·beanie) / outfit 세트(suit·tracksuit·casual·hiphop)가 모두 서로 다르게 렌더링된다', () => {
    const draw = (loadout) => JSON.stringify(recordCalls((ctx) => drawStickman(ctx, { action: 'idle', phase: 0, facing: 1 }, { ...at(), role: 'hero', loadout })));
    const outfits = ['suit', 'tracksuit', 'casual', 'hiphop'].map((outfit) => draw({ faceShape: 'round', headgear: 'none', outfit, faceColor: '#e6eef8', headColor: '#38424d', outfitColor: '#2c3444' }));
    expect(new Set(outfits).size).toBe(4);
    const faces = ['round', 'square', 'slim', 'mask'].map((faceShape) => draw({ faceShape, headgear: 'none', outfit: 'suit', faceColor: '#f4c29f', headColor: '#38424d', outfitColor: '#2c3444' }));
    expect(new Set(faces).size).toBe(4);
    const hats = ['none', 'fedora', 'beanie', 'balaclava', 'cap'].map((headgear) => draw({ faceShape: 'round', headgear, outfit: 'suit', faceColor: '#f4c29f', headColor: '#6a2434', outfitColor: '#2c3444' }));
    expect(new Set(hats).size).toBe(5);
  });

  test('암전 실루엣(silhouette: true)에서도 커스텀 외형(faceShape/headgear/outfit)이 반영되며 기본 색이 새지 않는다', () => {
    const T = getTheme();
    const drawSil = (loadout, facing = 1) => recordCalls((ctx) => drawStickman(ctx, { action: 'idle', phase: 0, facing }, { ...at(), role: 'hero', silhouette: true, loadout }));
    const a = JSON.stringify(drawSil({ faceShape: 'round', headgear: 'fedora', outfit: 'suit', faceColor: '#f4c29f', headColor: '#6a2434', outfitColor: '#d4a234' }));
    const b = JSON.stringify(drawSil({ faceShape: 'square', headgear: 'balaclava', outfit: 'hiphop', faceColor: '#f4c29f', headColor: '#6a2434', outfitColor: '#d4a234' }));
    const c = JSON.stringify(drawSil({ faceShape: 'square', headgear: 'balaclava', outfit: 'hiphop', faceColor: '#f4c29f', headColor: '#6a2434', outfitColor: '#d4a234' }, -1));
    expect(a).not.toBe(b);
    expect(b).not.toBe(c);
    expect(b).toContain(T.darkFloor.silhouette);
    expect(b).not.toContain('#f4c29f');
    expect(b).not.toContain('#6a2434');
    expect(b).not.toContain('#d4a234');
  });
});
