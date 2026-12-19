// Pure agent cosmetic loadout state & helpers. Stored only in client settings (localStorage);
// never enters src/sim/step() or worldHash.
export const HEADGEARS = [
  { id: 'earpiece', tier: 1, key: 'custom.head.earpiece' },
  { id: 'shades', tier: 2, key: 'custom.head.shades' },
  { id: 'headset', tier: 3, key: 'custom.head.headset' },
  { id: 'goggles', tier: 4, key: 'custom.head.goggles' },
  { id: 'visor', tier: 5, key: 'custom.head.visor' },
];

export const COATS = [
  { id: 'tie', tier: 1, key: 'custom.coat.tie' },
  { id: 'trench', tier: 2, key: 'custom.coat.trench' },
  { id: 'vest', tier: 3, key: 'custom.coat.vest' },
  { id: 'pack', tier: 4, key: 'custom.coat.pack' },
  { id: 'cape', tier: 5, key: 'custom.coat.cape' },
];

export const ACCESSORIES = [
  { id: 'none', tier: 1, key: 'custom.acc.none' },
  { id: 'collar', tier: 2, key: 'custom.acc.collar' },
  { id: 'pads', tier: 3, key: 'custom.acc.pads' },
  { id: 'thruster', tier: 4, key: 'custom.acc.thruster' },
  { id: 'aura', tier: 5, key: 'custom.acc.aura' },
];

export const SLOT_ITEMS = { headgear: HEADGEARS, coat: COATS, accessory: ACCESSORIES };
export const SWATCH_COUNT = 4;

export function defaultLoadout(tier = 1) {
  const t = Math.max(1, Math.min(5, Math.floor(tier)));
  return {
    headgear: HEADGEARS[t - 1].id,
    coat: COATS[t - 1].id,
    accessory: ACCESSORIES[t - 1].id,
    coatColor: 0,
    accentColor: 0,
  };
}

export function normalizeLoadout(raw, maxTier = 1) {
  const t = Math.max(1, Math.floor(maxTier));
  const base = defaultLoadout(t);
  if (!raw || typeof raw !== 'object') return base;
  const pick = (list, id, fallback) => {
    const found = list.find((x) => x.id === id && x.tier <= t);
    return found ? found.id : fallback;
  };
  const clampIdx = (v) => (Number.isInteger(v) && v >= 0 && v < SWATCH_COUNT ? v : 0);
  return {
    headgear: pick(HEADGEARS, raw.headgear, base.headgear),
    coat: pick(COATS, raw.coat, base.coat),
    accessory: pick(ACCESSORIES, raw.accessory, base.accessory),
    coatColor: clampIdx(raw.coatColor),
    accentColor: clampIdx(raw.accentColor),
  };
}

export function cycleLoadoutSlot(loadout, slot, dir, maxTier = 1) {
  const list = SLOT_ITEMS[slot];
  if (!list) return loadout;
  const unlocked = list.filter((x) => x.tier <= Math.max(1, Math.floor(maxTier)));
  const cur = normalizeLoadout(loadout, maxTier);
  const idx = Math.max(0, unlocked.findIndex((x) => x.id === cur[slot]));
  const next = unlocked[(idx + (dir < 0 ? -1 : 1) + unlocked.length) % unlocked.length];
  return { ...cur, [slot]: next.id };
}
