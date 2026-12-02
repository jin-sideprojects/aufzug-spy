import { test, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { shockOn } from '../../src/sim/hazards.js';
import { ALARM_TICKS, CARD_TICKS } from '../../src/sim/constants.js';
import { drawWorld, ITEM_ICONS } from '../../src/render/view.js';
import { ITEM_KINDS } from '../../src/sim/items.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const def = {
  ...mini, lights: [], doors: [...mini.doors, { floor: 1, col: 3, kind: 'red' }],
  hazards: [{ kind: 'shock', floor: 1, col: 8 }, { kind: 'laser', floor: 1, col: 11 }, { kind: 'drone', floor: 0, from: 1, to: 3 }],
  cameras: [{ floor: 1, from: 3, to: 0 }],
};
const W = () => { const w = createWorld(def, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: 900 }); return w; };
const calls = (w) => recordCalls((g) => drawWorld(g, w, { y: 1 }));
const uses = (cs, color) => cs.filter((c) => ['fill', 'fillRect', 'stroke', 'strokeRect', 'fillText'].includes(c.op) && c.style === color).length;
const texts = (cs) => cs.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));

for (const theme of ['dark', 'light']) {
  test(`${theme}: 전기 바닥은 켜졌을 때만 불꽃, 드론·레이저·카메라 몸통과 불빛이 그려진다`, () => {
    setTheme(theme); const T = getTheme(), w = W();
    while (!shockOn(w.hazards[0], w.tick)) w.tick += 1;
    let cs = calls(w);
    expect(uses(cs, T.hazard.plate)).toBeGreaterThan(0);
    expect(uses(cs, T.hazard.spark)).toBeGreaterThan(0);
    expect(uses(cs, T.hazard.drone)).toBeGreaterThan(0);
    expect(uses(cs, T.hazard.post)).toBeGreaterThan(0);
    expect(uses(cs, T.hazard.laser)).toBeGreaterThan(0);
    expect(uses(cs, T.camera.body)).toBeGreaterThan(0);
    expect(uses(cs, T.camera.beam)).toBeGreaterThan(0);
    while (shockOn(w.hazards[0], w.tick)) w.tick += 1;
    w.hazards[1].rest = 30;                                   // tripped laser rests: no beam
    cs = calls(w);
    expect(uses(cs, T.hazard.spark)).toBe(0);
    expect(uses(cs, T.hazard.laser)).toBe(0);
  });

  test(`${theme}: 경보 중에는 카메라 불빛이 빨갛고, 화면 가장자리 점멸 + ALARM 글자`, () => {
    setTheme(theme); const T = getTheme(), w = W();
    w.alarmT = ALARM_TICKS;
    const frames = [0, 8, 16, 24].map((k) => { w.tick = k; return calls(w); });
    expect(frames.some((cs) => uses(cs, T.camera.alarmBeam) > 0)).toBe(true);
    expect(frames.every((cs) => uses(cs, T.camera.beam) === 0)).toBe(true);
    expect(frames.some((cs) => uses(cs, T.alarm.edge) > 0)).toBe(true);
    expect(frames.some((cs) => texts(cs).includes(t('hud.alarm')))).toBe(true);
    w.alarmT = 0;
    expect(texts(calls(w))).not.toContain(t('hud.alarm'));
  });

  test(`${theme}: 직원 카드 — HUD에 남은 초, 바닥 아이템 아이콘(떨어진 카드는 x 위치)`, () => {
    setTheme(theme); const T = getTheme(), w = W();
    w.player.cardT = CARD_TICKS;
    expect(texts(calls(w))).toContain(`${t('hud.card')} 60`);
    w.player.cardT = 0;
    w.items.push({ kind: 'card', floor: 1, x: 640, taken: false, dropped: true });
    const cs = calls(w);
    expect(uses(cs, T.card.body)).toBeGreaterThan(0);
    expect(uses(cs, T.card.glow)).toBe(1);
  });
}

test('어두운 층에서는 카메라가 꺼져(불빛 없음) 있다', () => {
  setTheme('dark'); const T = getTheme(), w = W(); w.floors[1].darkTicks = 60;
  expect(uses(calls(w), T.camera.beam)).toBe(0);
});

test('모든 아이템 종류에 그림, 새 글자 키가 있다', () => {
  expect(Object.keys(ITEM_ICONS).sort()).toEqual(Object.keys(ITEM_KINDS).sort());
  for (const k of ['hud.alarm', 'hud.card']) expect(t(k)).not.toBe(k);
});

test('그리기 코드에 색 값 없음', () => {
  const src = readFileSync('src/render/view.js', 'utf8');
  expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]|rgba?\(/g)).toBe(null);
});
