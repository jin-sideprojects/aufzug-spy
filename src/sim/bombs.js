// Corridor bombs: a planted bomb on a floor. Walking (or ducking, or landing) onto it sets it off and
// kills the player; only a jump that is at least BOMB_CLEAR_PX high over it gets past. Armor does not
// help. A blast clears the bomb; every bomb is planted again when the player respawns. Enemies ignore them.
import { COL_PX, BOMB_HALF_W, BOMB_CLEAR_PX } from './constants.js';
import { jumpHeight } from './player.js';
import { killPlayer } from './combat.js';

const centre = (col) => col * COL_PX + COL_PX / 2;
const EXPOSED = ['idle', 'walk', 'duck', 'jump'];

export const createBombs = (building) => (building.bombs || []).map((b) => ({ ...b, armed: true }));

export function stepBombs(world) {
  const p = world.player;
  if (!EXPOSED.includes(p.state) || jumpHeight(p) >= BOMB_CLEAR_PX) return;
  const b = world.bombs.find((b) => b.armed && b.floor === p.floor && Math.abs(p.x - centre(b.col)) < BOMB_HALF_W);
  if (!b) return;
  b.armed = false;
  world.events.push({ type: 'bombBlast', floor: b.floor, col: b.col });
  killPlayer(world, 'bomb');
}

export function rearmBombs(world) { for (const b of world.bombs) b.armed = true; }
