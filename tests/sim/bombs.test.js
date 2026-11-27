import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { createBuilding } from '../../src/sim/building.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { BTN } from '../../src/sim/input.js';
import { BOMB_HALF_W, BOMB_CLEAR_PX, DEATH_TICKS, COL_PX } from '../../src/sim/constants.js';

// mini: shaft A col 5 (0-2). Bomb on floor 1 col 8 (x 765); the player walks right from x 600.
const def = { ...mini, lights: [], bombs: [{ floor: 1, col: 8 }] };
const BX = 765;
const world = (o = {}) => { const w = createWorld(def, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: 600, facing: 1, state: 'idle' }, o); w.prevCmd = 0; return w; };
const run = (w, n, cmd = 0) => { const evs = []; for (let i = 0; i < n; i++) { step(w, typeof cmd === 'function' ? cmd(i) : cmd); evs.push(...w.events); } return evs; };

describe('복도 폭탄', () => {
  test('상수: 폭이 좁고 점프 높이(110px)면 넘을 수 있다', () => {
    expect(BOMB_HALF_W).toBeLessThan(COL_PX / 2);
    expect(BOMB_CLEAR_PX).toBeLessThan(110);
  });

  test('검증: 통로 칸, 서는 통로 옆 칸(차에서 내리는 자리), 문·출구·시작 칸, 아이템 칸, 중복은 오류', () => {
    expect(() => createBuilding(def)).not.toThrow();
    const bad = (bombs, extra = {}) => () => createBuilding({ ...mini, ...extra, bombs });
    expect(bad([{ floor: 1, col: 5 }])).toThrow(/bomb/);        // shaft column
    expect(bad([{ floor: 1, col: 4 }])).toThrow(/bomb/);        // beside the doorway
    expect(bad([{ floor: 1, col: 1 }])).toThrow(/bomb/);        // red door
    expect(bad([{ floor: 0, col: 10 }])).toThrow(/bomb/);       // exit
    expect(bad([{ floor: 2, col: 2 }])).toThrow(/bomb/);        // spawn
    expect(bad([{ floor: 1, col: 8 }, { floor: 1, col: 8 }])).toThrow(/bomb/);
    expect(bad([{ floor: 1, col: 8 }], { items: [{ floor: 1, col: 8, kind: 'armor' }] })).toThrow(/bomb/);
  });

  test('그냥 걸어가면 폭발해서 죽는다(bombBlast, cause bomb)', () => {
    const w = world();
    const evs = run(w, 120, BTN.RIGHT);
    expect(evs.some((e) => e.type === 'bombBlast' && e.floor === 1 && e.col === 8)).toBe(true);
    expect(evs.find((e) => e.type === 'playerDown')).toMatchObject({ cause: 'bomb' });
  });

  test('걸으면서 점프하면 넘어간다', () => {
    const w = world({ x: BX - 120 });
    run(w, 1, BTN.RIGHT | BTN.JUMP);
    const evs = run(w, 60, BTN.RIGHT);
    expect(evs.some((e) => e.type === 'playerDown')).toBe(false);
    expect(w.player.x).toBeGreaterThan(BX + BOMB_HALF_W);
  });

  test('너무 늦게 뛰면(낮을 때 폭탄 위) 죽는다', () => {
    const w = world({ x: BX - BOMB_HALF_W - 4 });
    const evs = run(w, 40, (i) => (i === 0 ? BTN.RIGHT | BTN.JUMP : BTN.RIGHT));
    expect(evs.some((e) => e.type === 'playerDown' && e.cause === 'bomb')).toBe(true);
  });

  test('엎드리기로는 못 지나가고, 옆에 서 있는 것만으로는 안 터진다', () => {
    const w = world({ x: BX - BOMB_HALF_W - 10 });
    run(w, 30);
    expect(w.player.state).toBe('idle');
    run(w, 30, BTN.DOWN);
    expect(w.player.state).toBe('duck');
  });

  test('방탄으로는 막지 못한다', () => {
    const w = world({ armorT: 1000, armorItem: true });
    const evs = run(w, 120, BTN.RIGHT);
    expect(evs.some((e) => e.type === 'playerDown' && e.cause === 'bomb')).toBe(true);
  });

  test('터진 폭탄은 사라졌다가, 재시작할 때 다시 설치된다', () => {
    const w = world();
    for (let i = 0; i < 120 && !w.events.some((e) => e.type === 'bombBlast'); i++) step(w, BTN.RIGHT);
    expect(w.bombs[0].armed).toBe(false);
    run(w, DEATH_TICKS + 2);
    expect(w.player.state).toBe('idle');
    expect(w.bombs[0].armed).toBe(true);
  });

  test('적은 폭탄 위를 그냥 지나간다', () => {
    const w = world({ state: 'door', doorT: -1e9 });
    const e = createEnemy(w, { floor: 1, x: BX - 60, facing: 1 }); Object.assign(e, { state: 'walk', cooldown: 999 });
    run(w, 60);
    expect(e.state).not.toBe('dead');
    expect(w.bombs[0].armed).toBe(true);
  });

  test('다른 층의 폭탄은 상관없다', () => {
    const w = world({ floor: 2, x: BX });
    run(w, 10);
    expect(w.player.state).toBe('idle');
  });

  test('폭탄 상태는 월드 해시에 들어간다', () => {
    const a = world(), b = world();
    b.bombs[0].armed = false;
    expect(worldHash(a)).not.toBe(worldHash(b));
  });

  test('bombs가 없는 스테이지도 그대로', () => {
    expect(createWorld(mini, 1).bombs).toEqual([]);
  });
});
