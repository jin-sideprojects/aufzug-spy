// Floor items: lie on a corridor and are picked up by ducking (▼) over them. One table of kinds so a
// new kind is one entry here (+ one drawing in src/render): canPick(player) and apply(world).
import { COL_PX, COLS, ITEM_REACH_PX, CARD_TICKS, CARD_DROP_CHANCE, DOORWAY_MARGIN_PX, CALL_RANGE_PX } from './constants.js';
import { servesFloor } from './building.js';

export const ITEM_KINDS = {
  // armor: blocks one shot, kept until hit; not stacked (a second one stays on the floor)
  armor: { canPick: (p) => !p.armorItem, apply: (world) => { world.player.armorItem = true; } },
  // employee keycard: CARD_TICKS of walking past cameras and lasers; picking another refills it
  card: { canPick: () => true, apply: (world) => { world.player.cardT = CARD_TICKS; } },
};

const centre = (col) => col * COL_PX + COL_PX / 2;

export const createItems = (building) => (building.items || []).map((i) => ({ ...i, taken: false }));

export function stepItems(world) {
  const p = world.player;
  if (p.state !== 'duck') return;
  for (const it of world.items) {
    if (it.taken || it.floor !== p.floor || Math.abs(p.x - (it.x ?? centre(it.col))) > ITEM_REACH_PX) continue;
    const kind = ITEM_KINDS[it.kind];
    if (!kind.canPick(p)) continue;
    it.taken = true;
    kind.apply(world);
    world.events.push({ type: 'itemPickup', kind: it.kind, floor: it.floor, col: it.col, x: it.x ?? centre(it.col) });
  }
}

// a downed enemy drops a keycard with CARD_DROP_CHANCE, only on stages with cameras or lasers (no
// world.rng draw elsewhere, so older stages replay unchanged). It lands where the enemy fell, moved out
// of a shaft doorway or call range (there ▼ would not duck) so it can always be picked up.
const cardsMatter = (world) => world.building.cameras.length > 0 || world.building.hazards.some((h) => h.kind === 'laser');
export function maybeDropCard(world, e) {
  if (!cardsMatter(world) || !Number.isInteger(e.floor)) return;
  if (world.rng.next() >= CARD_DROP_CHANCE) return;
  const xMin = COL_PX / 2, xMax = COLS * COL_PX - COL_PX / 2, half = COL_PX / 2 + DOORWAY_MARGIN_PX;
  let x = Math.min(xMax, Math.max(xMin, e.x));
  for (const s of world.building.shafts) {
    if (!servesFloor(s, e.floor)) continue;
    const c = centre(s.col), keep = half + (s.kind === 'auto' ? 0 : CALL_RANGE_PX) + 2;
    if (Math.abs(x - c) > keep) continue;
    let side = x < c ? -1 : 1;
    if (c + side * keep < xMin || c + side * keep > xMax) side = -side;
    x = c + side * keep;
  }
  world.items.push({ kind: 'card', floor: e.floor, x, taken: false, dropped: true });
  world.events.push({ type: 'cardDrop', floor: e.floor, x });
}
