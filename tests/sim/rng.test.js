import { test, expect } from 'vitest';
import { createRng } from '../../src/sim/rng.js';

const seq = (r, n) => Array.from({ length: n }, () => r.next());

test('같은 시드는 같은 수열', () => { expect(seq(createRng(42), 5)).toEqual(seq(createRng(42), 5)); });
test('다른 시드는 다른 수열', () => { expect(seq(createRng(1), 5)).not.toEqual(seq(createRng(2), 5)); });
test('next는 [0,1) 범위', () => { const r = createRng(3); for (let i = 0; i < 1000; i++) { const v = r.next(); expect(v >= 0 && v < 1).toBe(true); } });
test('int는 범위 안', () => { const r = createRng(7); for (let i = 0; i < 1000; i++) { const v = r.int(3, 5); expect(v >= 3 && v <= 5).toBe(true); } });
test('int는 양 끝값을 모두 낸다', () => { const r = createRng(11); const seen = new Set(); for (let i = 0; i < 300; i++) seen.add(r.int(3, 5)); expect([...seen].sort()).toEqual([3, 4, 5]); });
test('난수 상태는 JSON으로 직렬화되어 이어서 같은 수열을 낸다', () => {
  const a = createRng(9); a.next(); a.next();
  const b = createRng(0); Object.assign(b, JSON.parse(JSON.stringify(a)));
  expect(seq(a, 5)).toEqual(seq(b, 5));
});
