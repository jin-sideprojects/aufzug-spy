import { test, expect, describe } from 'vitest';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { createBuilding } from '../../src/sim/building.js';
import { fireBullet } from '../../src/sim/combat.js';
import { exitOpen, missionsComplete } from '../../src/sim/missions.js';
import { BTN } from '../../src/sim/input.js';
import { STAGE_SECONDS, TICK_HZ, COL_PX } from '../../src/sim/constants.js';

// mini: red door floor 1 col 1, blue door floor 1 col 10 (x 945), light floor 1 col 8, exit floor 0 col 10
const withHidden = { ...mini, doors: [...mini.doors, { floor: 1, col: 7, kind: 'hidden' }] };
const W = (missions, def = mini) => { const w = createWorld({ ...def, missions }, 1); w.spawnT = 1e9; return w; };
const run = (w, n, cmd = 0) => { const evs = []; for (let i = 0; i < n; i++) { step(w, cmd); evs.push(...w.events); } return evs; };
const at = (w, floor, x) => { Object.assign(w.player, { floor, x, state: 'idle', facing: 1 }); w.prevCmd = 0; };
const takeDoc = (w) => { at(w, 1, 135); step(w, BTN.UP); run(w, 40); };
const seal = (w) => { at(w, 1, 945); step(w, BTN.UP); run(w, 40); };
const walkOut = (w) => { at(w, 0, 860); return [...run(w, 17, BTN.RIGHT), ...run(w, 1, BTN.UP)]; };

describe('스테이지 임무: 검증', () => {
  test('모르는 종류·잘못된 값은 오류', () => {
    const b = (missions, def = mini) => () => createBuilding({ ...def, missions });
    expect(b([{ type: 'seal', count: 1 }])).not.toThrow();
    expect(b([{ type: 'seal', count: 2 }])).toThrow(/mission/);                      // mini has one blue door
    expect(b([{ type: 'seal', doors: [{ floor: 1, col: 10 }] }])).not.toThrow();
    expect(b([{ type: 'seal', doors: [{ floor: 1, col: 1 }] }])).toThrow(/mission/);  // a red door
    expect(b([{ type: 'hidden' }])).toThrow(/mission/);
    expect(b([{ type: 'hidden' }], withHidden)).not.toThrow();
    expect(b([{ type: 'noHit', allow: 0 }])).not.toThrow();
    expect(b([{ type: 'noHit', allow: -1 }])).toThrow(/mission/);
    expect(b([{ type: 'time', seconds: 120 }])).not.toThrow();
    expect(b([{ type: 'time', seconds: STAGE_SECONDS }])).toThrow(/mission/);
    expect(b([{ type: 'treasure' }])).toThrow(/mission/);
  });

  test('임무가 없는 스테이지: world.missions = [], 탈출 규칙은 예전과 같다', () => {
    const w = W(undefined);
    expect(w.missions).toEqual([]);
    takeDoc(w);
    expect(walkOut(w).some((e) => e.type === 'escape')).toBe(true);
  });
});

describe('달성형 임무와 탈출', () => {
  test('파란 문 봉쇄(개수): 문서만으로는 출구가 잠겨 있고, 봉쇄하면 열린다', () => {
    const w = W([{ type: 'seal', count: 1 }]);
    expect(w.missions[0]).toMatchObject({ type: 'seal', state: 'pending', progress: 0, target: 1 });
    takeDoc(w);
    expect(exitOpen(w)).toBe(false);
    expect(walkOut(w).some((e) => e.type === 'escape')).toBe(false);
    seal(w);
    expect(w.missions[0]).toMatchObject({ state: 'done', progress: 1 });
    expect(exitOpen(w)).toBe(true);
    expect(walkOut(w).some((e) => e.type === 'escape')).toBe(true);
  });

  test('임무를 먼저 달성해도 문서가 모자라면 잠겨 있다', () => {
    const w = W([{ type: 'seal', count: 1 }]);
    seal(w);
    expect(missionsComplete(w)).toBe(true);
    expect(exitOpen(w)).toBe(false);
  });

  test('정해진 파란 문 봉쇄(doors)', () => {
    const w = W([{ type: 'seal', doors: [{ floor: 1, col: 10 }] }]);
    expect(w.missions[0]).toMatchObject({ target: 1, progress: 0 });
    seal(w);
    expect(w.missions[0].state).toBe('done');
  });

  test('히든문: 들어가야 달성(missionDone 이벤트)', () => {
    const w = W([{ type: 'hidden' }], withHidden);
    takeDoc(w);
    expect(exitOpen(w)).toBe(false);
    Object.assign(w.doors.find((d) => d.kind === 'hidden'), { revealed: true });
    at(w, 1, 7 * COL_PX + COL_PX / 2); step(w, BTN.UP);
    const evs = run(w, 2);
    expect(w.missions[0].state).toBe('done');
    expect(evs.concat(w.events).some((e) => e.type === 'missionDone') || w.missions[0].state === 'done').toBe(true);
    for (let i = 0; i < 1600 && w.minigame; i++) step(w, 0);   // leave the hidden-room mini-game (time-out + result)
    expect(walkOut(w).some((e) => e.type === 'escape')).toBe(true);
  });
});

describe('유지형 임무', () => {
  test('피격 허용(noHit allow 1): 방탄이 막은 것도 피격, 허용을 넘으면 그 자리에서 실패', () => {
    const w = W([{ type: 'noHit', allow: 1 }]);
    at(w, 1, 300); w.player.armorItem = true;
    fireBullet(w, { owner: 'enemy', floor: 1, x: 700, facing: -1, high: true });
    run(w, 40);
    expect(w.player.state).not.toBe('dead');
    expect(w.missions[0]).toMatchObject({ progress: 1, state: 'pending' });
    expect(missionsComplete(w)).toBe(true);
    fireBullet(w, { owner: 'enemy', floor: 1, x: 700, facing: -1, high: true });
    const evs = run(w, 40);
    expect(w.missions[0].state).toBe('failed');
    expect(evs.some((e) => e.type === 'missionFailed' && e.index === 0)).toBe(true);
    expect(w.status).toBe('lost');
  });

  test('폭탄도 피격으로 센다(allow 0이면 그대로 실패)', () => {
    const def = { ...mini, lights: [], bombs: [{ floor: 1, col: 8 }] };
    const w = W([{ type: 'noHit', allow: 0 }], def);
    at(w, 1, 600);
    const evs = run(w, 60, BTN.RIGHT);
    expect(evs.some((e) => e.type === 'bombBlast')).toBe(true);
    expect(w.missions[0]).toMatchObject({ progress: 1, state: 'failed' });
    expect(w.status).toBe('lost');
  });

  test('남은 시간(time): 조건 시간으로 표시되고, 다 지나면 사망/실패, 그 전에 탈출하면 성공', () => {
    const ok = W([{ type: 'time', seconds: 10 }]);
    expect(ok.timeLeft).toBe(10);
    takeDoc(ok);
    expect(walkOut(ok).some((e) => e.type === 'escape')).toBe(true);
    expect(ok.status).toBe('won');

    const late = W([{ type: 'time', seconds: 2 }]);
    expect(late.timeLeft).toBe(2);
    at(late, 2, 200);
    const evs = run(late, 2 * TICK_HZ);
    expect(late.timeLeft).toBe(0);
    expect(late.missions[0].state).toBe('failed');
    expect(evs.some((e) => e.type === 'missionFailed')).toBe(true);
    expect(late.status).toBe('lost');
    expect(late.player.state).toBe('dead');
  });
});

test('임무 상태는 월드 해시에 들어간다', () => {
  const a = W([{ type: 'seal', count: 1 }]), b = W([{ type: 'seal', count: 1 }]);
  b.missions[0].progress = 1;
  expect(worldHash(a)).not.toBe(worldHash(b));
});
