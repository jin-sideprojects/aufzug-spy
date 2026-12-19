import { test, expect, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld, step } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { startMinigame, MINIGAME_KINDS } from '../../src/sim/minigame.js';
import { drawMinigame, MG_FRAME } from '../../src/render/minigame.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));
const def = { ...mini, doors: [...mini.doors, { floor: 1, col: 7, kind: 'hidden' }] };
function game(kind, ticks = 20) {
  const w = createWorld(def, 3); w.spawnT = 1e9; w.doors.find((d) => d.kind === 'hidden').revealed = true;
  Object.assign(w.player, { floor: 1, x: 675, state: 'idle' }); w.prevCmd = 0; step(w, BTN.UP);
  startMinigame(w, kind);
  for (let i = 0; i < ticks; i++) step(w, 0);
  return w;
}
const draw = (w) => recordCalls((g) => drawMinigame(g, w));
const styles = (calls) => calls.filter((c) => ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText'].includes(c.op)).map((c) => c.style);
const texts = (calls) => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));

test('색은 theme.js에서만(그리기 코드에 색 값 없음)', () => {
  const src = readFileSync('src/render/minigame.js', 'utf8');
  expect(src.match(/['"`]#[0-9a-fA-F]{3,8}['"`]|rgba?\(/g)).toBe(null);
});

test('미니게임이 없으면 아무것도 그리지 않는다', () => {
  expect(draw(createWorld(def, 1)).length).toBe(0);
});

for (const theme of ['dark', 'light']) for (const kind of MINIGAME_KINDS) {
  test(`${theme}/${kind}: 장치 틀·제목·실수 램프·타이머 링·안내, 게임 영역 안`, () => {
    setTheme(theme); const T = getTheme(), w = game(kind);
    w.minigame.mistakes = 1;
    const calls = draw(w), tx = texts(calls), st = styles(calls);
    expect(tx).toContain(t(`mg.${kind}.title`));
    expect(tx).toContain(t(`mg.${kind}.hint`));
    expect(st.filter((s) => s === T.mg.bad).length).toBeGreaterThanOrEqual(1);             // one used mistake lamp
    expect(st).toContain(T.mg.bezel);
    expect(calls.some((c) => c.op === 'arc' && c.args[4] !== undefined)).toBe(true);       // timer ring arc
    for (const c of calls) if (c.world && !Number.isNaN(c.world[1])) { expect(c.world[1]).toBeLessThanOrEqual(1440 + 1); expect(c.world[1]).toBeGreaterThanOrEqual(0); }
    const F = MG_FRAME; expect(F.y).toBeGreaterThanOrEqual(160); expect(F.y + F.h).toBeLessThanOrEqual(1430);
  });
}

test('SAFE CRACK: 금고 다이얼 — 바늘, 초록 홈, 텀블러 표시등 3개', () => {
  const T = getTheme(), st = styles(draw(game('dial')));
  expect(st).toContain(T.mg.needle);
  expect(st).toContain(T.mg.good);
  expect(st.filter((s) => s === T.mg.chrome).length).toBeGreaterThanOrEqual(12);          // bolts around the door
});

test('CIRCUIT TAP: 회로 기판·불꽃(꼬리)·빨간 미끼', () => {
  const T = getTheme(), w = game('wire', 1);
  for (const p of w.minigame.pulses) { p.y = 0.3 + 0.08 * w.minigame.pulses.indexOf(p); }
  const st = styles(draw(w));
  expect(st).toContain(T.mg.pcb);
  expect(st.filter((s) => s === T.mg.spark).length).toBeGreaterThanOrEqual(5);
  expect(st).toContain(T.mg.decoy);
});

test('CODE SCAN: 보여 주는 동안 켜진 키 하나만 밝다', () => {
  const T = getTheme(), w = game('code', 5);
  expect(w.minigame.lit).toBe(0);
  const st = styles(draw(w));
  expect(st.filter((s) => s === T.mg.keyLit).length).toBe(1);
  expect(st).toContain(T.mg.crt);
});

test('LASER GRAB: 레이저 빔, 꺼진 커튼은 흐리게, 졸라맨 리그로 그린 주인공, 서류 가방', () => {
  const T = getTheme(), w = game('dodge', 1);
  w.minigame.lasers.find((l) => l.type === 'curtain').on = false;
  const st = styles(draw(w));
  expect(st).toContain(T.mg.laser);
  expect(st).toContain(T.mg.laserOff);
  expect(st).toContain(T.figure.outfit.color);                                              // the real hero rig
  expect(st).toContain(T.mg.case);
});

test('LOCKPICK: 핀 4개(키 핀 + 드라이버 핀), 전단선, 고정된 핀은 초록', () => {
  const T = getTheme(), w = game('pins', 1);
  w.minigame.pins[0].set = true; w.minigame.index = 1;
  const st = styles(draw(w));
  expect(st.filter((s) => s === T.mg.pinKey).length).toBeGreaterThanOrEqual(3);
  expect(st.filter((s) => s === T.mg.pinDriver).length).toBeGreaterThanOrEqual(3);
  expect(st).toContain(T.mg.shear);
  expect(st).toContain(T.mg.good);
});

test('결과 화면: 성공이면 ACCESS GRANTED와 보상, 실패면 ALARM', () => {
  const w = game('dial'); Object.assign(w.minigame, { phase: 'result', result: 'win', resultT: 30 });
  let tx = texts(draw(w));
  expect(tx).toContain(t('mg.win')); expect(tx).toContain(t('mg.reward'));
  Object.assign(w.minigame, { result: 'lose' });
  tx = texts(draw(w));
  expect(tx).toContain(t('mg.lose')); expect(tx).not.toContain(t('mg.reward'));
});

test('실수 순간에는 빨간 번쩍임, 맞으면 초록 테두리', () => {
  const T = getTheme(), w = game('pins');
  Object.assign(w.minigame, { flash: 'bad', flashT: 10 });
  expect(styles(draw(w))).toContain(T.mg.badGlow);
  Object.assign(w.minigame, { flash: 'good', flashT: 10 });
  expect(styles(draw(w))).toContain(T.mg.goodGlow);
});

test('LASER GRAB 미니게임은 현재 커스터마이징 외형(loadout)과 이동/좌우반전 상태를 그대로 렌더링한다', () => {
  const w = game('dodge');
  const a = JSON.stringify(recordCalls((g) => drawMinigame(g, w, { loadout: { faceShape: 'round', headgear: 'fedora', outfit: 'suit', faceColor: '#e6eef8', headColor: '#38424d', outfitColor: '#2c3444' } })));
  const b = JSON.stringify(recordCalls((g) => drawMinigame(g, w, { loadout: { faceShape: 'square', headgear: 'balaclava', outfit: 'hiphop', faceColor: '#f4c29f', headColor: '#6a2434', outfitColor: '#d4a234' } })));
  expect(a).not.toBe(b);
  expect(b).toContain('#d4a234');
  expect(b).toContain('#6a2434');
});
