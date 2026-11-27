// Theme stills: runs the scripted demo to chosen ticks in each theme and saves PNGs.
// Usage: node tools/stills.mjs [--url http://localhost:5178] [--out out/stills]
// "dark floor" stills stage floor darkness + a muzzle flash by hand (lights/enemies arrive in Tasks 7-8).
import fs from 'node:fs';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg('--url', 'http://localhost:5178');
const OUT = path.resolve(arg('--out', 'out/stills'));
const { chromium } = await import('file:///D:/3d-video-studio/growkaz-stickman-studio/node_modules/playwright/index.mjs');
fs.mkdirSync(OUT, { recursive: true });

const SHOTS = [
  { name: 'ride', ticks: 120 },                       // riding car A between floors
  { name: 'floor3', ticks: 300 },                     // out on floor 3, auto car nearby
  { name: 'darkfloor', ticks: 300, dark: true },      // same moment, floor 3 lights out + gunfire
];
const browser = await chromium.launch();
for (const theme of ['dark', 'light']) {
  for (const s of SHOTS) {
    const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    await page.goto(`${URL_}/?record=1&theme=${theme}`);
    await page.waitForFunction(() => window.__rec);
    await page.evaluate(({ ticks, dark }) => {
      for (let i = 0; i < ticks; i++) window.__rec.tick();
      if (dark) {
        window.__rec.stage((w) => { w.floors[3].darkTicks = 120; w.floors[2].darkTicks = 120; w.flashes.push({ floor: 3, x: 930, facing: -1, ticks: 2 }); });
        window.__rec.setActors([{ floor: 3, x: 930, facing: -1, action: 'shoot', phase: 0.05 }]);
      }
      window.__rec.settle(); window.__rec.draw();
    }, s);
    const file = path.join(OUT, `${theme}_${s.name}.png`);
    await page.locator('#game').screenshot({ path: file });
    await page.close();
    console.log(file);
  }
}
await browser.close();
