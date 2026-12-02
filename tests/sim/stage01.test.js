import { test, expect, describe } from 'vitest';
import stage01 from '../../stages/stage01.json';
import mini from '../fixtures/mini.json';
import { createWorld, step } from '../../src/sim/world.js';
import { loadStage } from '../../src/game/stages.js';
import { BTN } from '../../src/sim/input.js';
import { killPlayer } from '../../src/sim/combat.js';
import { DEATH_TICKS, LIVES, STAGE_SECONDS, SCORE, TICK_HZ } from '../../src/sim/constants.js';

// floors reachable from the spawn through shafts (corridors span the whole width)
function reachableFloors(def) {
  const seen = new Set([def.spawn.floor]), queue = [def.spawn.floor];
  while (queue.length) {
    const f = queue.shift();
    for (const s of def.shafts) if (f >= s.minFloor && f <= s.maxFloor) for (let g = s.minFloor; g <= s.maxFloor; g++) if (!seen.has(g)) { seen.add(g); queue.push(g); }
  }
  return seen;
}

describe('stage01', () => {
  test('15층, manual 2 + auto 1, 빨간 문 5, 전등 6, 옥상에서 시작', () => {
    expect(stage01.floors).toBe(15);
    expect(stage01.shafts.map((s) => s.kind).sort()).toEqual(['auto', 'manual', 'manual']);
    expect(stage01.doors.filter((d) => d.kind === 'red').length).toBe(5);
    expect(stage01.lights.length).toBe(6);
    expect(stage01.spawn.floor).toBe(stage01.floors - 1);
  });

  test('stage01: 모든 빨간 문과 탈출 칸이 통로로 도달 가능하다', () => {
    const r = reachableFloors(stage01);
    for (const d of stage01.doors.filter((d) => d.kind === 'red')) expect(r.has(d.floor), `red door floor ${d.floor}`).toBe(true);
    expect(r.has(stage01.exit.floor)).toBe(true);
  });

  test('stage01: 각 통로의 min/max 층이 빌딩 범위 안', () => {
    for (const s of stage01.shafts) {
      expect(s.minFloor).toBeGreaterThanOrEqual(0);
      expect(s.maxFloor).toBeLessThanOrEqual(stage01.floors - 1);
      expect(s.startFloor).toBeGreaterThanOrEqual(s.minFloor);
      expect(s.startFloor).toBeLessThanOrEqual(s.maxFloor);
    }
  });

  test('stage01: 문·전등·출구는 통로 칸에 있지 않고, 같은 층에서 겹치지 않는다', () => {
    const shaftCols = new Set(stage01.shafts.map((s) => s.col));
    const things = [...stage01.doors, { ...stage01.exit, kind: 'exit' }];
    for (const d of [...things, ...stage01.lights]) expect(shaftCols.has(d.col), JSON.stringify(d)).toBe(false);
    const keys = things.map((d) => `${d.floor}:${d.col}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('stage01: (난이도를 푼 뒤) createWorld가 받아들인다', () => { expect(() => createWorld(loadStage('stage01'), 1)).not.toThrow(); });
});

describe('목숨', () => {
  const world = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; return w; };
  test(`시작 목숨 ${3}`, () => { expect(LIVES).toBe(3); expect(world().lives).toBe(3); });

  test('목숨이 남아 있으면 lost 후 마지막으로 탄 엘리베이터 층에서 다시 시작, 모은 문서는 유지', () => {
    const w = world();
    for (let i = 0; i < 200 && Math.abs(w.player.x - 495) >= 27; i++) step(w, BTN.RIGHT); // board car A on floor 2
    step(w, 0);
    expect(w.player.state).toBe('ride');
    for (let i = 0; i < 300 && !(w.elevators[0].y === 1 && w.elevators[0].doors === 'open'); i++) step(w, w.elevators[0].y > 1.25 ? BTN.DOWN : 0);   // let go early enough: the car goes on to the next floor ahead
    step(w, BTN.LEFT); for (let i = 0; i < 50; i++) step(w, BTN.LEFT);   // walk to the red door on floor 1 (x 135)
    step(w, BTN.UP); for (let i = 0; i < 40; i++) step(w, 0);
    expect(w.docs.collected).toBe(1);
    w.enemies.push({ id: 99, floor: 1, x: 900, state: 'walk', facing: -1, cooldown: 0, stateT: 0, aimHigh: true, deadT: 0, animPhase: 0 });
    killPlayer(w, 'shot');
    let respawned = false;
    for (let i = 0; i < DEATH_TICKS + 2; i++) { step(w, 0); respawned ||= w.events.some((e) => e.type === 'respawn'); }
    expect(respawned).toBe(true);
    expect(w.status).toBe('playing');
    expect(w.lives).toBe(2);
    expect(w.player.state).toBe('idle');
    expect(w.player.floor).toBe(2);                      // the floor where car A was boarded
    expect(Math.abs(w.player.x - 495)).toBeGreaterThan(55); // in front of the shaft, not inside it
    expect(w.docs.collected).toBe(1);
    expect(w.doors[0].used).toBe(true);
    expect(w.enemies.length).toBe(0);
    expect(w.bullets.length).toBe(0);
  });

  test('마지막 목숨까지 잃으면 status lost', () => {
    const w = world();
    for (let life = 3; life >= 1; life--) { killPlayer(w, 'shot'); for (let i = 0; i < DEATH_TICKS + 1; i++) step(w, 0); }
    expect(w.status).toBe('lost');
    expect(w.lives).toBe(0);
  });
});

describe('점수', () => {
  test('문서 500, 적 100, lateBoard 200', () => {
    expect(SCORE).toEqual({ doc: 500, enemy: 100, lateBoard: 200, perSecondLeft: 10, hidden: 1000, seal: 200 });
    const w = createWorld(mini, 1); w.spawnT = 1e9;
    Object.assign(w.player, { floor: 1, x: 135 });
    step(w, BTN.UP);
    expect(w.score).toBe(500);
    w.enemies.push({ id: 7, floor: 1, x: 400, state: 'walk', facing: -1, cooldown: 999, stateT: 0, aimHigh: true, deadT: 0, animPhase: 0 });
    for (let i = 0; i < 40; i++) step(w, 0);
    for (let i = 0; i < 40 && w.enemies[0]?.state !== 'dead'; i++) step(w, i === 0 ? BTN.FIRE | BTN.RIGHT : BTN.RIGHT);
    expect(w.score).toBe(600);
  });

  test('탈출하면 남은 시간 초당 10점', () => {
    const w = createWorld(mini, 1); w.spawnT = 1e9;
    w.docs.collected = w.docs.total;
    Object.assign(w.player, { floor: 0, x: 900 });
    for (let i = 0; i < 9 && w.status === 'playing'; i++) step(w, BTN.RIGHT);
    expect(w.status).toBe('playing');
    step(w, BTN.UP);
    expect(w.status).toBe('won');
    const left = Math.max(0, Math.floor(STAGE_SECONDS - w.tick / TICK_HZ));
    expect(w.score).toBe(left * 10);
    expect(w.timeLeft).toBe(left);
  });
});
