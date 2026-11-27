// Records the scripted demo (?record=1) to an MP4: headless Chromium steps the sim
// deterministically (2 ticks per frame = 30 fps) and ffmpeg encodes the frames.
// Usage: node tools/record.mjs [--url http://localhost:5178] [--out out/demo.mp4] [--query stage=proto]
//   full stage clear by the scripted bot: --query "stage=stage01&bot=1" --out out/stage01_clear.mp4 --max 400
// Uses the studio's Playwright install read-only (no new browser download).
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg('--url', 'http://localhost:5178');
const OUT = path.resolve(arg('--out', 'out/demo.mp4'));
const QUERY = arg('--query', 'stage=proto');
const MAX_SECONDS = Number(arg('--max', '60'));
const PW = 'file:///D:/3d-video-studio/growkaz-stickman-studio/node_modules/playwright/index.mjs';
const FFMPEG = process.env.FFMPEG || 'C:/Users/hissh/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.2-full_build/bin/ffmpeg.exe';
const { chromium } = await import(PW);

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
await page.goto(`${URL_}/?record=1&${QUERY}`);
await page.waitForFunction(() => window.__rec);
const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
let frames = 0, phase = '';
const log = [];
for (; frames < 30 * MAX_SECONDS; frames++) {
  phase = await page.evaluate(() => { const a = window.__rec.tick(); const b = window.__rec.tick(); window.__rec.draw(); return b || a; });
  if (frames % 15 === 0) log.push(await page.evaluate(() => { const i = window.__rec.info(); return `${(i.tick / 60).toFixed(1)}s ${i.status} ${i.phase} p=${i.player.state}@${i.player.floor.toFixed(2)} docs ${i.docs.collected}/${i.docs.total} lives ${i.lives} score ${i.score} cars ${i.cars.map((c) => `${c.y.toFixed(2)}/${c.doors}`).join(' ')}`; }));
  const png = await page.locator('#game').screenshot({ type: 'png' });
  if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
  if (phase === 'end') break;
}
const cmds = await page.evaluate(() => window.__rec.cmds());
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
await browser.close();
fs.writeFileSync(OUT.replace(/\.mp4$/, '.log.txt'), log.join('\n') + '\n');
fs.writeFileSync(OUT.replace(/\.mp4$/, '.cmds.json'), JSON.stringify(cmds));
console.log(`frames ${frames}  seconds ${(frames / 30).toFixed(1)}  last phase ${phase}  -> ${OUT}`);
