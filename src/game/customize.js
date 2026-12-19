// Pure agent cosmetic loadout state & helpers. Stored only in client settings (localStorage);
// never enters src/sim/step() or worldHash.
export const FACES = [
  { id: 'smile', tier: 1, key: 'custom.face.smile' },
  { id: 'cool', tier: 1, key: 'custom.face.cool' },
  { id: 'wink', tier: 1, key: 'custom.face.wink' },
  { id: 'stern', tier: 1, key: 'custom.face.stern' },
];

export const HEADGEARS = [
  { id: 'none', tier: 1, key: 'custom.head.none' },
  { id: 'earpiece', tier: 1, key: 'custom.head.earpiece' },
  { id: 'fedora', tier: 1, key: 'custom.head.fedora' },
  { id: 'cap', tier: 1, key: 'custom.head.cap' },
  { id: 'shades', tier: 2, key: 'custom.head.shades' },
  { id: 'headset', tier: 3, key: 'custom.head.headset' },
  { id: 'goggles', tier: 4, key: 'custom.head.goggles' },
  { id: 'visor', tier: 5, key: 'custom.head.visor' },
];

export const COATS = [
  { id: 'tie', tier: 1, key: 'custom.coat.tie' },
  { id: 'trench', tier: 1, key: 'custom.coat.trench' },
  { id: 'hoodie', tier: 1, key: 'custom.coat.hoodie' },
  { id: 'vest', tier: 1, key: 'custom.coat.vest' },
  { id: 'stealth', tier: 2, key: 'custom.coat.stealth' },
  { id: 'pack', tier: 4, key: 'custom.coat.pack' },
  { id: 'cape', tier: 5, key: 'custom.coat.cape' },
];

export const ACCESSORIES = [
  { id: 'none', tier: 1, key: 'custom.acc.none' },
  { id: 'sunglasses', tier: 1, key: 'custom.acc.sunglasses' },
  { id: 'scarf', tier: 1, key: 'custom.acc.scarf' },
  { id: 'briefcase', tier: 1, key: 'custom.acc.briefcase' },
  { id: 'collar', tier: 2, key: 'custom.acc.collar' },
  { id: 'pads', tier: 3, key: 'custom.acc.pads' },
  { id: 'thruster', tier: 4, key: 'custom.acc.thruster' },
  { id: 'aura', tier: 5, key: 'custom.acc.aura' },
];

export const SLOT_ITEMS = { face: FACES, headgear: HEADGEARS, coat: COATS, accessory: ACCESSORIES };
export const COLOR_SLOTS = ['coatColor', 'accentColor', 'faceColor', 'headColor', 'accColor'];

export const CUSTOM_PALETTE = [
  '#d4a234', // Amber Trench
  '#2c3444', // Midnight Navy
  '#38424d', // Slate Charcoal
  '#6a2434', // Burgundy
  '#1f4d45', // Deep Emerald
  '#563468', // Royal Plum
  '#d9534f', // Crimson Accent
  '#35c9b8', // Cyber Teal
  '#f0b429', // Gold Trim
  '#8c6239', // Espresso Leather
  '#e6eef8', // Frost White
  '#f4c29f', // Warm Skin
];
export const SWATCH_COUNT = CUSTOM_PALETTE.length;

const HEX_RE = /^#[0-9a-f]{6}$/i;

export function hslToHex(h, s, l) {
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n) => {
    const k = (n + (((h % 360) + 360) % 360) / 30) % 12;
    const c = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * c).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function hexToHsl(hex) {
  if (!HEX_RE.test(String(hex || ''))) return { h: 180, s: 70, l: 50 };
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return { h: 0, s: 0, l: Math.round(l * 100) };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? ((b - r) / d + 2) : ((r - g) / d + 4);
  return { h: Math.round(h * 60), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function resolveColor(val, fallback) {
  if (typeof val === 'string' && HEX_RE.test(val)) return val.toLowerCase();
  if (Number.isInteger(val) && val >= 0 && val < CUSTOM_PALETTE.length) return CUSTOM_PALETTE[val];
  return fallback;
}

export function defaultLoadout(tier = 1) {
  const t = Math.max(1, Math.min(5, Math.floor(tier)));
  const headByTier = ['earpiece', 'shades', 'headset', 'goggles', 'visor'];
  const coatByTier = ['tie', 'trench', 'vest', 'pack', 'cape'];
  const accByTier = ['none', 'collar', 'pads', 'thruster', 'aura'];
  return {
    face: 'cool',
    headgear: headByTier[t - 1],
    coat: coatByTier[t - 1],
    accessory: accByTier[t - 1],
    coatColor: '#d4a234',
    accentColor: '#35c9b8',
    faceColor: '#e6eef8',
    headColor: '#8c6239',
    accColor: '#d9534f',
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
  return {
    face: pick(FACES, raw.face, base.face),
    headgear: pick(HEADGEARS, raw.headgear, base.headgear),
    coat: pick(COATS, raw.coat, base.coat),
    accessory: pick(ACCESSORIES, raw.accessory, base.accessory),
    coatColor: resolveColor(raw.coatColor, base.coatColor),
    accentColor: resolveColor(raw.accentColor, base.accentColor),
    faceColor: resolveColor(raw.faceColor, base.faceColor),
    headColor: resolveColor(raw.headColor, base.headColor),
    accColor: resolveColor(raw.accColor, base.accColor),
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
