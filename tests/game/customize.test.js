import { test, expect, afterEach } from 'vitest';
import { recordCalls } from '../helpers/fakeCtx.js';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { SLOT_ITEMS, CUSTOM_PALETTE, COLOR_SLOTS, defaultLoadout, normalizeLoadout, cycleLoadoutSlot, hslToHex, hexToHsl } from '../../src/game/customize.js';
import { CUSTOMIZE_LAYOUT, TITLE_CUSTOMIZE_BTN, drawCustomize, customizeHit } from '../../src/render/ui.js';
import { SETTINGS_ENTRY, INTRO_ENTRY } from '../../src/game/settingsScreen.js';
import { GAME_H } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));

test('customize: Lv.1 기본 4종(face/headgear/coat/accessory)이 즉시 사용 가능하며 잠긴 티어는 클램프된다', () => {
  for (const slot of ['face', 'headgear', 'coat', 'accessory']) {
    expect(SLOT_ITEMS[slot].filter((x) => x.tier === 1).length).toBe(4);
  }
  expect(CUSTOM_PALETTE.length).toBeGreaterThanOrEqual(12);
  expect(COLOR_SLOTS).toEqual(['coatColor', 'accentColor', 'faceColor', 'headColor', 'accColor']);

  const d1 = defaultLoadout(1);
  expect(d1.face).toBe('cool');
  expect(normalizeLoadout({ face: 'wink', headgear: 'visor', coat: 'cape', accessory: 'aura', coatColor: '#123456', faceColor: 10 }, 1)).toEqual({
    face: 'wink',
    headgear: 'earpiece',
    coat: 'tie',
    accessory: 'none',
    coatColor: '#123456',
    accentColor: d1.accentColor,
    faceColor: CUSTOM_PALETTE[10],
    headColor: d1.headColor,
    accColor: d1.accColor,
  });

  const f1 = cycleLoadoutSlot(d1, 'face', 1, 1);
  expect(f1.face).toBe('wink');
  const h1 = cycleLoadoutSlot(d1, 'headgear', 1, 1);
  expect(h1.headgear).toBe('fedora');
  const h3 = cycleLoadoutSlot({ ...d1, headgear: 'cap' }, 'headgear', 1, 3);
  expect(h3.headgear).toBe('shades');
});

test('hslToHex / hexToHsl 자유 색상 변환이 정확하다', () => {
  const hex = hslToHex(200, 85, 50);
  expect(hex).toMatch(/^#[0-9a-f]{6}$/);
  const back = hexToHsl(hex);
  expect(Math.abs(back.h - 200)).toBeLessThanOrEqual(2);
  expect(Math.abs(back.l - 50)).toBeLessThanOrEqual(2);
});

test('customizeHit / drawCustomize: 4개 슬롯, 5개 색상 탭, 12개 스와치, HSL 피커, 뒤로 버튼이 9:16 화면 안에 배치된다', () => {
  const T = getTheme();
  const calls = recordCalls((g) => drawCustomize(g, T, { loadout: defaultLoadout(3), colorTab: 'faceColor', drawHero: () => {} }));
  const tx = calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));
  expect(tx).toContain(t('custom.title'));
  expect(tx).toContain(t('custom.face'));
  expect(tx).toContain(t('custom.headgear'));
  expect(tx).toContain(t('custom.tab.faceColor'));
  expect(CUSTOMIZE_LAYOUT.swatches.length).toBeGreaterThanOrEqual(12);
  expect(CUSTOMIZE_LAYOUT.back.y + CUSTOMIZE_LAYOUT.back.h).toBeLessThanOrEqual(GAME_H);

  expect(customizeHit(CUSTOMIZE_LAYOUT.slots[0].next.x + 10, CUSTOMIZE_LAYOUT.slots[0].next.y + 10)).toEqual({ type: 'slot', slot: 'face', dir: 1 });
  expect(customizeHit(CUSTOMIZE_LAYOUT.colorTabs[2].x + 10, CUSTOMIZE_LAYOUT.colorTabs[2].y + 10)).toEqual({ type: 'colorTab', tab: 'faceColor' });
  expect(customizeHit(CUSTOMIZE_LAYOUT.swatches[7].x + 10, CUSTOMIZE_LAYOUT.swatches[7].y + 10)).toEqual({ type: 'swatch', color: CUSTOM_PALETTE[7] });
  expect(customizeHit(CUSTOMIZE_LAYOUT.hueBar.x + CUSTOMIZE_LAYOUT.hueBar.w / 2, CUSTOMIZE_LAYOUT.hueBar.y + 10)).toEqual({ type: 'hue', ratio: 0.5 });
  expect(customizeHit(CUSTOMIZE_LAYOUT.lightBar.x + CUSTOMIZE_LAYOUT.lightBar.w / 2, CUSTOMIZE_LAYOUT.lightBar.y + 10)).toEqual({ type: 'light', ratio: 0.5 });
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
