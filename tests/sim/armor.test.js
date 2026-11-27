import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { fireBullet, killPlayer } from '../../src/sim/combat.js';
import { BTN } from '../../src/sim/input.js';
import { ARMOR_TICKS, DEATH_TICKS } from '../../src/sim/constants.js';

const world = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: 600, facing: 1, state: 'idle' }); return w; };
const shootAtPlayer = (w, high = true) => fireBullet(w, { owner: 'enemy', floor: 1, x: 900, facing: -1, high });
const run = (w, n, cmd = 0) => { const evs = []; for (let i = 0; i < n; i++) { step(w, cmd); evs.push(...w.events); } return evs; };

describe('방탄(보호막)', () => {
  test('시작 상태: 방탄 없음, 30초 = 1800틱', () => {
    const w = world();
    expect(ARMOR_TICKS).toBe(1800);
    expect(w.player.armorT).toBe(0);
    expect(w.player.armorItem).toBe(false);
  });

  test('시간 방탄은 몇 발이든 막고, 시간은 그대로 줄어든다', () => {
    const w = world(); w.player.armorT = 600;
    shootAtPlayer(w); let evs = run(w, 30);
    shootAtPlayer(w); evs = evs.concat(run(w, 30));
    expect(w.player.state).not.toBe('dead');
    expect(evs.filter((e) => e.type === 'armorBlock' && e.source === 'timed').length).toBe(2);
    expect(w.player.armorT).toBe(600 - 60);
    expect(w.bullets.length).toBe(0);
  });

  test('시간 방탄은 ARMOR_TICKS 뒤 꺼지고, 그 뒤 총알에는 맞는다', () => {
    const w = world(); w.player.armorT = ARMOR_TICKS;
    run(w, ARMOR_TICKS);
    expect(w.player.armorT).toBe(0);
    shootAtPlayer(w); run(w, 30);
    expect(w.player.state).toBe('dead');
  });

  test('방탄 아이템은 1발을 막고 사라진다', () => {
    const w = world(); w.player.armorItem = true;
    shootAtPlayer(w); const evs = run(w, 30);
    expect(w.player.state).not.toBe('dead');
    expect(w.player.armorItem).toBe(false);
    expect(evs.some((e) => e.type === 'armorBlock' && e.source === 'item')).toBe(true);
    shootAtPlayer(w); run(w, 30);
    expect(w.player.state).toBe('dead');
  });

  test('둘 다 있으면 시간 방탄이 막고 아이템은 남는다', () => {
    const w = world(); w.player.armorT = 300; w.player.armorItem = true;
    shootAtPlayer(w); run(w, 30);
    expect(w.player.armorItem).toBe(true);
    expect(w.player.state).not.toBe('dead');
  });

  test('엎드려 피한 높은 총알은 아이템을 쓰지 않는다', () => {
    const w = world(); w.player.armorItem = true; w.player.x = 300;        // out of the shaft's call range, so ▼ ducks
    shootAtPlayer(w, true); run(w, 60, BTN.DOWN);
    expect(w.player.state).toBe('duck');
    expect(w.player.armorItem).toBe(true);
  });

  test('깔림은 막지 못한다', () => {
    const w = world(); w.player.armorT = 600; w.player.armorItem = true;
    killPlayer(w, 'crush');
    expect(w.player.state).toBe('dead');
  });

  test('죽으면 시간 방탄도 아이템도 사라진다', () => {
    const w = world(); w.player.armorT = 600; w.player.armorItem = true;
    killPlayer(w, 'crush');
    run(w, DEATH_TICKS + 2);
    expect(w.player.state).toBe('idle');
    expect(w.player.armorT).toBe(0);
    expect(w.player.armorItem).toBe(false);
  });

  test('방탄 상태는 월드 해시에 들어간다', () => {
    const a = world(), b = world(), c = world();
    b.player.armorT = 1; c.player.armorItem = true;
    expect(new Set([worldHash(a), worldHash(b), worldHash(c)]).size).toBe(3);
  });
});
