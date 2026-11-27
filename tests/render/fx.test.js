import { test, expect, describe, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { createFx } from '../../src/render/fx.js';
import { drawWorld, drawScene } from '../../src/render/view.js';
import { getTheme, setTheme, setStage, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => { setTheme(DEFAULT_THEME); setStage('office'); });
const W = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; return w; };
const styles = (calls) => new Set(calls.filter((c) => ['fill', 'fillRect', 'stroke'].includes(c.op)).map((c) => c.style));
const texts = (calls) => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));

describe('효과(fx): 월드 이벤트 → 화면 효과, 시뮬레이션은 건드리지 않음', () => {
  test('문서 획득: 반짝임 + 점수 팝업 +500', () => {
    const w = W(), fx = createFx();
    w.events = [{ type: 'docCollected', floor: 1, col: 1 }];
    fx.ingest(w);
    expect(fx.items.some((i) => i.kind === 'sparkle')).toBe(true);
    expect(fx.items.find((i) => i.kind === 'popup').text).toBe('+500');
  });
  test('적 쓰러짐: 먼지 + +100, 전등 떨어짐: 불꽃 + 먼지 + 흔들림, 플레이어 탈락: 흔들림', () => {
    const w = W(), fx = createFx();
    const e = createEnemy(w, { floor: 1, x: 300 }); e.state = 'dead';
    w.events = [{ type: 'enemyDown', id: e.id, cause: 'shot' }, { type: 'lightDown', floor: 1, col: 8 }];
    fx.ingest(w);
    expect(fx.items.find((i) => i.kind === 'popup').text).toBe('+100');
    expect(fx.items.filter((i) => i.kind === 'spark').length).toBeGreaterThanOrEqual(6);
    expect(fx.items.some((i) => i.kind === 'dust')).toBe(true);
    expect(fx.shake).toBeGreaterThan(0);
    const fx2 = createFx(); w.events = [{ type: 'playerDown', cause: 'shot' }]; fx2.ingest(w);
    expect(fx2.shake).toBeGreaterThan(0);
  });
  test('총 쏨: 총알 궤적(tracer)', () => {
    const w = W(), fx = createFx();
    w.events = [{ type: 'shot', owner: 'player', floor: 1, x: 200 }];
    w.bullets = [{ floor: 1, x: 240, vx: 900, owner: 'player', high: true }];
    fx.ingest(w);
    expect(fx.items.some((i) => i.kind === 'tracer')).toBe(true);
  });
  test('시간이 지나면 사라지고 흔들림은 0으로; 흔들림은 약하다(최대 10px)', () => {
    const w = W(), fx = createFx();
    w.events = [{ type: 'lightDown', floor: 1, col: 8 }, { type: 'playerDown', cause: 'shot' }]; fx.ingest(w);
    expect(fx.shakeOffset().every((v) => Math.abs(v) <= 10)).toBe(true);
    for (let i = 0; i < 120; i++) fx.update(1 / 60);
    expect(fx.items.length).toBe(0);
    expect(fx.shake).toBe(0);
  });
  test('그리기는 테마 효과 색을 쓰고 같은 상태면 같은 호출', () => {
    const w = W(), fx = createFx();
    w.events = [{ type: 'docCollected', floor: 1, col: 1 }, { type: 'lightDown', floor: 1, col: 8 }]; fx.ingest(w);
    const a = recordCalls((g) => fx.draw(g, { y: 1 })), b = recordCalls((g) => fx.draw(g, { y: 1 }));
    expect(a).toEqual(b);
    const T = getTheme(), s = styles(a);
    expect(s.has(T.fx.spark) && s.has(T.fx.sparkle)).toBe(true);
    expect(texts(a)).toContain('+500');
  });
});

describe('그래픽 디테일', () => {
  test('엘리베이터: 층 표시등(현재 층 숫자), 도르래, 차 천장 불빛', () => {
    const w = W(); w.player.floor = 2;
    const calls = recordCalls((g) => drawWorld(g, w, { y: 2 })), T = getTheme();
    expect(texts(calls)).toContain('2');
    expect(styles(calls).has(T.car.pulley)).toBe(true);
    expect(styles(calls).has(T.car.light)).toBe(true);
  });
  test('빨간 문에는 플로피 디스크 표시, 쓴 문은 봉투가 열린 표시 없이', () => {
    const w = W(); w.player.floor = 1;
    const T = getTheme();
    expect(styles(recordCalls((g) => drawWorld(g, w, { y: 1 }))).has(T.doc.floppy)).toBe(true);
  });
  test('적 변종: 빠른 요원(색), 방패 요원(방패) — 변종 값이 있을 때', () => {
    const T = getTheme();
    const draw = (variant) => { const w = W(); w.player.floor = 1; const e = createEnemy(w, { floor: 1, x: 600 }); Object.assign(e, { state: 'walk', variant }); return styles(recordCalls((g) => drawWorld(g, w, { y: 1 }))); };
    expect(draw('fast').has(T.enemy.fast)).toBe(true);
    expect(draw('shield').has(T.enemy.shield)).toBe(true);
    expect(draw(undefined).has(T.enemy.shield)).toBe(false);
  });
  test('방패에 막힌 총알은 불꽃을 튀긴다', () => {
    const fx = createFx(), w = W();
    w.events = [{ type: 'shieldBlock', id: 1, floor: 1, x: 500 }];
    fx.ingest(w);
    expect(fx.items.filter((i) => i.kind === 'spark').length).toBeGreaterThan(0);
  });
  test('문에 들어가는 동안 플레이어가 문 안으로 사라졌다 나타난다', () => {
    const inkCount = (doorT) => { const w = W(); Object.assign(w.player, { floor: 1, x: 135, state: 'door', doorT }); return recordCalls((g) => drawWorld(g, w, { y: 1 })).filter((c) => c.op === 'stroke' && c.style === getTheme().figure.ink && c.alpha < 1).length; };
    expect(inkCount(3)).toBeGreaterThan(0);     // fading in the doorway
    expect(inkCount(15)).toBe(0);               // inside
    expect(inkCount(27)).toBeGreaterThan(0);    // coming out
  });
  test('탈출 장면: clear 화면에서 차가 시간에 따라 오른쪽으로 떠난다', () => {
    const w = W(); w.status = 'won'; const T = getTheme();
    const carX = (t) => { const c = recordCalls((g) => drawScene(g, 'clear', w, {}, t)).find((x) => x.op === 'fillRect' && x.style === T.escape.car); return c.world[0]; };
    expect(carX(2000)).toBeGreaterThan(carX(200));
  });
  test('fx.js에도 색 값을 직접 쓰지 않는다', () => {
    expect(readFileSync('src/render/fx.js', 'utf8').match(/['"`]#[0-9a-fA-F]{3,8}['"`]|rgba?\(/g)).toBe(null);
  });
});
