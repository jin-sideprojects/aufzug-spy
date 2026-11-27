// Renders the app icon + splash (?icon=1 / ?splash=1) and writes them into android/app/src/main/res
// at every density. Needs the dev server. Usage: node tools/make-icons.mjs [--url http://localhost:5178]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg('--url', 'http://localhost:5178');
const FFMPEG = process.env.FFMPEG || 'C:/Users/hissh/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.2-full_build/bin/ffmpeg.exe';
const FFPROBE = FFMPEG.replace(/ffmpeg\.exe$/, 'ffprobe.exe');
const RES = path.resolve('android/app/src/main/res');
const TMP = path.resolve('out/brand'); fs.mkdirSync(TMP, { recursive: true });
const { chromium } = await import('file:///D:/3d-video-studio/growkaz-stickman-studio/node_modules/playwright/index.mjs');
const browser = await chromium.launch();
for (const [q, w, h] of [['icon', 1024, 1024], ['splash', 1080, 1920]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.goto(`${URL_}/?${q}=1`);
  await page.waitForFunction(() => window.__brandReady);
  await page.locator('#game').screenshot({ path: path.join(TMP, `${q}.png`) });
  await page.close();
}
await browser.close();
const scale = (src, dst, w, h) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', src, '-vf', `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`, dst]);
const ICON = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [d, s] of Object.entries(ICON)) {
  scale(path.join(TMP, 'icon.png'), path.join(RES, `mipmap-${d}`, 'ic_launcher.png'), s, s);
  scale(path.join(TMP, 'icon.png'), path.join(RES, `mipmap-${d}`, 'ic_launcher_round.png'), s, s);
  const fg = Math.round(s * 108 / 48);   // adaptive foreground canvas is 108dp
  scale(path.join(TMP, 'icon.png'), path.join(RES, `mipmap-${d}`, 'ic_launcher_foreground.png'), fg, fg);
}
for (const dir of fs.readdirSync(RES).filter((d) => d.startsWith('drawable'))) {
  const f = path.join(RES, dir, 'splash.png');
  if (!fs.existsSync(f)) continue;
  const [w, h] = execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f]).toString().trim().split(',').map(Number);
  scale(path.join(TMP, 'splash.png'), f, w, h);
  console.log(`${dir}/splash.png ${w}x${h}`);
}
console.log('icons + splash written');
