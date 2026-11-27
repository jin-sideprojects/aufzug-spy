// Set dressing per stage theme: high wall windows showing a city skyline (parallax: it scrolls
// slower than the building) and floor-level props in free columns. Colours from theme.js
// (T.city, T.prop). Render-only: placement is a pure hash of floor/column, no sim state.
import { COL_PX, FLOOR_PX } from '../sim/constants.js';

const hash = (a, b) => (((a * 73856093) ^ (b * 19349663)) >>> 0);

// skyline generated once (render-side LCG, fixed seed)
function makeSkyline(seed, n, minH, maxH) {
  let s = seed >>> 0;
  const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const out = [];
  let x = -40;
  for (let i = 0; i < n && x < 1120; i++) {
    const w = 60 + r() * 90, h = minH + r() * (maxH - minH);
    const lit = [];
    for (let wy = 14; wy < h - 10; wy += 22) for (let wx = 8; wx < w - 10; wx += 16) if (r() < 0.32) lit.push([wx, wy]);
    out.push({ x, w, h, lit });
    x += w + 6 + r() * 18;
  }
  return out;
}
const FAR = makeSkyline(7, 40, 140, 520);
const NEAR = makeSkyline(19, 30, 80, 300);

// window into the city, x..x+w, y..y+h on screen; skyline baselines move at 0.3 / 0.45 of the camera
export function drawCityWindow(g, T, x, y, w, h, camY, anchor) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  const sky = g.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, T.city.sky[0]); sky.addColorStop(1, T.city.sky[1]);
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  const layer = (bs, base, col) => {
    for (const b of bs) {
      if (b.x + b.w < x || b.x > x + w) continue;
      g.fillStyle = col; g.fillRect(b.x, base - b.h, b.w, b.h);
      g.fillStyle = T.city.lit;
      for (const [wx, wy] of b.lit) { const px = b.x + wx, py = base - b.h + wy; if (px > x - 6 && px < x + w && py > y - 8 && py < y + h) g.fillRect(px, py, 6, 8); }
    }
  };
  layer(FAR, anchor + 380 + camY * FLOOR_PX * 0.3, T.city.far);
  layer(NEAR, anchor + 460 + camY * FLOOR_PX * 0.45, T.city.near);
  g.fillStyle = T.city.glass; g.fillRect(x, y, w * 0.35, h);         // glass reflection
  g.restore();
  g.strokeStyle = T.city.frame; g.lineWidth = 6; g.strokeRect(x, y, w, h);
  g.fillStyle = T.city.frame; g.fillRect(x + w / 2 - 2, y, 4, h);      // mullion
}

// ---------- props ----------
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const disc = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const P = {
  desk: (g, p, x, y) => { box(g, p.a, x - 44, y - 62, 88, 10); box(g, p.a, x - 40, y - 52, 8, 52); box(g, p.a, x + 32, y - 52, 8, 52); box(g, p.d, x - 26, y - 98, 52, 34); box(g, p.b, x - 22, y - 94, 44, 26); },
  plant: (g, p, x, y) => { box(g, p.d, x - 14, y - 34, 28, 34); disc(g, p.c, x, y - 52, 20); disc(g, p.c, x - 14, y - 44, 14); disc(g, p.c, x + 14, y - 44, 14); },
  cooler: (g, p, x, y) => { box(g, p.a, x - 16, y - 70, 32, 70); disc(g, p.b, x, y - 86, 14); box(g, p.b, x - 14, y - 86, 28, 16); },
  painting: (g, p, x, y) => { box(g, p.a, x - 40, y - 190, 80, 60); box(g, p.b, x - 32, y - 182, 64, 44); box(g, p.c, x - 32, y - 156, 64, 18); },
  sconce: (g, p, x, y) => { box(g, p.d, x - 4, y - 150, 8, 30); disc(g, p.b, x, y - 156, 10); },
  palm: (g, p, x, y) => { box(g, p.d, x - 16, y - 40, 32, 40); for (const a of [-1, -0.4, 0.4, 1]) { g.fillStyle = p.c; g.beginPath(); g.ellipse(x + a * 22, y - 70 + Math.abs(a) * 10, 26, 8, a * 0.6, 0, Math.PI * 2); g.fill(); } },
  camera: (g, p, x, y) => { box(g, p.a, x - 2, y - 90, 4, 90); box(g, p.a, x - 26, y - 6, 52, 6); box(g, p.d, x - 30, y - 118, 60, 30); disc(g, p.b, x + 32, y - 103, 9); },
  monitors: (g, p, x, y) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { box(g, p.d, x - 46 + i * 48, y - 190 + j * 38, 44, 34); box(g, p.b, x - 43 + i * 48, y - 187 + j * 38, 38, 28); } },
  onair: (g, p, x, y) => { box(g, p.d, x - 34, y - 196, 68, 26); box(g, p.c, x - 30, y - 192, 60, 18); },
  column: (g, p, x, y) => { box(g, p.a, x - 20, y - 250, 40, 250); box(g, p.d, x - 26, y - 250, 52, 12); box(g, p.d, x - 26, y - 12, 52, 12); },
  vault: (g, p, x, y) => { disc(g, p.d, x, y - 100, 52); disc(g, p.b, x, y - 100, 44); disc(g, p.c, x, y - 100, 10); for (const a of [0, 1.05, 2.1]) { g.strokeStyle = p.c; g.lineWidth = 5; g.beginPath(); g.moveTo(x - Math.cos(a) * 30, y - 100 - Math.sin(a) * 30); g.lineTo(x + Math.cos(a) * 30, y - 100 + Math.sin(a) * 30); g.stroke(); } },
  counter: (g, p, x, y) => { box(g, p.a, x - 44, y - 64, 88, 64); box(g, p.c, x - 46, y - 70, 92, 6); },
  tank: (g, p, x, y) => { box(g, p.d, x - 26, y - 14, 52, 14); box(g, p.b, x - 20, y - 150, 40, 136); box(g, p.a, x - 16, y - 90, 32, 72); disc(g, p.glow, x, y - 70, 4); },
  flasks: (g, p, x, y) => { box(g, p.d, x - 44, y - 56, 88, 8); box(g, p.d, x - 40, y - 48, 6, 48); box(g, p.d, x + 34, y - 48, 6, 48); disc(g, p.a, x - 18, y - 70, 12); disc(g, p.b, x + 16, y - 68, 10); box(g, p.b, x + 13, y - 92, 6, 18); },
  hazard: (g, p, x, y) => { for (let i = 0; i < 5; i++) box(g, i % 2 ? p.c : p.d, x - 45 + i * 18, y - 22, 18, 22); },
  crates: (g, p, x, y) => { box(g, p.a, x - 44, y - 54, 54, 54); box(g, p.a, x + 6, y - 40, 40, 40); box(g, p.d, x - 44, y - 30, 54, 5); box(g, p.a, x - 30, y - 92, 38, 38); },
  warn: (g, p, x, y) => { box(g, p.c, x - 4, y - 220, 8, 22); disc(g, p.b, x, y - 228, 12); },
  barrel: (g, p, x, y) => { box(g, p.c, x - 20, y - 64, 40, 64); box(g, p.d, x - 20, y - 50, 40, 5); box(g, p.d, x - 20, y - 20, 40, 5); },
};
const STAGE_PROPS = {
  office: ['desk', 'plant', 'cooler'], hotel: ['painting', 'palm', 'sconce'], broadcast: ['camera', 'monitors', 'onair'],
  bank: ['column', 'vault', 'counter'], lab: ['tank', 'flasks', 'hazard'], hq: ['crates', 'warn', 'barrel'],
};

// free columns on a floor: no shaft, door, exit
export function freeColumns(building, doors, f) {
  const used = new Set(building.shafts.map((s) => s.col));
  for (const d of doors) if (d.floor === f) { used.add(d.col); }
  if (building.exit.floor === f) used.add(building.exit.col);
  const free = [];
  for (let c = 0; c < 12; c++) if (!used.has(c)) free.push(c);
  return free;
}

// windows high on the wall + 1-2 props on the floor; deterministic per floor
export function drawScenery(g, T, stageName, building, doors, f, yC, yF, camY, anchor) {
  const free = freeColumns(building, doors, f);
  if (!free.length) return;
  const pick = (k) => free[hash(f + 1, k) % free.length];
  const wins = [...new Set([pick(1), pick(2)])];
  for (const c of wins) drawCityWindow(g, T, c * COL_PX + 6, yC + 18, COL_PX - 12, 74, camY, anchor);
  const kinds = STAGE_PROPS[stageName] || STAGE_PROPS.office;
  const props = [...new Set([pick(3), pick(4)])];
  props.forEach((c, i) => P[kinds[hash(f + 7, c + i) % kinds.length]](g, T.prop, c * COL_PX + COL_PX / 2, yF));
}
