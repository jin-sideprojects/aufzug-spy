import { test, expect, describe, afterEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { jumpHeight } from '../../src/sim/player.js';
import { TUNING, JUMP_TICKS, JUMP_HEIGHT_PX } from '../../src/sim/constants.js';
import { BTN } from '../../src/sim/input.js';
import { randomCmds, run } from './helpers.js';

const saved = JSON.parse(JSON.stringify(TUNING));
afterEach(() => { Object.assign(TUNING, JSON.parse(JSON.stringify(saved))); });

describe('A1. 점프 높이는 엔진에 상관없이 같은 값(삼각함수 없음)', () => {
  test('포물선 4·H·t·(1-t), t = jumpT/JUMP_TICKS — 정확한 산술', () => {
    for (let j = 0; j <= JUMP_TICKS; j++) {
      const t = j / JUMP_TICKS;
      expect(jumpHeight({ state: 'jump', jumpT: j })).toBe(4 * JUMP_HEIGHT_PX * t * (1 - t));
    }
    expect(jumpHeight({ state: 'jump', jumpT: JUMP_TICKS / 2 })).toBe(JUMP_HEIGHT_PX);
    expect(jumpHeight({ state: 'idle', jumpT: 5 })).toBe(0);
  });
  test('src/sim에 Math.sin/cos/tan/exp/log/pow 없음(엔진마다 끝자리가 다를 수 있는 함수)', () => {
    const dir = new URL('../../src/sim/', import.meta.url);
    for (const f of readdirSync(dir)) expect(readFileSync(new URL(f, dir), 'utf8'), f).not.toMatch(/Math\.(sin|cos|tan|exp|log|pow|atan|hypot)\b/);
  });
});

describe('A2. TUNING은 월드를 만들 때 고정되어 해시에 들어간다', () => {
  test('world.tuning은 TUNING의 복사본, 이후 TUNING을 바꿔도 그 월드는 그대로', () => {
    const w = createWorld(mini, 1);
    expect(w.tuning).toEqual(saved);
    expect(w.tuning).not.toBe(TUNING);
    expect(w.tuning.ELEV_SPEED).not.toBe(TUNING.ELEV_SPEED);
    const cmds = randomCmds(600, 5);
    const a = createWorld(mini, 3), b = createWorld(mini, 3);
    for (let i = 0; i < 300; i++) { step(a, cmds[i]); step(b, cmds[i]); }
    TUNING.ELEV_SPEED.manual = 4.5; TUNING.ELEV_BRAKE = 5;   // e.g. a dev slider moved mid-run
    for (let i = 300; i < 600; i++) { step(a, cmds[i]); }
    Object.assign(TUNING, JSON.parse(JSON.stringify(saved)));
    for (let i = 300; i < 600; i++) { step(b, cmds[i]); }
    expect(worldHash(a)).toBe(worldHash(b));
  });
  test('다른 TUNING으로 만든 월드는 해시가 다르다(리플레이가 조정값을 들고 다님)', () => {
    const a = createWorld(mini, 1);
    TUNING.STOP_ASSIST = 0.1;
    const b = createWorld(mini, 1);
    expect(worldHash(a)).not.toBe(worldHash(b));
  });
  test('엘리베이터는 월드의 tuning으로 움직인다', () => {
    const w = createWorld(mini, 1); w.spawnT = 1e9;
    w.tuning.ELEV_SPEED.manual = 1;  w.tuning.ELEV_ACCEL = 1000;
    Object.assign(w.elevators[0], { y: 2, doors: 'closed', rider: 'player' });
    Object.assign(w.player, { state: 'ride', ridingShaft: 'A', floor: 2, x: 495 });
    for (let i = 0; i < 10; i++) step(w, BTN.DOWN);
    expect(w.elevators[0].vy).toBeCloseTo(-1, 9);
  });
});

test('결정론 유지', () => { const c = randomCmds(900, 8); expect(run(mini, 2, c)).toBe(run(mini, 2, c)); });
