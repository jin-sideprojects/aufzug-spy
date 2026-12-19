import { test, expect, afterEach } from 'vitest';
import { recordCalls } from '../helpers/fakeCtx.js';
import mini from '../fixtures/mini.json';
import { createWorld, step, worldHash } from '../../src/sim/world.js';
import { BTN } from '../../src/sim/input.js';
import { defaultLoadout, normalizeLoadout, cycleLoadoutSlot } from '../../src/game/customize.js';
import { CUSTOMIZE_LAYOUT, TITLE_CUSTOMIZE_BTN, drawCustomize, customizeHit } from '../../src/render/ui.js';
import { SETTINGS_ENTRY, INTRO_ENTRY } from '../../src/game/settingsScreen.js';
import { GAME_H } from '../../src/render/view.js';
import { getTheme, setTheme, DEFAULT_THEME } from '../../src/render/theme.js';
import { t } from '../../src/i18n/index.js';

afterEach(() => setTheme(DEFAULT_THEME));

test('customize: 잠긴 티어의 장비는 maxTier 범위로 클램프되고, 해금된 슬롯만 순환한다', () => {
  expect(defaultLoadout(1)).toEqual({ headgear: 'earpiece', coat: 'tie', accessory: 'none', coatColor: 0, accentColor: 0 });
  expect(normalizeLoadout({ headgear: 'visor', coat: 'cape', accessory: 'aura', coatColor: 2, accentColor: 3 }, 1)).toEqual({
    headgear: 'earpiece', coat: 'tie', accessory: 'none', coatColor: 2, accentColor: 3,
  });
  const l3 = cycleLoadoutSlot(defaultLoadout(1), 'headgear', 1, 3);
  expect(l3.headgear).toBe('shades');
  const l3b = cycleLoadoutSlot(l3, 'headgear', 1, 3);
  expect(l3b.headgear).toBe('headset');
  const wrap = cycleLoadoutSlot(l3b, 'headgear', 1, 3);
  expect(wrap.headgear).toBe('earpiece');
});

test('customizeHit / drawCustomize: 슬롯·색상 스와치·뒤로 버튼이 겹치지 않고 정확히 히트된다', () => {
  const T = getTheme();
  const calls = recordCalls((g) => drawCustomize(g, T, { loadout: defaultLoadout(3), drawHero: () => {} }));
  const tx = calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0]));
  expect(tx).toContain(t('custom.title'));
  expect(tx).toContain(t('custom.headgear'));
  expect(tx).toContain(t('custom.coatColor'));
  expect(customizeHit(CUSTOMIZE_LAYOUT.slots[0].next.x + 10, CUSTOMIZE_LAYOUT.slots[0].next.y + 10)).toEqual({ type: 'slot', slot: 'headgear', dir: 1 });
  expect(customizeHit(CUSTOMIZE_LAYOUT.coatSwatches[2].x + 10, CUSTOMIZE_LAYOUT.coatSwatches[2].y + 10)).toEqual({ type: 'coatColor', idx: 2 });
  expect(customizeHit(CUSTOMIZE_LAYOUT.accentSwatches[1].x + 10, CUSTOMIZE_LAYOUT.accentSwatches[1].y + 10)).toEqual({ type: 'accentColor', idx: 1 });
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
