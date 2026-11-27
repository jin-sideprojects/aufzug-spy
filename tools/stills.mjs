// Theme stills for review. Each shot is staged by hand on top of the scripted demo
// (lights-out floors and enemies are Tasks 7-8, so they are set directly here).
// Usage: node tools/stills.mjs [--url http://localhost:5178] [--out out/stills]
import fs from 'node:fs';
import path from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg('--url', 'http://localhost:5178');
const OUT = path.resolve(arg('--out', 'out/stills'));
const { chromium } = await import('file:///D:/3d-video-studio/growkaz-stickman-studio/node_modules/playwright/index.mjs');
fs.mkdirSync(OUT, { recursive: true });

// stage01: shaft A (manual) col 3 → doorway left edge x≈215; floor 3
const SHOTS = {
  call: `(r) => { for (let i = 0; i < 300; i++) r.tick();
    r.stage((w) => { Object.assign(w.elevators[0], { y: 0, vy: 0, doors: 'closed', parked: true, rider: null }); Object.assign(w.player, { state: 'idle', floor: 3, x: 205, facing: 1, ridingShaft: null }); w.prevCmd = 0; });
    r.press(4); r.press(0, 45); }`,
  refused: `(r) => { for (let i = 0; i < 300; i++) r.tick();
    r.stage((w) => { Object.assign(w.elevators[0], { y: 1, vy: 0, doors: 'closed', parked: true, rider: 'enemy' }); Object.assign(w.player, { state: 'idle', floor: 3, x: 205, facing: 1, ridingShaft: null }); w.prevCmd = 0; });
    r.press(4); r.press(0, 4); }`,
  darkfloor: `(r) => { for (let i = 0; i < 300; i++) r.tick();
    r.stage((w) => { w.floors[3].darkTicks = 120; w.floors[2].darkTicks = 120; w.flashes.push({ floor: 3, x: 930, facing: -1, ticks: 2 }); });
    r.setActors([{ floor: 3, x: 930, facing: -1, action: 'shoot', phase: 0.05, role: 'enemy' }, { floor: 2, x: 820, facing: -1, action: 'walk', phase: 0.3, role: 'enemy' }]); }`,
  combat: `(r) => { for (let i = 0; i < 300; i++) r.tick();
    r.stage((w) => { w.spawnT = 1e9; w.enemies = []; Object.assign(w.player, { state: 'duck', floor: 3, x: 480, facing: 1, shootT: 7, ridingShaft: null });
      w.enemies.push({ id: 1, floor: 3, x: 760, state: 'aim', facing: -1, cooldown: 0, stateT: 10, aimHigh: true, deadT: 0, animPhase: 0 },
        { id: 2, floor: 3, x: 960, state: 'dead', facing: -1, cooldown: 0, stateT: 0, aimHigh: true, deadT: 22, animPhase: 0 },
        { id: 3, floor: 2, x: 700, state: 'shoot', facing: -1, cooldown: 0, stateT: 2, aimHigh: false, deadT: 0, animPhase: 0 });
      w.bullets.push({ floor: 3, x: 600, vx: 900, owner: 'player', high: false }, { floor: 2, x: 520, vx: -900, owner: 'enemy', high: false });
      w.flashes.push({ floor: 3, x: 480, facing: 1, low: true, ticks: 2 }, { floor: 2, x: 700, facing: -1, low: true, ticks: 2 }); }); }`,
};
const LIST = [['dark', 'combat'], ['light', 'combat'], ['dark', 'call'], ['dark', 'refused'], ['dark', 'darkfloor'], ['light', 'call'], ['light', 'darkfloor']];
const browser = await chromium.launch();
// --round3: shots of the round-3 features (each names its stage and theme). Usage: --round3 [--only name]
const ROUND3 = [
  // jump-shot at lamp height: player on floor 13 of stage01, light at col 8
  ['jumpshot', 'stage01', 'dark', `(r) => { r.stage((w) => { w.spawnT = 1e9; Object.assign(w.player, { floor: 13, x: 420, facing: 1, state: 'idle' }); w.prevCmd = 0; });
    r.press(32, 1); r.press(0, 9); r.press(16, 1); r.press(0, 5); }`],
];
if (process.argv.includes('--round3')) {
  const only = arg('--only', null);
  for (const [name, stage, theme, fn] of ROUND3) {
    if (only && !only.split(',').includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    await page.goto(`${URL_}/?record=1&stage=${stage}&theme=${theme}`);
    await page.waitForFunction(() => window.__rec);
    await page.evaluate(`(${fn})(window.__rec); window.__rec.settle(); window.__rec.draw();`);
    const file = path.join(OUT, `r3_${name}_${theme}.png`);
    await page.locator('#game').screenshot({ path: file });
    await page.close(); console.log(file);
  }
  await browser.close(); process.exit(0);
}
// --themes: one still per stage theme (stage01 played by the bot to a fixed tick)
if (process.argv.includes('--themes')) {
  for (const st of ['office', 'hotel', 'broadcast', 'bank', 'lab', 'hq']) {
    const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    await page.goto(`${URL_}/?record=1&bot=1&stage=stage01&seed=6&stagetheme=${st}&theme=${arg('--mode', 'dark')}`);
    await page.waitForFunction(() => window.__rec);
    await page.evaluate(() => { for (let i = 0; i < 700; i++) window.__rec.tick(); window.__rec.settle(); window.__rec.draw(); });
    const file = path.join(OUT, `stage_${st}.png`);
    await page.locator('#game').screenshot({ path: file });
    await page.close(); console.log(file);
  }
  await browser.close(); process.exit(0);
}
for (const [theme, name] of LIST) {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await page.goto(`${URL_}/?record=1&stage=proto&theme=${theme}`);
  await page.waitForFunction(() => window.__rec);
  await page.evaluate(`(${SHOTS[name]})(window.__rec); window.__rec.settle(); window.__rec.draw();`);
  const file = path.join(OUT, `${theme}_${name}.png`);
  await page.locator('#game').screenshot({ path: file });
  await page.close();
  console.log(file);
}
await browser.close();
