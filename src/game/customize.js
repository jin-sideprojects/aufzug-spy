// Pure agent cosmetic loadout state & helpers. Stored only in client settings (localStorage);
// never enters src/sim/step() or worldHash.
export const FACE_SHAPES = [
  { id: 'round', tier: 1, key: 'custom.face.round' },
  { id: 'square', tier: 1, key: 'custom.face.square' },
  { id: 'slim', tier: 1, key: 'custom.face.slim' },
  { id: 'mask', tier: 1, key: 'custom.face.mask' },
];

export const HEADGEARS = [
  { id: 'none', tier: 1, key: 'custom.head.none' },
  { id: 'fedora', tier: 1, key: 'custom.head.fedora' },
  { id: 'beanie', tier: 1, key: 'custom.head.beanie' },
  { id: 'balaclava', tier: 1, key: 'custom.head.balaclava' },
  { id: 'cap', tier: 1, key: 'custom.head.cap' },
  { id: 'shades', tier: 2, key: 'custom.head.shades' },
  { id: 'headset', tier: 3, key: 'custom.head.headset' },
  { id: 'goggles', tier: 4, key: 'custom.head.goggles' },
  { id: 'visor', tier: 5, key: 'custom.head.visor' },
];

export const OUTFITS = [
  { id: 'suit', tier: 1, key: 'custom.outfit.suit' },
  { id: 'tracksuit', tier: 1, key: 'custom.outfit.tracksuit' },
  { id: 'casual', tier: 1, key: 'custom.outfit.casual' },
  { id: 'hiphop', tier: 1, key: 'custom.outfit.hiphop' },
  { id: 'tactical', tier: 2, key: 'custom.outfit.tactical' },
  { id: 'stealth', tier: 4, key: 'custom.outfit.stealth' },
  { id: 'cape', tier: 5, key: 'custom.outfit.cape' },
];

export const SLOTS = ['faceShape', 'headgear', 'outfit'];
export const SLOT_ITEMS = { faceShape: FACE_SHAPES, headgear: HEADGEARS, outfit: OUTFITS };
export const COLOR_FOR_SLOT = { faceShape: 'faceColor', headgear: 'headColor', outfit: 'outfitColor' };

export const CUSTOM_PALETTE = [
  '#e6eef8', // Frost White
  '#f4c29f', // Warm Skin
  '#d4a234', // Amber Gold
  '#2c3444', // Midnight Navy
  '#38424d', // Slate Charcoal
  '#6a2434', // Burgundy
  '#1f4d45', // Deep Emerald
  '#563468', // Royal Plum
  '#d9534f', // Crimson Accent
  '#35c9b8', // Cyber Teal
];
export const SWATCH_COUNT = CUSTOM_PALETTE.length;

// Shared detail/texture colours for custom outfits (kept out of theme.js so render tests stay unambiguous).
export const OUTFIT_DETAIL = {
  shirt: '#f2f5fa',
  skinDefault: '#e6eef8',
  denim: '#2f4d73',
  denimLeg: '#2c4260',
  denimDark: '#1d324d',
  denimStitch: '#7fa2cc',
  denimKnee: '#a5c2e6',
  denimCuff: '#c9d8eb',
  chain: '#f0c84b',
  eyeInk: '#18202c',
  maskFill: '#1c2430',
  maskEdge: '#4a5a70',
};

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
  const headByTier = ['fedora', 'shades', 'headset', 'goggles', 'visor'];
  const outfitByTier = ['suit', 'tactical', 'tactical', 'stealth', 'cape'];
  return {
    faceShape: 'round',
    headgear: headByTier[t - 1],
    outfit: outfitByTier[t - 1],
    faceColor: '#e6eef8',
    headColor: '#38424d',
    outfitColor: '#2c3444',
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
    faceShape: pick(FACE_SHAPES, raw.faceShape, base.faceShape),
    headgear: pick(HEADGEARS, raw.headgear, base.headgear),
    outfit: pick(OUTFITS, raw.outfit ?? raw.coat, base.outfit),
    faceColor: resolveColor(raw.faceColor, base.faceColor),
    headColor: resolveColor(raw.headColor, base.headColor),
    outfitColor: resolveColor(raw.outfitColor ?? raw.coatColor, base.outfitColor),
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
