import { test, expect } from 'vitest';
import { loadStage, campaign } from '../../src/game/stages.js';
import { createWorld } from '../../src/sim/world.js';
import { servesFloor } from '../../src/sim/building.js';
import { cameraWindow, DOOR_RUN_TICKS } from '../../src/sim/cameras.js';

const later = campaign().filter((n) => n !== 'stage01');

test('2~10스테이지: 감시카메라 1~3대, 폭탄 말고 점프 장애물 2개 이상, 얻기 힘든 자리의 직원 카드 1장', () => {
  const kinds = new Set();
  for (const name of later) {
    const def = loadStage(name, 'normal');
    expect((def.cameras || []).length, name).toBeGreaterThanOrEqual(1);
    expect((def.cameras || []).length, name).toBeLessThanOrEqual(3);
    expect((def.hazards || []).length, name).toBeGreaterThanOrEqual(2);
    for (const h of def.hazards) kinds.add(h.kind);
    const cards = (def.items || []).filter((i) => i.kind === 'card');
    expect(cards.length, name).toBe(1);
    // hard spot: an end of the corridor with a hazard right beside it
    const c = cards[0];
    expect([0, 11], name).toContain(c.col);
    expect(def.hazards.some((h) => h.floor === c.floor && (h.kind === 'drone' ? Math.min(Math.abs(h.from - c.col), Math.abs(h.to - c.col)) <= 1 : Math.abs(h.col - c.col) <= 2)), name).toBe(true);
  }
  expect([...kinds].sort()).toEqual(['drone', 'laser', 'shock']);
});

test('모든 카메라: 문 쪽 바깥에 그 층에 서는 통로가 있고(다가갈 수 있음), 반대쪽 끝을 비추는 동안 문을 열 시간이 1초 이상 남는다', () => {
  for (const name of campaign()) {
    const w = createWorld(loadStage(name, 'normal'), 1);
    for (const cam of w.building.cameras) {
      const s = Math.sign(cam.to - cam.from);
      expect(w.building.shafts.some((sh) => servesFloor(sh, cam.floor) && Math.sign(sh.col - cam.from) === -s), `${name} ${cam.floor}`).toBe(true);
      expect(cameraWindow(cam), `${name} ${cam.floor}`).toBeGreaterThanOrEqual(DOOR_RUN_TICKS + 60);
    }
  }
});
