// Enemy difficulty per stage. Stages name a preset from stages/difficulty.json ("easy",
// "standard", ...) or give an object; loaders resolve it before createWorld. The resolved
// values live in world.difficulty (hashed, so a replay carries its difficulty).
import { MAX_ENEMIES, ENEMY_SPAWN_TICKS, ENEMY_AIM_TICKS, ENEMY_HIGH_SHOT, ENEMY_FIRE_COOLDOWN, ENEMY_SIGHT_PX, ENEMY_SPEED } from './constants.js';

export const DEFAULT_DIFFICULTY = {
  maxEnemies: MAX_ENEMIES, spawnTicks: ENEMY_SPAWN_TICKS, aimTicks: ENEMY_AIM_TICKS, highShot: ENEMY_HIGH_SHOT,
  fireCooldown: ENEMY_FIRE_COOLDOWN, sightPx: ENEMY_SIGHT_PX, speed: ENEMY_SPEED,
};

// enemy variants belong to the preset that names them: they are never inherited from "standard"
// (so easy stays variant-free and stage01 replays as tuned)
export function resolveDifficulty(d, presets = {}) {
  const { variants, ...standard } = presets.standard || {};
  const base = { ...DEFAULT_DIFFICULTY, ...standard };
  if (d === 'standard' || d === undefined || d === null) return variants ? { ...base, variants } : base;
  if (typeof d === 'string') {
    if (!presets[d]) throw new Error(`unknown difficulty preset "${d}"`);
    return { ...base, ...presets[d] };
  }
  return { ...base, ...d };
}

// Game difficulty chosen in Settings, applied on top of the stage's own preset. 'easy' is the game
// as tuned (unchanged values, unchanged replays); normal / hard spawn more often and more enemies,
// make them faster, see further, aim and fire sooner, close in more (keepPx) and, with chance
// `smart`, aim to counter the player's stance (low at a ducking hero, high at a jumping one).
export const LEVELS = ['easy', 'normal', 'hard'];
const LEVEL_MODS = {
  normal: { spawn: 0.75, more: 1, speed: 1.15, sight: 100, aim: 0.85, cooldown: 0.85, keepPx: 120, smart: 0.35 },
  hard: { spawn: 0.55, more: 2, speed: 1.3, sight: 200, aim: 0.7, cooldown: 0.7, keepPx: 90, smart: 0.6 },
};
export function applyLevel(d, level = 'easy') {
  if (!LEVELS.includes(level)) throw new Error(`unknown game difficulty "${level}"`);
  if (level === 'easy') return d;
  const m = LEVEL_MODS[level];
  return {
    ...d, level,
    spawnTicks: d.spawnTicks.map((v) => Math.round(v * m.spawn)),
    maxEnemies: d.maxEnemies + m.more,
    speed: Math.round(d.speed * m.speed),
    sightPx: d.sightPx + m.sight,
    aimTicks: Math.max(10, Math.round(d.aimTicks * m.aim)),
    fireCooldown: Math.round(d.fireCooldown * m.cooldown),
    keepPx: m.keepPx,
    smart: m.smart,
  };
}

// createWorld: an unresolved preset name is a loader bug, not something to guess at
export function worldDifficulty(d) {
  if (typeof d === 'string') throw new Error(`difficulty "${d}" must be resolved by the stage loader`);
  return { ...DEFAULT_DIFFICULTY, ...(d || {}) };
}
