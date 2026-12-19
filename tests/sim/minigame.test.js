import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { ARMOR_TICKS } from '../../src/sim/constants.js';
import { MINIGAME_KINDS, MINIGAME_BONUS, RESULT_TICKS, startMinigame } from '../../src/sim/minigame.js';
import { createBot } from '../../src/dev/bot.js';

// mini + a hidden door on floor 1 col 7; entering it starts a mini-game (world.rng picks the kind)
const def = { ...mini, doors: [...mini.doors, { floor: 1, col: 7, kind: 'hidden' }] };
function enterHidden(seed = 1) {
  const w = createWorld(def, seed);
  w.spawnT = 1e9;
  w.doors.find((d) => d.kind === 'hidden').revealed = true;
  Object.assign(w.player, { floor: 1, x: 7 * 90 + 45, state: 'idle' });
  w.prevCmd = 0;
  step(w, BTN.UP);
  return w;
}
// same, but force a kind (tests and stills)
function withKind(kind, seed = 3) { const w = enterHidden(seed); startMinigame(w, kind); return w; }
const press = (w, b) => { step(w, w.prevCmd & b ? 0 : b); };
const idle = (w, n) => { for (let i = 0; i < n && w.minigame; i++) step(w, 0); };
// play with the scripted bot until the game is over (result shown) — returns the result
function playOut(w, max = 2000) {
  const bot = createBot();
  for (let i = 0; i < max && w.minigame && w.minigame.phase === 'play'; i++) step(w, bot.cmd(w));
  return w.minigame?.result ?? null;
}

describe('히든방 미니게임 5종: 공통', () => {
  test('종류 5가지(LOCKPICK 추가), 시드마다 world.rng로 고르고 모두 나온다', () => {
    expect(MINIGAME_KINDS).toEqual(['dial', 'wire', 'code', 'dodge', 'pins']);
    const seen = new Set();
    for (let s = 1; s <= 60; s++) seen.add(enterHidden(s).minigame.kind);
    expect(seen.size).toBe(5);
  });

  test('결정론: 같은 시드·입력이면 같은 해시, 미니게임 상태는 해시에 들어간다', () => {
    const a = enterHidden(7), b = enterHidden(7);
    for (let i = 0; i < 60; i++) { const c = i % 5 === 0 ? BTN.FIRE : i % 7 === 0 ? BTN.LEFT : 0; step(a, c); step(b, c); }
    expect(worldHash(a)).toBe(worldHash(b));
    const c = enterHidden(7), d = enterHidden(7);
    d.minigame.mistakes = 1;
    expect(worldHash(c)).not.toBe(worldHash(d));
  });

  for (const kind of ['dial', 'wire', 'code', 'dodge', 'pins']) {
    test(`${kind}: 제대로 풀면 성공 → 결과 화면(RESULT_TICKS) 동안 보상이 보이고, 끝나면 복도로`, () => {
      const w = withKind(kind);
      const score0 = w.score, lives0 = w.lives;
      expect(w.minigame.phase).toBe('play');
      expect(playOut(w)).toBe('win');
      expect(w.minigame.phase).toBe('result');
      expect(w.player.armorItem).toBe(false);
      expect(w.player.armorT).toBe(ARMOR_TICKS);
      expect(w.score).toBe(score0 + MINIGAME_BONUS);
      expect(w.lives).toBe(lives0 + 1);
      idle(w, RESULT_TICKS + 1);
      expect(w.minigame).toBeNull();
      expect(w.player.state).toBe('idle');
    });

    test(`${kind}: 아무것도 안 하면 실패(시간 종료) → 알람 발동 후 보상 없이 복도로`, () => {
      const w = withKind(kind);
      const score0 = w.score, lives0 = w.lives;
      idle(w, w.minigame.maxTicks + 5);
      expect(w.minigame?.result ?? 'gone').not.toBe('win');
      expect(w.alarmT).toBeGreaterThan(0);
      idle(w, RESULT_TICKS + 2);
      expect(w.minigame).toBeNull();
      expect(w.player.state).toBe('idle');
      expect(w.player.armorItem).toBe(false);
      expect(w.player.armorT).toBe(0);
      expect(w.score).toBe(score0);
      expect(w.lives).toBe(lives0);
    });
  }

  test('제한 시간은 20~24초(1200~1440틱), 두 배로 늘어난 도전 시간', () => {
    for (const kind of MINIGAME_KINDS) { const w = withKind(kind); expect(w.minigame.maxTicks).toBeGreaterThanOrEqual(1200); expect(w.minigame.maxTicks).toBeLessThanOrEqual(1440); }
  });

  test('레벨 1~20마다 히든룸 제한 시간이 다르고 레벨이 올라갈수록 짧아진다', () => {
    for (const kind of MINIGAME_KINDS) {
      const times = [];
      for (let lv = 1; lv <= 20; lv++) {
        const w = createWorld({ ...def, id: `stage${String(lv).padStart(2, '0')}` }, 3);
        startMinigame(w, kind);
        times.push(w.minigame.maxTicks);
      }
      expect(new Set(times).size).toBe(20);
      for (let i = 1; i < times.length; i++) expect(times[i]).toBeLessThan(times[i - 1]);
      const w25 = createWorld({ ...def, id: 'stage25' }, 3);
      startMinigame(w25, kind);
      expect(w25.minigame.maxTicks).toBe(times[19]);
    }
  });
});

describe('SAFE CRACK(dial)', () => {
  test('3단계: 단계마다 방향이 바뀌고 빨라지며 영역이 좁아진다', () => {
    const w = withKind('dial'), bot = createBot();
    const seen = [{ dir: w.minigame.dir, speed: w.minigame.speed, halfW: w.minigame.halfW }];
    for (let i = 0; i < 2000 && w.minigame.phase === 'play' && w.minigame.stage < 2; i++) {
      const before = w.minigame.stage; step(w, bot.cmd(w));
      if (w.minigame.stage !== before) seen.push({ dir: w.minigame.dir, speed: w.minigame.speed, halfW: w.minigame.halfW });
    }
    expect(seen.length).toBe(3);
    expect(seen[1].dir).toBe(-seen[0].dir); expect(seen[2].dir).toBe(seen[0].dir);
    expect(seen[1].speed).toBeGreaterThan(seen[0].speed); expect(seen[2].speed).toBeGreaterThan(seen[1].speed);
    expect(seen[1].halfW).toBeLessThan(seen[0].halfW); expect(seen[2].halfW).toBeLessThan(seen[1].halfW);
  });
  test('빗나가면 실수 + 다이얼이 튀지만, 시간이 남아 있으면 2번 이상 빗나가도 계속 시도할 수 있다', () => {
    const w = withKind('dial');
    const away = () => { const mg = w.minigame; let d = Math.abs(mg.pos - mg.target) % 1; d = d > 0.5 ? 1 - d : d; return d > mg.halfW + 0.05; };
    for (let i = 0; i < 300 && !away(); i++) step(w, 0);
    const pos0 = w.minigame.pos;
    press(w, BTN.FIRE);
    expect(w.minigame.mistakes).toBe(1);
    expect(Math.abs(w.minigame.pos - pos0)).toBeGreaterThan(0.1);
    for (let i = 0; i < 300 && !away(); i++) step(w, 0);
    step(w, 0); press(w, BTN.FIRE);
    expect(w.minigame.mistakes).toBe(2);
    expect(w.minigame.phase).toBe('play');
    expect(w.minigame.ticks).toBeGreaterThan(0);
  });
});

describe('CIRCUIT TAP(wire)', () => {
  test('레벨에 따라 불꽃 수·미끼 수·속도가 상승하고, 미끼를 누르면 실수, 그냥 보내면 괜찮다', () => {
    const w = withKind('wire'), mg = w.minigame;
    expect(mg.pulses.length).toBe(4);
    expect(mg.pulses.filter((p) => p.decoy).length).toBe(1);
    expect(mg.pulses[0].decoy).toBe(false);
    const w20 = createWorld({ ...def, id: 'stage20' }, 3);
    startMinigame(w20, 'wire');
    expect(w20.minigame.pulses.length).toBe(7);
    expect(w20.minigame.pulses.filter((p) => p.decoy).length).toBe(2);
    expect(w20.minigame.pulses[0].speed).toBeGreaterThan(mg.pulses[0].speed);
    expect(w20.minigame.halfW).toBeLessThan(mg.halfW);
    const decoy = mg.pulses.find((p) => p.decoy);
    decoy.y = mg.targetY;
    const before = w.minigame.mistakes;
    press(w, [BTN.LEFT, BTN.UP, BTN.RIGHT][decoy.ch]);
    expect(w.minigame.mistakes).toBe(before + 1);
  });
  test('진짜 불꽃을 놓치면 실수하고 시간이 남으면 회로를 다시 시도한다, 미끼가 지나가는 건 실수가 아니다', () => {
    const w = withKind('wire');
    const reals = () => w.minigame.pulses.filter((p) => !p.decoy && p.gone).length;
    for (let i = 0; i < 600 && w.minigame.phase === 'play' && reals() < 1; i++) step(w, 0);
    expect(w.minigame.mistakes).toBe(1);
    expect(w.minigame.phase).toBe('play');
    for (let i = 0; i < 600 && w.minigame.phase === 'play' && w.minigame.mistakes < 2; i++) step(w, 0);
    expect(w.minigame.mistakes).toBeGreaterThanOrEqual(2);
    expect(w.minigame.phase).toBe('play');
    idle(w, w.minigame.maxTicks + 5);
    expect(w.minigame?.result ?? 'lose').toBe('lose');
  });
});

describe('CODE SCAN(code)', () => {
  test('5자리 코드를 한 번에 하나씩 보여 준다(동시에 둘 이상 켜지지 않음)', () => {
    const w = withKind('code');
    expect(w.minigame.seq.length).toBe(5);
    const lit = [];
    for (let i = 0; i < 400 && w.minigame.showing; i++) { step(w, 0); lit.push(w.minigame.lit); }
    const order = lit.filter((x, i) => x !== null && x !== lit[i - 1]);
    expect(order).toEqual([0, 1, 2, 3, 4]);
  });
  test('틀리면 코드를 다시 보여 주고 처음부터, 시간이 남아 있으면 여러 번 틀려도 계속 시도 가능', () => {
    const w = withKind('code');
    for (let i = 0; i < 400 && w.minigame.showing; i++) step(w, 0);
    const wrong = (b) => (b === BTN.LEFT ? BTN.RIGHT : BTN.LEFT);
    press(w, w.minigame.seq[0]); step(w, 0);
    press(w, wrong(w.minigame.seq[1]));
    expect(w.minigame.mistakes).toBe(1);
    expect(w.minigame.index).toBe(0);
    expect(w.minigame.showing).toBe(true);
    for (let i = 0; i < 400 && w.minigame.showing; i++) step(w, 0);
    press(w, wrong(w.minigame.seq[0]));
    expect(w.minigame.mistakes).toBe(2);
    expect(w.minigame.phase).toBe('play');
    expect(w.minigame.showing).toBe(true);
  });
});

describe('LASER GRAB(dodge)', () => {
  test('레이저 4종: 낮은 빔·높은 빔·깜박이는 커튼·빠른 낮은 빔', () => {
    const w = withKind('dodge');
    expect(w.minigame.lasers.map((l) => l.type).sort()).toEqual(['curtain', 'high', 'low', 'low']);
    const curtain = w.minigame.lasers.find((l) => l.type === 'curtain');
    const states = new Set();
    for (let i = 0; i < 200; i++) { step(w, 0); states.add(w.minigame.lasers.find((l) => l.type === 'curtain').on); }
    expect([...states].sort()).toEqual([false, true]);
    expect(curtain).toBeTruthy();
  });
  test('레이저에 맞으면 출발점으로 밀려나며, 시간이 남아 있으면 여러 번 맞아도 계속 시도 가능', () => {
    const w = withKind('dodge'), start = w.minigame.startX;
    for (let i = 0; i < 400 && w.minigame.mistakes === 0; i++) step(w, BTN.RIGHT);
    expect(w.minigame.mistakes).toBe(1);
    expect(w.minigame.x).toBe(start);
    for (let i = 0; i < 400 && w.minigame.mistakes === 1; i++) step(w, BTN.RIGHT);
    expect(w.minigame.mistakes).toBe(2);
    expect(w.minigame.phase).toBe('play');
    expect(w.minigame.x).toBe(start);
  });
});

describe('LOCKPICK(pins) — 새 미니게임', () => {
  test('핀 4개가 서로 다른 속도로 오르내리고, 전단선에서 누르면 고정, 빗나가면 앞 핀이 떨어진다', () => {
    const w = withKind('pins'), mg = w.minigame;
    expect(mg.pins.length).toBe(4);
    expect(new Set(mg.pins.map((p) => p.speed)).size).toBe(4);
    const inBand = () => { const h = w.minigame.pins[w.minigame.index].h; return h >= w.minigame.band[0] && h <= w.minigame.band[1]; };
    for (let i = 0; i < 400 && !inBand(); i++) step(w, 0);
    press(w, BTN.FIRE);
    expect(w.minigame.index).toBe(1);
    expect(w.minigame.pins[0].set).toBe(true);
    for (let i = 0; i < 400 && inBand(); i++) step(w, 0);
    step(w, 0); press(w, BTN.FIRE);
    expect(w.minigame.mistakes).toBe(1);
    expect(w.minigame.index).toBe(0);
    expect(w.minigame.pins[0].set).toBe(false);
  });
});
