// Floor items: lie on a corridor and are picked up by ducking (▼) over them. One table of kinds so a
// new kind is one entry here (+ one drawing in src/render): canPick(player) and apply(world).
import { COL_PX, ITEM_REACH_PX } from './constants.js';

export const ITEM_KINDS = {
  // armor: blocks one shot, kept until hit; not stacked (a second one stays on the floor)
  armor: { canPick: (p) => !p.armorItem, apply: (world) => { world.player.armorItem = true; } },
};

const centre = (col) => col * COL_PX + COL_PX / 2;

export const createItems = (building) => (building.items || []).map((i) => ({ ...i, taken: false }));

export function stepItems(world) {
  const p = world.player;
  if (p.state !== 'duck') return;
  for (const it of world.items) {
    if (it.taken || it.floor !== p.floor || Math.abs(p.x - centre(it.col)) > ITEM_REACH_PX) continue;
    const kind = ITEM_KINDS[it.kind];
    if (!kind.canPick(p)) continue;
    it.taken = true;
    kind.apply(world);
    world.events.push({ type: 'itemPickup', kind: it.kind, floor: it.floor, col: it.col });
  }
}
