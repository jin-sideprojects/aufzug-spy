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
// stage02: floor 11 has the hidden door (col 10), its lamp (col 5) and a blue door (col 0); item on floor 5 col 5
const S11 = `w.spawnT = 1e9; w.enemies = []; Object.assign(w.player, { floor: 11, x: 300, facing: 1, state: 'idle' }); w.prevCmd = 0;`;
const shots3 = (theme) => [
  // jump-shot at lamp height toward the floor-11 lamp; the hidden door is still invisible
  ['jumpshot', 'stage02', theme, `(r) => { r.stage((w) => { ${S11} }); r.press(32, 1); r.press(0, 9); r.press(16, 1); r.press(0, 6); }`],
  // the lamp came down: floor 11 is dark and the hidden door shows (gold frame + star)
  ['hidden_dark', 'stage02', theme, `(r) => { r.stage((w) => { ${S11} w.player.x = 700; w.player.facing = 1; const l = w.lights.find((l) => l.floor === 11); l.state = 'broken'; w.floors[11].darkTicks = 150;
    w.doors.find((d) => d.kind === 'hidden').revealed = true; }); r.press(0, 1); }`],
  // lights back on, revealed door stays; the player went in: 30 s armor (blinking, under 5 s) + carried item
  ['armor', 'stage02', theme, `(r) => { r.stage((w) => { ${S11} w.player.x = 860; w.player.facing = -1; w.lights.find((l) => l.floor === 11).state = 'broken';
    Object.assign(w.doors.find((d) => d.kind === 'hidden'), { revealed: true, used: true }); w.player.armorT = 281; w.player.armorItem = true; w.score = 1000; }); r.press(0, 1); }`],
  // floor 12 blue door open, floor 11 blue door sealed; call arrows: A lit (▲ accepted on 10), dim elsewhere
  ['doors_arrows', 'stage02', theme, `(r) => { r.stage((w) => { ${S11} w.player.floor = 10; w.player.x = 330; w.doors.find((d) => d.kind === 'blue' && d.floor === 11).sealed = true;
    Object.assign(w.elevators[0], { y: 14, vy: 0, doors: 'closed', parked: true, call: { floor: 10, btn: 'up' }, callPress: { floor: 10, btn: 'up', t: 20 } }); }); r.press(0, 1); }`],
  // a refused call: red ▼ on floor 10 (car A carrying an enemy)
  ['arrow_refused', 'stage02', theme, `(r) => { r.stage((w) => { ${S11} w.player.floor = 10; w.player.x = 290; w.player.facing = -1; Object.assign(w.elevators[0], { y: 13, vy: 0, doors: 'closed', parked: true, rider: 'enemy' }); });
    r.press(8, 1); r.press(0, 3); }`],
  // armor item on the floor (floor 5), the player walking to it
  ['item', 'stage02', theme, `(r) => { r.stage((w) => { w.spawnT = 1e9; w.enemies = []; Object.assign(w.player, { floor: 5, x: 200, facing: 1, state: 'idle' }); }); r.press(2, 10); }`],
];
// stage01 floor 13: bomb at col 4 (x 405) between shaft A and the red door; jumping over it / walking into it
const bombShots = (theme) => [
  ['bomb_jump', 'stage01', theme, `(r) => { r.stage((w) => { w.spawnT = 1e9; w.enemies = []; Object.assign(w.player, { floor: 13, x: 300, facing: 1, state: 'idle' }); w.prevCmd = 0; });
    r.press(2 | 32, 1); r.press(2, 13); }`],
  ['bomb_hit', 'stage01', theme, `(r) => { r.stage((w) => { w.spawnT = 1e9; w.enemies = []; Object.assign(w.player, { floor: 13, x: 330, facing: 1, state: 'idle' }); w.prevCmd = 0; });
    r.press(2, 12); r.press(0, 10); }`],
];
// round 4: mission chips (stage 08: seal 2 + time; one seal done) and the stage-06 transfer puzzle
// (express B passes floors 4-5 — bars; cargo spur K serves 3-5; the player waits at transfer floor 3)
const r4Shots = (theme) => [
  ['missions', 'stage08', theme, `(r) => { r.stage((w) => { w.spawnT = 1e9; w.enemies = []; Object.assign(w.player, { floor: 13, x: 300, facing: 1, state: 'idle' });
    const b = w.doors.find((d) => d.kind === 'blue'); b.sealed = true; }); r.press(0, 2); }`],
  ['spur', 'stage06', theme, `(r) => { r.stage((w) => { w.spawnT = 1e9; w.enemies = []; Object.assign(w.player, { floor: 4, x: 860, facing: -1, state: 'idle' });
    Object.assign(w.elevators[2], { y: 6, vy: 0, doors: 'closed', parked: true }); Object.assign(w.elevators[3], { y: 3, vy: 0, doors: 'closed', parked: true });
    w.player.floor = 3; w.player.x = 1000; }); r.press(0, 2); r.stage((w) => { w.player.floor = 4; }); }`],
  ['exit_locked', 'stage02', theme, `(r) => { r.stage((w) => { w.spawnT = 1e9; w.enemies = []; w.docs.collected = w.docs.total; Object.assign(w.player, { floor: 0, x: 700, facing: 1, state: 'idle' }); }); r.press(0, 2); }`],
];
// stage01 first-run hints: floor 13, standing at shaft A's doorway (call ▲▼, lamp jump-shot, bomb jump)
const hintShots = (theme) => [['hints', 'stage01', theme, `(r) => { r.stage((w) => { w.spawnT = 1e9; w.enemies = []; Object.assign(w.player, { floor: 13, x: 290, facing: 1, state: 'idle' }); }); r.press(0, 2); }`]];
const ROUND3 = [...hintShots('dark'), ...hintShots('light'), ...shots3('dark'), ...shots3('light'), ...bombShots('dark'), ...bombShots('light'), ...r4Shots('dark'), ...r4Shots('light')];
// --ui: menu/overlay screens drawn from view models over a stage01 frame (pause button + overlay,
// stage select, leaderboard, a ghost beside the hero). The page's own modules are imported, so these
// are the real drawing functions; the canvas keeps the logical 1080×1920 transform after __rec.draw().
// --intro: the opening cutscene at fixed ticks (one per part, plus the logo before/while lighting) and
// the title screen with its "Watch intro" button. Usage: --intro [--mode dark|light]
if (process.argv.includes('--intro')) {
  const mode = arg('--mode', 'dark');
  const SHOTS_INTRO = [['1_city_start', 20], ['1_city', 120], ['2_roof_floppy', 230], ['2_roof_shadow', 300], ['3_logo_warm', 372], ['3_logo', 480]];
  for (const [name, tick] of SHOTS_INTRO) {
    const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    await page.goto(`${URL_}/?record=1&stage=stage01&theme=${mode}`);
    await page.waitForFunction(() => window.__rec);
    await page.evaluate((k) => window.__rec.drawIntro(k), tick);
    const file = path.join(OUT, `intro_${name}_${mode}.png`);
    await page.locator('#game').screenshot({ path: file });
    await page.close(); console.log(file);
  }
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await page.goto(`${URL_}/?record=1&stage=stage01&theme=${mode}`);
  await page.waitForFunction(() => window.__rec);
  await page.evaluate(async () => { window.__rec.stage((w) => { w.spawnT = 1e9; }); window.__rec.settle(); window.__rec.draw();
    const v = await import('/src/render/view.js'), g = document.getElementById('game').getContext('2d'); v.drawScene(g, 'title', window.__rec.world()); });
  const file = path.join(OUT, `intro_0_title_${mode}.png`);
  await page.locator('#game').screenshot({ path: file });
  await page.close(); console.log(file);
  await browser.close(); process.exit(0);
}
// --mg: the hidden-room mini-games, each started in the real page and played to a telling moment
// (bot = the scripted player; frames = sim ticks), plus win/lose result banners.
if (process.argv.includes('--mg')) {
  const SHOTS_MG = {
    dial: `async (r) => { const m = await import('/src/sim/minigame.js'), b = await import('/src/dev/bot.js'); r.stage((w) => { w.spawnT = 1e9; w.player.state = 'door'; m.startMinigame(w, 'dial'); });
      const bot = b.createBot(); let w; r.stage((x) => { w = x; }); for (let i = 0; i < 600 && w.minigame.stage < 1; i++) r.press(bot.cmd(w)); r.press(0, 22); }`,
    wire: `async (r) => { const m = await import('/src/sim/minigame.js'), b = await import('/src/dev/bot.js'); r.stage((w) => { w.spawnT = 1e9; w.player.state = 'door'; m.startMinigame(w, 'wire'); });
      const bot = b.createBot(); let w; r.stage((x) => { w = x; }); for (let i = 0; i < 120; i++) r.press(bot.cmd(w)); }`,
    code: `async (r) => { const m = await import('/src/sim/minigame.js'); r.stage((w) => { w.spawnT = 1e9; w.player.state = 'door'; m.startMinigame(w, 'code'); }); r.press(0, 72); }`,
    dodge: `async (r) => { const m = await import('/src/sim/minigame.js'), b = await import('/src/dev/bot.js'); r.stage((w) => { w.spawnT = 1e9; w.player.state = 'door'; m.startMinigame(w, 'dodge'); });
      const bot = b.createBot(); let w; r.stage((x) => { w = x; }); for (let i = 0; i < 400 && !(w.minigame.jumpT > 12 && w.minigame.x > -0.75); i++) r.press(bot.cmd(w)); }`,
    pins: `async (r) => { const m = await import('/src/sim/minigame.js'), b = await import('/src/dev/bot.js'); r.stage((w) => { w.spawnT = 1e9; w.player.state = 'door'; m.startMinigame(w, 'pins'); });
      const bot = b.createBot(); let w; r.stage((x) => { w = x; }); for (let i = 0; i < 600 && w.minigame.index < 2; i++) r.press(bot.cmd(w)); r.press(0, 9); }`,
    win: `async (r) => { const m = await import('/src/sim/minigame.js'), b = await import('/src/dev/bot.js'); r.stage((w) => { w.spawnT = 1e9; w.player.state = 'door'; m.startMinigame(w, 'pins'); });
      const bot = b.createBot(); let w; r.stage((x) => { w = x; }); for (let i = 0; i < 900 && w.minigame.phase === 'play'; i++) r.press(bot.cmd(w)); r.press(0, 3); }`,
    lose: `async (r) => { const m = await import('/src/sim/minigame.js'); r.stage((w) => { w.spawnT = 1e9; w.player.state = 'door'; m.startMinigame(w, 'dial'); });
      let w; r.stage((x) => { w = x; }); for (let i = 0; i < 900 && w.minigame.phase === 'play'; i++) r.press(i % 37 === 5 ? 16 : 0); r.press(0, 3); }`,
  };
  for (const theme of ['dark', 'light']) for (const [name, fn] of Object.entries(SHOTS_MG)) {
    const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    await page.goto(`${URL_}/?record=1&stage=stage02&theme=${theme}`);
    await page.waitForFunction(() => window.__rec);
    await page.evaluate(`(${fn})(window.__rec).then(() => { window.__rec.settle(); window.__rec.draw(); })`);
    const file = path.join(OUT, `mg_${name}_${theme}.png`);
    await page.locator('#game').screenshot({ path: file });
    await page.close(); console.log(file);
  }
  await browser.close(); process.exit(0);
}
if (process.argv.includes('--ui')) {
  const SHOTS_UI = {
    pause: `async () => { const ui = await import('/src/render/ui.js'), th = await import('/src/render/theme.js'), g = document.getElementById('game').getContext('2d');
      ui.drawPauseButton(g, th.getTheme(), true); ui.drawPauseOverlay(g, th.getTheme(), { stage: 1, selected: 'resume' }); }`,
    pausebtn: `async () => { const ui = await import('/src/render/ui.js'), th = await import('/src/render/theme.js'), g = document.getElementById('game').getContext('2d');
      ui.drawPauseButton(g, th.getTheme(), false); }`,
    select: `async () => { const ui = await import('/src/render/ui.js'), th = await import('/src/render/theme.js'), g = document.getElementById('game').getContext('2d');
      ui.drawStageSelect(g, th.getTheme(), ui.stageSelectModel({ cleared: [1, 2], missions: [1] }, { unlocked: false, selected: 3, daily: { date: '2026-11-27', best: 83 } })); }`,
    board: `async () => { const ui = await import('/src/render/ui.js'), th = await import('/src/render/theme.js'), g = document.getElementById('game').getContext('2d');
      const names = ['Nightjar', 'K. Okafor', 'Lumi', 'agent_47b', 'Ссср-Борис', 'Mia', 'Tanaka', 'Bundesgeheimdienst-Praktikant', 'Zed', 'Q'];
      ui.drawLeaderboard(g, th.getTheme(), { date: '2026-11-27', rows: [...names.map((n, i) => ({ rank: i + 1, name: n, time: 58 + i * 4 })), { rank: 17, name: 'YOU-jin', time: 101, me: true }] }); }`,
    ghost: `async () => { const sm = await import('/src/render/stickman.js'), g = document.getElementById('game').getContext('2d');
      sm.drawStickman(g, { action: 'walk', phase: 0.35, facing: 1 }, { x: 200, y: 633, scale: 0.82, role: 'ghost' }); }`,
  };
  for (const theme of ['dark', 'light']) for (const [name, fn] of Object.entries(SHOTS_UI)) {
    const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    await page.goto(`${URL_}/?record=1&stage=stage01&theme=${theme}`);
    await page.waitForFunction(() => window.__rec);
    await page.evaluate(() => { window.__rec.stage((w) => { w.spawnT = 1e9; w.player.x = 300; }); window.__rec.settle(); window.__rec.draw(); });
    await page.evaluate(`(async () => { (await import('/src/render/theme.js')).setTheme('${theme}'); await (${fn})(); })()`);   // the page's theme module instance may differ
    const file = path.join(OUT, `ui_${name}_${theme}.png`);
    await page.locator('#game').screenshot({ path: file });
    await page.close(); console.log(file);
  }
  await browser.close(); process.exit(0);
}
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
