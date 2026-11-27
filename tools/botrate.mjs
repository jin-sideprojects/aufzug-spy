// Bot clear rate per stage (LEVEL=easy|normal|hard for the game difficulty): node tools/botrate.mjs [stage01,stage02,...] [seeds=30]
import fs from 'node:fs';
import { createWorld, step } from '../src/sim/world.js';
import { createBot } from '../src/dev/bot.js';
import { resolveDifficulty, applyLevel } from '../src/sim/difficulty.js';

const presets = JSON.parse(fs.readFileSync(new URL('../stages/difficulty.json', import.meta.url), 'utf8'));
const names = (process.argv[2] || 'stage01,stage02,stage03,stage04,stage05,stage06,stage07,stage08,stage09,stage10').split(',');
const n = Number(process.argv[3] || 30);
for (const name of names) {
  const raw = JSON.parse(fs.readFileSync(new URL(`../stages/${name}.json`, import.meta.url), 'utf8'));
  const def = { ...raw, difficulty: applyLevel(resolveDifficulty(raw.difficulty, presets), process.env.LEVEL || 'easy') };   // LEVEL=normal|hard
  let won = 0, secs = 0, stuck = 0, docsLeft = {}; const deathFloor = {}, missionFail = {};
  for (let seed = 1; seed <= n; seed++) {
    const w = createWorld(def, seed), bot = createBot({ features: !!process.env.FEATURES });
    while (w.status === 'playing' && w.tick < 60 * 60 * 8) {
      step(w, bot.cmd(w));
      for (const ev of w.events) if (ev.type === 'missionFailed') missionFail[ev.mission] = (missionFail[ev.mission] || 0) + 1;
      for (const ev of w.events) if (ev.type === 'playerDown') { const k = `${Math.round(w.player.floor)}${w.player.ridingShaft ? 'r' : ''}:${ev.cause}`; deathFloor[k] = (deathFloor[k] || 0) + 1; }
    }
    if (w.status === 'won') { won++; secs += w.tick / 60; } else if (w.status === 'playing') stuck++;
    else docsLeft[w.docs.collected] = (docsLeft[w.docs.collected] || 0) + 1;
  }
  console.log(`${name} (${raw.difficulty}): won ${won}/${n}  avg clear ${(secs / Math.max(1, won)).toFixed(0)}s  stuck ${stuck}  lost-at-docs ${JSON.stringify(docsLeft)}${Object.keys(missionFail).length ? `  mission-failed ${JSON.stringify(missionFail)}` : ''}`);
  if (process.env.DEATHS) console.log('   deaths by floor:', Object.entries(deathFloor).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}×${v}`).join(' '));
}
