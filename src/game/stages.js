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
import stage11 from '../../stages/stage11.json';
import stage12 from '../../stages/stage12.json';
import stage13 from '../../stages/stage13.json';
import stage14 from '../../stages/stage14.json';
import stage15 from '../../stages/stage15.json';
import stage16 from '../../stages/stage16.json';
import stage17 from '../../stages/stage17.json';
import stage18 from '../../stages/stage18.json';
import stage19 from '../../stages/stage19.json';
import stage20 from '../../stages/stage20.json';
import proto from '../../stages/proto.json';
import presets from '../../stages/difficulty.json';
import { resolveDifficulty, applyLevel } from '../sim/difficulty.js';
import { generateInfiniteStage } from '../sim/infiniteStage.js';

const CAMPAIGN = { stage01, stage02, stage03, stage04, stage05, stage06, stage07, stage08, stage09, stage10, stage11, stage12, stage13, stage14, stage15, stage16, stage17, stage18, stage19, stage20 };
const STAGES = { ...CAMPAIGN, proto };
const parseStageNum = (name) => { const m = /^stage(\d+)$/.exec(name || ''); return m ? Number(m[1]) : null; };
export const stageNames = () => Object.keys(STAGES);
export const isStageName = (name) => !!STAGES[name] || (parseStageNum(name) ?? 0) >= 21;
export const campaign = () => Object.keys(CAMPAIGN);
export function nextStage(name) {
  const list = campaign(), i = list.indexOf(name);
  if (i >= 0 && i < list.length - 1) return list[i + 1];
  if (i === list.length - 1) return `stage${list.length + 1}`;
  const n = parseStageNum(name);
  return n !== null && n >= list.length + 1 ? `stage${n + 1}` : null;
}
// level: the game difficulty from Settings ('easy' = as tuned; cameras & bombs start at stage 3)
export function loadStage(name, level = 'easy', seed = 1) {
  const n = parseStageNum(name);
  const def = STAGES[name] ?? (n !== null && n >= 21 ? generateInfiniteStage(n, seed) : null);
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
