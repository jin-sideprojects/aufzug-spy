// Pure URL query parser for dev/QA entry-point shortcuts (?stage=, ?level=, ?seed=, ?scene=, ?rank=, ?tier=).
// Applied only at entry time; never injects debug flags into world simulation or worldHash.
import { isStageName } from './stages.js';

export function parseDevQuery(search = '') {
  const params = new URLSearchParams(search);
  const rawLevel = Number(params.get('level'));
  const levelStage = Number.isInteger(rawLevel) && rawLevel >= 1 ? `stage${String(rawLevel).padStart(2, '0')}` : null;
  const rawStage = params.get('stage');
  const hasExplicitStage = isStageName(rawStage) || (levelStage && isStageName(levelStage));
  const stageName = isStageName(rawStage) ? rawStage : (levelStage && isStageName(levelStage) ? levelStage : 'stage01');

  const rawSeed = Number(params.get('seed'));
  const seed = Number.isFinite(rawSeed) && rawSeed >= 1 ? Math.floor(rawSeed) : 1;

  const rawRank = Number(params.get('rank') ?? params.get('tier') ?? params.get('cosmetic'));
  const rank = Number.isInteger(rawRank) && rawRank >= 1 ? rawRank : null;

  const rawScene = params.get('scene');
  const scene = ['title', 'play', 'settings', 'promotion'].includes(rawScene) ? rawScene : (params.has('play') || params.has('record') ? 'play' : null);

  return { stageName, seed, rank, scene, hasExplicitStage: !!hasExplicitStage, skipAutoIntro: !!(scene || rawLevel >= 1 || isStageName(rawStage)) };
}
