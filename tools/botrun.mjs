// Soak run: the scripted bot plays a stage headless (sim only) for several seeds.
// Usage: node tools/botrun.mjs [stage01] [seeds=1,2,3]
import fs from 'node:fs';
import { createWorld, step } from '../src/sim/world.js';
import { createBot } from '../src/dev/bot.js';
import { resolveDifficulty } from '../src/sim/difficulty.js';

const stageName = process.argv[2] || 'stage01';
const seeds = (process.argv[3] || '1,2,3,4,5').split(',').map(Number);
const raw = JSON.parse(fs.readFileSync(new URL(`../stages/${stageName}.json`, import.meta.url), 'utf8'));
const presets = JSON.parse(fs.readFileSync(new URL('../stages/difficulty.json', import.meta.url), 'utf8'));
const def = { ...raw, difficulty: resolveDifficulty(process.env.DIFFICULTY ? JSON.parse(process.env.DIFFICULTY) : raw.difficulty, presets) };
for (const seed of seeds) {
  const w = createWorld(def, seed), bot = createBot();
  const counts = {};
  while (w.status === 'playing' && w.tick < 60 * 60 * 8) { step(w, bot.cmd(w)); for (const e of w.events) counts[e.type] = (counts[e.type] || 0) + 1; }
  console.log(`seed ${seed}: ${w.status} at ${(w.tick / 60).toFixed(1)}s  lives ${w.lives}  docs ${w.docs.collected}/${w.docs.total}  score ${w.score}  floor ${w.player.floor} x ${w.player.x.toFixed(0)} ${w.player.state}  deaths ${JSON.stringify({ shot: counts.playerDown })} kills ${counts.enemyDown || 0} rides ${counts.enemyBoard || 0}`);
}
