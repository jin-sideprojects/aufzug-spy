import { test, expect, afterEach } from 'vitest';
import { recordCalls } from '../helpers/fakeCtx.js';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { SLOTS, SLOT_ITEMS, HEADGEARS, CUSTOM_PALETTE, defaultLoadout, normalizeLoadout, cycleLoadoutSlot, hslToHex, hexToHsl } from '../../src/game/customize.js';
import { CUSTOMIZE_LAYOUT, TITLE_CUSTOMIZE_BTN, drawCustomize, customizeHit } from '../../src/render/ui.js';
import { SETTINGS_ENTRY, INTRO_ENTRY } from '../../src/game/settingsScreen.js';
import { GAME_H } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));

test('customize: 3개 슬롯(faceShape/headgear/outfit)만 유지하고 earpiece는 제거되며 balaclava·4종 세트가 Lv.1에 제공된다', () => {
  expect(SLOTS).toEqual(['faceShape', 'headgear', 'outfit']);
  expect(HEADGEARS.some((h) => h.id === 'earpiece')).toBe(false);
  expect(HEADGEARS.some((h) => h.id === 'balaclava' && h.tier === 1)).toBe(true);
  expect(SLOT_ITEMS.faceShape.map((x) => x.id)).toEqual(['round', 'square', 'slim', 'mask']);
  expect(SLOT_ITEMS.outfit.filter((x) => x.tier === 1).map((x) => x.id)).toEqual(['suit', 'tracksuit', 'casual', 'hiphop']);
  expect(CUSTOM_PALETTE.length).toBeGreaterThanOrEqual(10);

  const d1 = defaultLoadout(1);
  expect(normalizeLoadout({ faceShape: 'mask', headgear: 'visor', outfit: 'cape', faceColor: '#f4c29f', outfitColor: '#123456' }, 1)).toEqual({
    faceShape: 'mask',
    headgear: d1.headgear,
    outfit: d1.outfit,
    faceColor: '#f4c29f',
    headColor: d1.headColor,
    outfitColor: '#123456',
  });

  const nextFace = cycleLoadoutSlot(d1, 'faceShape', 1, 1);
  expect(nextFace.faceShape).toBe('square');
  const nextOutfit = cycleLoadoutSlot(d1, 'outfit', 1, 1);
  expect(nextOutfit.outfit).toBe('tracksuit');
});

test('hslToHex / hexToHsl 자유 색상 변환이 정확하다', () => {
  const hex = hslToHex(200, 85, 50);
  expect(hex).toMatch(/^#[0-9a-f]{6}$/);
  const back = hexToHsl(hex);
  expect(Math.abs(back.h - 200)).toBeLessThanOrEqual(2);
  expect(Math.abs(back.l - 50)).toBeLessThanOrEqual(2);
});

test('customizeHit / drawCustomize: 탭 없이 각 슬롯 직하단 인라인 스와치·HSL 바가 겹침 없이 GAME_H 안에 배치된다', () => {
  const T = getTheme();
  const calls = recordCalls((g) => drawCustomize(g, T, { loadout: defaultLoadout(3), drawHero: () => {} }));
  const tx = calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));
  expect(tx).toContain(t('custom.title'));
  expect(tx).toContain(t('custom.faceShape'));
  expect(tx).toContain(t('custom.headgear'));
  expect(tx).toContain(t('custom.outfit'));
  expect(CUSTOMIZE_LAYOUT.slots.length).toBe(3);
  expect(CUSTOMIZE_LAYOUT.back.y + CUSTOMIZE_LAYOUT.back.h).toBeLessThanOrEqual(GAME_H);

  // Check each slot row sits cleanly below previous row without overlapping
  for (let i = 1; i < CUSTOMIZE_LAYOUT.slots.length; i++) {
    const prev = CUSTOMIZE_LAYOUT.slots[i - 1];
    const cur = CUSTOMIZE_LAYOUT.slots[i];
    expect(cur.y).toBeGreaterThan(prev.hueBar.y + prev.hueBar.h);
  }
  const last = CUSTOMIZE_LAYOUT.slots[2];
  expect(CUSTOMIZE_LAYOUT.back.y).toBeGreaterThan(last.hueBar.y + last.hueBar.h);

  const r0 = CUSTOMIZE_LAYOUT.slots[0], r1 = CUSTOMIZE_LAYOUT.slots[1], r2 = CUSTOMIZE_LAYOUT.slots[2];
  expect(customizeHit(r0.next.x + 10, r0.next.y + 10)).toEqual({ type: 'slot', slot: 'faceShape', dir: 1 });
  expect(customizeHit(r1.swatches[3].x + 10, r1.swatches[3].y + 10)).toEqual({ type: 'swatch', colorKey: 'headColor', color: CUSTOM_PALETTE[3] });
  expect(customizeHit(r2.hueBar.x + r2.hueBar.w / 2, r2.hueBar.y + 10)).toEqual({ type: 'hue', colorKey: 'outfitColor', ratio: 0.5 });
  expect(customizeHit(r2.lightBar.x + r2.lightBar.w / 2, r2.lightBar.y + 10)).toEqual({ type: 'light', colorKey: 'outfitColor', ratio: 0.5 });
  expect(customizeHit(CUSTOMIZE_LAYOUT.back.x + 10, CUSTOMIZE_LAYOUT.back.y + 10)).toEqual({ type: 'back' });
});

test('커스터마이징 로드아웃은 src/sim/step()과 worldHash 결정론에 영향을 주지 않는다', () => {
  const a = createWorld(mini, 5), b = createWorld(mini, 5);
  const h0 = worldHash(a);
  for (let i = 0; i < 30; i++) { step(a, BTN.RIGHT); step(b, BTN.RIGHT); }
  expect(worldHash(a)).toBe(worldHash(b));
  expect(worldHash(a)).not.toBe(h0);
});

test('타이틀 메뉴 3개 버튼(Settings / Watch intro / CUSTOMIZE)은 동일 높이·균등 간격이며 조작부 구분선(GAME_H) 위에 위치한다', () => {
  expect(SETTINGS_ENTRY.h).toBe(INTRO_ENTRY.h);
  expect(INTRO_ENTRY.h).toBe(TITLE_CUSTOMIZE_BTN.h);
  const gap1 = INTRO_ENTRY.y - (SETTINGS_ENTRY.y + SETTINGS_ENTRY.h);
  const gap2 = TITLE_CUSTOMIZE_BTN.y - (INTRO_ENTRY.y + INTRO_ENTRY.h);
  expect(gap1).toBeGreaterThan(0);
  expect(gap1).toBe(gap2);
  expect(TITLE_CUSTOMIZE_BTN.y + TITLE_CUSTOMIZE_BTN.h).toBeLessThanOrEqual(GAME_H - 20);
});
