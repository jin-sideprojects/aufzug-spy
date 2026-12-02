// Score from this tick's events; the time bonus is paid on escape.
import { SCORE, STAGE_SECONDS, TICK_HZ } from './constants.js';

export function stepScore(world) {
  const limit = world.timeLimit ?? STAGE_SECONDS;
  world.timeLeft = Math.max(0, Math.floor(limit - world.tick / TICK_HZ));
  for (const e of world.events) {
    if (e.type === 'docCollected') world.score += SCORE.doc;
    else if (e.type === 'enemyDown') world.score += SCORE.enemy;
    else if (e.type === 'lateBoard') world.score += SCORE.lateBoard;
    else if (e.type === 'hiddenDoor') world.score += SCORE.hidden;
    else if (e.type === 'doorSealed') world.score += SCORE.seal;
    else if (e.type === 'escape') world.score += world.timeLeft * SCORE.perSecondLeft;
  }
}
