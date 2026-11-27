import { test, expect, afterEach } from 'vitest';
import mini from '../fixtures/mini.json';
import { recordCalls } from '../helpers/fakeCtx.js';
import { createWorld } from '../../src/sim/world.js';
import { drawWorld } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';

afterEach(() => setTheme(DEFAULT_THEME));
// door panels are 76×196 fillRects; the floppy on red doors can share the blue colour
const panels = (w) => recordCalls((g) => drawWorld(g, w, { y: 1 })).filter((c) => c.op === 'fillRect' && c.args[2] === 76 && c.args[3] === 196).map((c) => c.style);
const styles = (w) => new Set(recordCalls((g) => drawWorld(g, w, { y: 1 })).filter((c) => ['fill', 'fillRect', 'stroke'].includes(c.op)).map((c) => c.style));
for (const theme of ['dark', 'light']) {
  test(`${theme}: 봉쇄된 파란 문은 파란색 대신 회청색·철판·자물쇠`, () => {
    setTheme(theme);
    const T = getTheme(), w = createWorld(mini, 1); w.player.floor = 1; w.player.x = 300;
    expect(panels(w)).toContain(T.door.blue);
    expect(styles(w).has(T.sealedDoor.lock)).toBe(false);
    w.doors.find((d) => d.kind === 'blue').sealed = true;
    const s = styles(w);
    expect(panels(w)).not.toContain(T.door.blue);
    for (const k of ['fill', 'plate', 'lock']) expect(s.has(T.sealedDoor[k]), k).toBe(true);
  });
}
