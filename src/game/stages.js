// Stage catalogue: stage files + difficulty presets, resolved for createWorld.
import stage01 from '../../stages/stage01.json';
import proto from '../../stages/proto.json';
import presets from '../../stages/difficulty.json';
import { resolveDifficulty } from '../sim/difficulty.js';

const STAGES = { stage01, proto };
export const stageNames = () => Object.keys(STAGES);
export function loadStage(name) {
  const def = STAGES[name];
  if (!def) throw new Error(`unknown stage "${name}"`);
  return { ...def, difficulty: resolveDifficulty(def.difficulty, presets) };
}
