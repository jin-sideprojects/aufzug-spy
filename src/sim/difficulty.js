// Enemy difficulty per stage. Stages name a preset from stages/difficulty.json ("easy",
// "standard", ...) or give an object; loaders resolve it before createWorld. The resolved
// values live in world.difficulty (hashed, so a replay carries its difficulty).
import { MAX_ENEMIES, ENEMY_SPAWN_TICKS, ENEMY_AIM_TICKS, ENEMY_HIGH_SHOT, ENEMY_FIRE_COOLDOWN, ENEMY_SIGHT_PX, ENEMY_SPEED } from './constants.js';

export const DEFAULT_DIFFICULTY = {
  maxEnemies: MAX_ENEMIES, spawnTicks: ENEMY_SPAWN_TICKS, aimTicks: ENEMY_AIM_TICKS, highShot: ENEMY_HIGH_SHOT,
  fireCooldown: ENEMY_FIRE_COOLDOWN, sightPx: ENEMY_SIGHT_PX, speed: ENEMY_SPEED,
};

export function resolveDifficulty(d, presets = {}) {
  const base = { ...DEFAULT_DIFFICULTY, ...(presets.standard || {}) };
  if (d === undefined || d === null) return base;
  if (typeof d === 'string') {
    if (!presets[d]) throw new Error(`unknown difficulty preset "${d}"`);
    return { ...base, ...presets[d] };
  }
  return { ...base, ...d };
}

// createWorld: an unresolved preset name is a loader bug, not something to guess at
export function worldDifficulty(d) {
  if (typeof d === 'string') throw new Error(`difficulty "${d}" must be resolved by the stage loader`);
  return { ...DEFAULT_DIFFICULTY, ...(d || {}) };
}
