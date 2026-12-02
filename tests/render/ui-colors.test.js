import { test, expect } from 'vitest';
import { THEMES } from '../../src/render/theme.js';

// colour groups added for the menus/overlays must not reuse a colour already used elsewhere in the
// theme (render tests find things by colour; a shared value would make them ambiguous)
const NEW_GROUPS = ['ui', 'hint', 'ghost', 'mg', 'controls.iconOn', 'controls.inner', 'controls.edge', 'hazard', 'camera', 'alarm', 'card'];
const leaves = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? leaves(v, `${p}${k}.`) : typeof v === 'string' ? [[`${p}${k}`, v.toLowerCase()]] : []));

for (const name of Object.keys(THEMES)) {
  test(`${name}: 새 색 그룹(${NEW_GROUPS.join(', ')})은 기존 색과 겹치지 않고 그룹 안에서도 서로 다르다`, () => {
    const all = leaves(THEMES[name]).filter(([k]) => !['name', 'font', 'darkFloor.mode'].includes(k));
    for (const g of NEW_GROUPS) {
      const own = (k) => k === g || k.startsWith(`${g}.`); const mine = all.filter(([k]) => own(k)), rest = all.filter(([k]) => !own(k));
      expect(mine.length).toBeGreaterThan(0);
      for (const [k, v] of mine) expect(rest.find(([, x]) => x === v)?.[0], `${g}: ${k}=${v}`).toBeUndefined();
      expect(new Set(mine.map(([, v]) => v)).size).toBe(mine.length);
    }
  });
}
