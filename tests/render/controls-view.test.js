import { test, expect, afterEach } from 'vitest';
import { recordCalls } from '../helpers/fakeCtx.js';
import { buttonLayout, CONTROLS_TOP } from '../../src/input/layout.js';
import { drawControls } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
const NAMES = ['LEFT', 'RIGHT', 'UP', 'DOWN', 'FIRE', 'JUMP'];

// every point a button's drawing touches, grouped by the button that was being drawn
function perButton(calls, layout) {
  const pts = Object.fromEntries(NAMES.map((n) => [n, []]));
  for (const c of calls) {
    if (!c.world || Number.isNaN(c.world[0]) || c.world[1] < CONTROLS_TOP + 2) continue;
    const near = NAMES.map((n) => [n, Math.hypot(c.world[0] - layout[n].x, c.world[1] - layout[n].y)]).sort((a, b) => a[1] - b[1])[0];
    pts[near[0]].push(near[1]);
  }
  return pts;
}

for (const theme of ['dark', 'light']) for (const side of ['left', 'right']) {
  test(`${theme}/${side}: 버튼마다 링·원판·아이콘, 아이콘과 장식은 버튼 원 안`, () => {
    setTheme(theme);
    const L = buttonLayout(side), calls = recordCalls((g) => drawControls(g, L, () => false));
    const pts = perButton(calls, L);
    for (const n of NAMES) {
      expect(pts[n].length, n).toBeGreaterThan(2);
      for (const d of pts[n]) expect(d, n).toBeLessThanOrEqual(L[n].r + 1);
    }
  });

  test(`${theme}/${side}: 누른 버튼만 네온 테두리·채움·밝은 아이콘`, () => {
    setTheme(theme); const T = getTheme(), L = buttonLayout(side);
    const calls = recordCalls((g) => drawControls(g, L, (n) => n === 'FIRE'));
    const fills = calls.filter((c) => c.op === 'fill').map((c) => c.style), strokes = calls.filter((c) => c.op === 'stroke').map((c) => c.style);
    expect(fills.filter((s) => s === T.controls.onFill).length).toBe(1);
    expect(fills.filter((s) => s === T.controls.fill).length).toBe(5);
    expect(strokes.filter((s) => s === T.controls.onStroke).length).toBeGreaterThanOrEqual(1);
    expect([...fills, ...strokes]).toContain(T.controls.iconOn);
  });
}

test('누른 버튼은 살짝 눌려 들어간다(원판이 작아짐)', () => {
  const L = buttonLayout('left');
  // the disk = the arc centred on the button that is filled (not stroked)
  const disk = (pressed) => { const c = recordCalls((g) => drawControls(g, L, (n) => pressed && n === 'JUMP'));
    return c.filter((x, i) => x.op === 'arc' && Math.abs(x.world[0] - L.JUMP.x) < 1 && Math.abs(x.world[1] - L.JUMP.y) < 1 && c[i + 1]?.op === 'fill').map((x) => x.args[2])[0]; };
  expect(disk(true)).toBeLessThan(disk(false));
});

test('권총 아이콘: FIRE 버튼에 총 모양(사각형 몸통)이 그려진다', () => {
  const L = buttonLayout('left'), T = getTheme();
  const calls = recordCalls((g) => drawControls(g, L, () => false));
  const gun = calls.filter((c) => c.op === 'fillRect' && c.style === T.controls.icon && Math.hypot(c.world[0] - L.FIRE.x, c.world[1] - L.FIRE.y) < L.FIRE.r);
  expect(gun.length).toBeGreaterThanOrEqual(2);
});
