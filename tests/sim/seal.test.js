import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { loadStage } from '../../src/game/stages.js';
import { killPlayer, killEnemy } from '../../src/sim/combat.js';
import { createEnemy } from '../../src/sim/enemy.js';
import { BTN } from '../../src/sim/input.js';
import { DEATH_TICKS, DOOR_ENTER_TICKS, SCORE, COL_PX } from '../../src/sim/constants.js';

// mini: blue door on floor 1 col 10 (x 945)
const BX = 945;
const world = () => { const w = createWorld(mini, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: BX, facing: 1, state: 'idle' }); w.prevCmd = 0; return w; };
const blue = (w) => w.doors.find((d) => d.kind === 'blue');
const run = (w, n, cmd = 0) => { const evs = []; for (let i = 0; i < n; i++) { step(w, cmd); evs.push(...w.events); } return evs; };

describe('파란 문 봉쇄', () => {
  test('▲로 들어가 빨간 문과 같은 시간 동안 안에 있다가 나오면 봉쇄(+점수)', () => {
    const w = world();
    expect(blue(w).sealed).toBe(false);
    step(w, BTN.UP);
    expect(w.player.state).toBe('door');
    expect(w.events.some((e) => e.type === 'doorSealed')).toBe(true);
    expect(blue(w).sealed).toBe(true);
    expect(w.score).toBe(SCORE.seal);
    expect(w.docs.collected).toBe(0);
    run(w, DOOR_ENTER_TICKS);
    expect(w.player.state).toBe('idle');
  });

  test('봉쇄된 문에는 다시 들어갈 수 없다', () => {
    const w = world(); blue(w).sealed = true;
    step(w, BTN.UP);
    expect(w.player.state).not.toBe('door');
  });

  test('적이 막 나오는 중(emerge)인 문에는 들어갈 수 없다', () => {
    const w = world();
    const e = createEnemy(w, { floor: 1, x: BX });
    expect(e.state).toBe('emerge');
    step(w, BTN.UP);
    expect(w.player.state).not.toBe('door');
    expect(blue(w).sealed).toBe(false);
  });

  test('봉쇄된 문에서는 적이 나오지 않는다(긴 실행)', () => {
    const w = createWorld(loadStage('stage01'), 3);
    Object.assign(w.player, { state: 'door', doorT: -1e9 });
    const sealedIdx = w.doors.map((d, i) => (d.kind === 'blue' ? i : -1)).filter((i) => i >= 0).slice(0, 3);
    for (const i of sealedIdx) w.doors[i].sealed = true;
    let spawns = 0;
    for (let i = 0; i < 20000; i++) {
      step(w, 0);
      for (const ev of w.events) if (ev.type === 'enemySpawn') { spawns++; expect(sealedIdx).not.toContain(ev.door); }
      if (w.tick % 300 === 0) for (const e of w.enemies) killEnemy(w, e, 'test');
    }
    expect(spawns).toBeGreaterThan(5);
  });

  test('파란 문이 모두 봉쇄되면 적 생성은 오류 없이 건너뛴다', () => {
    const w = createWorld(loadStage('stage01'), 4);
    Object.assign(w.player, { state: 'door', doorT: -1e9 });
    for (const d of w.doors) if (d.kind === 'blue') d.sealed = true;
    const evs = run(w, 5000);
    expect(evs.some((e) => e.type === 'enemySpawn')).toBe(false);
    expect(w.enemies.length).toBe(0);
  });

  test('죽고 재시작해도 봉쇄는 유지', () => {
    const w = world();
    step(w, BTN.UP); run(w, DOOR_ENTER_TICKS + 1);
    killPlayer(w, 'crush'); run(w, DEATH_TICKS + 2);
    expect(w.player.state).toBe('idle');
    expect(blue(w).sealed).toBe(true);
  });

  test('빨간 문과 히든문은 지금처럼(봉쇄 아님)', () => {
    const w = world();
    Object.assign(w.player, { x: 1 * COL_PX + COL_PX / 2 });   // red door col 1
    step(w, BTN.UP);
    expect(w.docs.collected).toBe(1);
    expect(blue(w).sealed).toBe(false);
  });

  test('봉쇄 상태는 월드 해시에 들어간다', () => {
    const a = world(), b = world();
    blue(b).sealed = true;
    expect(worldHash(a)).not.toBe(worldHash(b));
  });
});
