// Stage catalogue: stage files + difficulty presets, resolved for createWorld.
// The campaign is stage01..stage10 in order (spec 5.1: office → hotel → broadcast → bank → lab → HQ);
// stages marked "free" are playable without the one-time purchase (5th phase).
import stage01 from '../../stages/stage01.json';
import stage02 from '../../stages/stage02.json';
import stage03 from '../../stages/stage03.json';
import stage04 from '../../stages/stage04.json';
import stage05 from '../../stages/stage05.json';
import stage06 from '../../stages/stage06.json';
import stage07 from '../../stages/stage07.json';
import stage08 from '../../stages/stage08.json';
import stage09 from '../../stages/stage09.json';
import stage10 from '../../stages/stage10.json';
import proto from '../../stages/proto.json';
import presets from '../../stages/difficulty.json';
import { resolveDifficulty, applyLevel } from '../sim/difficulty.js';

const CAMPAIGN = { stage01, stage02, stage03, stage04, stage05, stage06, stage07, stage08, stage09, stage10 };
const STAGES = { ...CAMPAIGN, proto };
export const stageNames = () => Object.keys(STAGES);
export const campaign = () => Object.keys(CAMPAIGN);
export function nextStage(name) {
  const list = campaign(), i = list.indexOf(name);
  return i >= 0 && i < list.length - 1 ? list[i + 1] : null;
}
// level: the game difficulty from Settings ('easy' = as tuned; cameras & bombs start at stage 3)
export function loadStage(name, level = 'easy') {
  const def = STAGES[name];
  if (!def) throw new Error(`unknown stage "${name}"`);
  const difficultyName = typeof def.difficulty === 'string' ? def.difficulty : null;
  const hideEarly = level === 'easy' && (name === 'stage01' || name === 'stage02');
  return {
    ...def,
    ...(hideEarly ? { cameras: [], bombs: [] } : {}),
    difficultyName,
    difficulty: applyLevel(resolveDifficulty(def.difficulty, presets), level),
  };
}
