import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { killEnemy } from '../../src/sim/combat.js';
import { startMinigame } from '../../src/sim/minigame.js';
import { createBot } from '../../src/dev/bot.js';
import { BTN } from '../../src/sim/input.js';
import { CARD_TICKS, CARD_DROP_CHANCE, DEATH_TICKS, COL_PX, DOORWAY_MARGIN_PX, CALL_RANGE_PX } from '../../src/sim/constants.js';

const camDef = { ...mini, lights: [], doors: [...mini.doors, { floor: 1, col: 3, kind: 'red' }], cameras: [{ floor: 1, from: 3, to: 0 }] };
const run = (w, n, cmd = 0) => { const evs = []; for (let i = 0; i < n; i++) { step(w, typeof cmd === 'function' ? cmd(i) : cmd); evs.push(...w.events); } return evs; };
const drops = (w) => w.items.filter((i) => i.kind === 'card' && i.dropped);

describe('직원 카드', () => {
  test('20초짜리, 떨어뜨릴 확률 10%', () => {
    expect(CARD_TICKS).toBe(3600);
    expect(CARD_DROP_CHANCE).toBe(0.1);
  });

  test('카메라·레이저가 있는 스테이지에서 적이 쓰러지면 약 10% 확률로 카드를 떨어뜨린다', () => {
    let n = 0, total = 0;
    for (let s = 1; s <= 40; s++) {
      const w = createWorld(camDef, s);
      for (let k = 0; k < 25; k++) { const e = createEnemy(w, { floor: 1, x: 800 }); killEnemy(w, e, 'shot'); total += 1; }
      n += drops(w).length;
    }
    expect(n / total).toBeGreaterThan(0.06); expect(n / total).toBeLessThan(0.14);
  });

  test('카메라·레이저가 없는 스테이지는 난수를 뽑지 않는다(예전 리플레이 그대로)', () => {
    const w = createWorld({ ...mini, lights: [] }, 5), before = JSON.stringify(w.rng);
    for (let k = 0; k < 30; k++) killEnemy(w, createEnemy(w, { floor: 1, x: 800 }), 'shot');
    expect(JSON.stringify(w.rng)).toBe(before);
    expect(drops(w).length).toBe(0);
  });

  test('통로나 호출 범위에서 쓰러지면 카드는 옆 복도로 떨어진다(주울 수 있는 자리)', () => {
    for (let s = 1; s <= 300; s++) {
      const w = createWorld(camDef, s);
      killEnemy(w, createEnemy(w, { floor: 1, x: 5 * COL_PX + 60 }), 'shot');
      const c = drops(w)[0];
      if (!c) continue;
      expect(Math.abs(c.x - (5 * COL_PX + 45))).toBeGreaterThan(COL_PX / 2 + DOORWAY_MARGIN_PX + CALL_RANGE_PX);
      return;
    }
    throw new Error('no drop in 300 seeds');
  });

  test('엎드려 주우면 20초 동안 카드, 다시 주우면 20초로 채움, 죽으면 사라짐', () => {
    const w = createWorld(camDef, 1); w.spawnT = 1e9;
    w.items.push({ kind: 'card', floor: 1, x: 800, taken: false, dropped: true });
    Object.assign(w.player, { floor: 1, x: 800, state: 'idle' });
    const evs = run(w, 3, BTN.DOWN);
    expect(evs.find((e) => e.type === 'itemPickup')).toMatchObject({ kind: 'card' });
    expect(w.player.cardT).toBeGreaterThan(CARD_TICKS - 4);
    run(w, 100);
    w.items.push({ kind: 'card', floor: 1, x: 800, taken: false, dropped: true });
    run(w, 2, BTN.DOWN);
    expect(w.player.cardT).toBeGreaterThan(CARD_TICKS - 3);
    w.player.state = 'dead'; w.player.deadT = DEATH_TICKS - 1; run(w, 1);
    expect(w.player.cardT).toBe(0);
  });

  test('카드 시간은 틱마다 줄어 0에서 멈춘다', () => {
    const w = createWorld(camDef, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: 900, state: 'idle', cardT: 5 });
    run(w, 10);
    expect(w.player.cardT).toBe(0);
  });

  test('스테이지에 놓인 카드 아이템(kind card)도 주울 수 있다', () => {
    const w = createWorld({ ...camDef, items: [{ floor: 1, col: 8, kind: 'card' }] }, 1); w.spawnT = 1e9;
    Object.assign(w.player, { floor: 1, x: 765, state: 'idle' });
    run(w, 3, BTN.DOWN);
    expect(w.player.cardT).toBeGreaterThan(0);
  });

  test('미니게임에 성공하면 카드도 받는다', () => {
    const def = { ...mini, doors: [...mini.doors, { floor: 1, col: 7, kind: 'hidden' }] };
    const w = createWorld(def, 3); w.spawnT = 1e9; w.doors.find((d) => d.kind === 'hidden').revealed = true;
    Object.assign(w.player, { floor: 1, x: 675, state: 'idle' }); w.prevCmd = 0; step(w, BTN.UP);
    startMinigame(w, 'dial');
    const bot = createBot();
    for (let i = 0; i < 2000 && w.minigame?.phase === 'play'; i++) step(w, bot.cmd(w));
    expect(w.minigame.result).toBe('win');
    expect(w.player.cardT).toBe(CARD_TICKS);
  });
});
