import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { createBuilding } from '../../src/sim/building.js';
import { killPlayer } from '../../src/sim/combat.js';
import { BTN } from '../../src/sim/input.js';
import { ITEM_KINDS } from '../../src/sim/items.js';
import { DEATH_TICKS, ITEM_REACH_PX } from '../../src/sim/constants.js';

// mini: shaft A col 5 (centre 495, call range to 495 ± 115). Item on floor 1 col 2 (x 225), away from it.
const def = { ...mini, items: [{ floor: 1, col: 2, kind: 'armor' }] };
const IX = 225;
const world = () => { const w = createWorld(def, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: IX + 30, facing: -1, state: 'idle' }); return w; };
const run = (w, n, cmd = 0) => { const evs = []; for (let i = 0; i < n; i++) { step(w, cmd); evs.push(...w.events); } return evs; };

describe('바닥 아이템', () => {
  test('종류 표: armor가 첫 종류', () => {
    expect(Object.keys(ITEM_KINDS)).toEqual(['armor', 'card']);
  });

  test('검증: 통로 칸·호출 범위 안, 모르는 종류, 같은 층 같은 칸 중복은 오류', () => {
    expect(() => createBuilding(def)).not.toThrow();
    expect(() => createBuilding({ ...mini, items: [{ floor: 1, col: 5, kind: 'armor' }] })).toThrow(/item/);   // shaft column
    expect(() => createBuilding({ ...mini, items: [{ floor: 1, col: 4, kind: 'armor' }] })).toThrow(/item/);   // call range (x 405)
    expect(() => createBuilding({ ...mini, items: [{ floor: 1, col: 2, kind: 'jetpack' }] })).toThrow(/item/);
    expect(() => createBuilding({ ...mini, items: [{ floor: 1, col: 2, kind: 'armor' }, { floor: 1, col: 2, kind: 'armor' }] })).toThrow(/item/);
    // a floor the shaft does not serve: col 4 is fine there (mini's shaft runs 0-2, so use a short shaft)
    const short = { ...mini, shafts: [{ ...mini.shafts[0], minFloor: 0, maxFloor: 1, startFloor: 1 }], spawn: { floor: 1, col: 2 } };
    expect(() => createBuilding({ ...short, items: [{ floor: 2, col: 4, kind: 'armor' }] })).not.toThrow();
  });

  test('서 있거나 걸어서는 못 줍고, 엎드리면 줍는다(itemPickup)', () => {
    const w = world();
    run(w, 10);
    expect(w.items[0].taken).toBe(false);
    const evs = run(w, 3, BTN.DOWN);
    expect(w.player.state).toBe('duck');
    expect(w.items[0].taken).toBe(true);
    expect(w.player.armorItem).toBe(true);
    expect(evs.some((e) => e.type === 'itemPickup' && e.kind === 'armor')).toBe(true);
  });

  test(`${'ITEM_REACH_PX'} 밖에서 엎드리면 못 줍는다`, () => {
    const w = world(); w.player.x = IX + ITEM_REACH_PX + 5;
    run(w, 5, BTN.DOWN);
    expect(w.items[0].taken).toBe(false);
  });

  test('이미 방탄을 갖고 있으면 줍지 않고 바닥에 남는다', () => {
    const w = world(); w.player.armorItem = true;
    run(w, 5, BTN.DOWN);
    expect(w.items[0].taken).toBe(false);
  });

  test('죽어도 주운 아이템은 다시 생기지 않는다(보호막은 사라짐)', () => {
    const w = world();
    run(w, 3, BTN.DOWN);
    killPlayer(w, 'crush'); run(w, DEATH_TICKS + 2);
    expect(w.player.armorItem).toBe(false);
    expect(w.items[0].taken).toBe(true);
  });

  test('엘리베이터 안에서는 줍지 못한다', () => {
    const w = world();
    Object.assign(w.player, { state: 'ride', ridingShaft: 'A', x: 495 });
    w.items[0].floor = 1;
    run(w, 3, BTN.DOWN);
    expect(w.items[0].taken).toBe(false);
  });

  test('아이템 상태는 월드 해시에 들어간다', () => {
    const a = world(), b = world();
    b.items[0].taken = true;
    expect(worldHash(a)).not.toBe(worldHash(b));
  });

  test('items가 없는 스테이지도 그대로 동작', () => {
    const w = createWorld(mini, 1);
    expect(w.items).toEqual([]);
    run(w, 5, BTN.DOWN);
  });
});
