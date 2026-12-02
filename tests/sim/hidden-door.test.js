import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { createBuilding } from '../../src/sim/building.js';
import { BTN } from '../../src/sim/input.js';
import { ARMOR_TICKS, DARK_TICKS, SCORE } from '../../src/sim/constants.js';

// mini + a hidden door on floor 1 col 7 (x 675); floor 1's light hangs at col 8 (x 765)
const def = { ...mini, doors: [...mini.doors, { floor: 1, col: 7, kind: 'hidden' }] };
const HX = 675;
const world = () => { const w = createWorld(def, 1); w.spawnT = 1e9; Object.assign(w.player, { floor: 1, x: 600, facing: 1, state: 'idle' }); return w; };
const hidden = (w) => w.doors.find((d) => d.kind === 'hidden');
const run = (w, n, cmd = 0) => { const evs = []; for (let i = 0; i < n; i++) { step(w, cmd); evs.push(...w.events); } return evs; };
const shootLight = (w) => { step(w, BTN.JUMP); run(w, 8); step(w, BTN.FIRE); return run(w, 60); };
const enter = (w) => { Object.assign(w.player, { x: HX, state: 'idle' }); w.prevCmd = 0; step(w, BTN.UP); };

describe('히든문', () => {
  test('전등이 없는 층에 히든문을 두면 빌딩 검증 오류', () => {
    expect(() => createBuilding({ ...mini, doors: [{ floor: 2, col: 7, kind: 'hidden' }] })).toThrow(/hidden/);
    expect(() => createBuilding(def)).not.toThrow();
  });

  test('드러나기 전에는 들어갈 수 없다(문서 수에도 안 들어감)', () => {
    const w = world();
    expect(hidden(w).revealed).toBe(false);
    expect(w.docs.total).toBe(1);
    enter(w);
    expect(w.player.state).not.toBe('door');
    expect(hidden(w).used).toBe(false);
  });

  test('그 층 전등이 떨어지면 드러나고(hiddenReveal), 불이 돌아와도 계속 드러나 있다', () => {
    const w = world();
    const evs = shootLight(w);
    expect(evs.some((e) => e.type === 'hiddenReveal' && e.floor === 1 && e.col === 7)).toBe(true);
    expect(hidden(w).revealed).toBe(true);
    run(w, DARK_TICKS + 10);
    expect(w.floors[1].darkTicks).toBe(0);
    expect(hidden(w).revealed).toBe(true);
  });

  test('다른 층이 어두워져도 드러나지 않는다', () => {
    const w = world();
    w.floors[2].darkTicks = DARK_TICKS;
    run(w, 5);
    expect(hidden(w).revealed).toBe(false);
  });

  test('드러난 히든문: ▲로 들어가면 보너스 + 미니게임 시작, 실패 시 방탄 미적용, 한 번만', () => {
    const w = world();
    shootLight(w);
    const score0 = w.score;
    enter(w);
    expect(w.player.state).toBe('door');
    expect(w.events.some((e) => e.type === 'hiddenDoor')).toBe(true);
    expect(w.player.armorT).toBe(0);
    expect(w.score - score0).toBe(SCORE.hidden);
    expect(w.docs.collected).toBe(0);
    expect(w.minigame).not.toBeNull();
    // 미니게임을 그냥 두면 제한 시간(최대 1440틱) + 결과 화면 뒤에 방탄 없이 복도로 나온다
    for (let i = 0; i < 1600 && w.minigame; i++) step(w, 0);
    expect(w.player.state).toBe('idle');
    expect(w.minigame).toBeNull();
    expect(w.player.armorT).toBe(0);
    enter(w);
    expect(w.player.state).not.toBe('door');
    expect(w.player.armorT).toBe(0);
  });

  test('히든문 상태는 월드 해시에 들어간다', () => {
    const a = world(), b = world();
    hidden(b).revealed = true;
    expect(worldHash(a)).not.toBe(worldHash(b));
  });
});
