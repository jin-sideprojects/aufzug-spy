// Entry point: canvas + letterbox, 60 Hz fixed-step loop, keyboard + touch → sim, scenes.
// URL options: ?stage=stage01..stage10|proto  ?seed=N  ?theme=dark|light (dev only; the app is dark)  ?play=1 (skip title)
//              ?preview=1 (rig preview)  ?tune=1 (elevator feel panel)
//              ?record=1 [&bot=1] (deterministic frame-by-frame mode for tools/record.mjs, tools/stills.mjs)
import { loadStage, nextStage } from './game/stages.js';
import { parseDevQuery } from './game/devQuery.js';
import { loadProgress, saveProgress, recordStageClear, recordLastPlayed, stageNumToName, resumeLevel } from './game/progress.js';
import { normalizeLoadout, cycleLoadoutSlot, hexToHsl, hslToHex } from './game/customize.js';
import { createWorld, step } from './sim/world.js';
import { createLoop } from './game/loop.js';
import { createScenes, shouldPromote, PROMOTION_DURATION_MS } from './game/scenes.js';
import { createPointerRouter } from './game/pointerRouter.js';
import { createKeyboard } from './input/keyboard.js';
import { createTouchPad } from './input/touch.js';
import { createViewport, readSafeInsets, LOGICAL_W, LOGICAL_H } from './input/viewport.js';
import { buttonLayout } from './input/layout.js';
import { BTN } from './sim/input.js';
import { TUNING } from './sim/constants.js';
import { drawWorld, drawControls, drawActor, drawScene, createCamera, updateCamera, stageNumber } from './render/view.js';
import { drawPauseButton, drawPauseOverlay } from './render/ui.js';
import { createPause } from './game/pause.js';
import { startPreview } from './dev/preview.js';
import { createFx } from './render/fx.js';
import { createSfx } from './render/sfx.js';
import { createDemoPolicy } from './dev/demo.js';
import { createBot } from './dev/bot.js';
import { getTheme, setTheme, resolveThemeName, setStage } from './render/theme.js';
import { loadSettings, saveSettings } from './game/settings.js';
import { createGamepad } from './input/gamepad.js';
import { createTilt } from './input/tilt.js';
import { DEFAULT_SETTINGS, settingsHit, inEntry, inIntroEntry, applySettingsAction } from './game/settingsScreen.js';
import { PROMO_CUSTOMIZE_BTN, TITLE_MAP_BTN, TITLE_CUSTOMIZE_BTN, customizeHit, stageSelectHit } from './render/ui.js';
import { createIntro, shouldAutoIntro, markIntroSeen } from './game/intro.js';
import { drawIntro } from './render/intro.js';

const params = new URLSearchParams(location.search);
const dev = parseDevQuery(location.search);
let progress = loadProgress();
let stageName = dev.hasExplicitStage ? dev.stageName : stageNumToName(resumeLevel(progress));
const seed = dev.seed;
let stageDef = loadStage(stageName, 'easy', seed);
setStage(params.get('stagetheme') || stageDef.theme || 'office');   // building look; ?stagetheme= previews another
const canvas = document.getElementById('game');
let settings = { ...DEFAULT_SETTINGS, ...loadSettings(), progress, selectSeed: seed };
// tiltDenied / progress / select* are screen/separate-store state, never saved in ses.settings
const save = (s) => { const { tiltDenied, progress: _p, selectPage, selectSelected, selectSeed, ...keep } = s; saveSettings(keep); };
setTheme(resolveThemeName(location.search, settings));
// the app is dark only (light mode left the menu); chooseTheme stays for the dev tune panel
export function chooseTheme(name) { setTheme(name); document.body.style.background = getTheme().letterbox; }
document.body.style.background = getTheme().letterbox;

if (params.has('icon') || params.has('splash')) import('./dev/brand.js').then(({ drawIcon, drawSplash }) => {
  const icon = params.has('icon'), w = icon ? 1024 : 1080, h = icon ? 1024 : 1920;
  canvas.width = w; canvas.height = h; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  const g = canvas.getContext('2d');
  if (icon) drawIcon(g, w); else drawSplash(g, w, h);
  window.__brandReady = true;
});
else if (params.has('preview')) startPreview(canvas);
else startGame();

function startGame() {
  const g = canvas.getContext('2d');
  let world, cam, touch = null, inputCmd = null, pause = null;
  const fx = createFx();
  const sfx = createSfx();
  sfx.setMuted(!!settings.muted);
  // the run uses the stage with the game difficulty chosen in Settings (easy = as tuned)
  const newRun = () => {
    world = createWorld(loadStage(stageName, settings.difficulty ?? 'easy', seed), seed);
    const tier = dev.rank ?? settings.cosmeticTier ?? 1;
    if (tier > world.cosmeticTier) world.cosmeticTier = tier;
    if (tier > world.agentRank) world.agentRank = tier;
    cam = createCamera(world); fx.items = []; fx.shake = 0; sfx.reset();
  };
  newRun();
  // every scene change releases held buttons; a new run starts with the currently held buttons as
  // 'already pressed' so the Space/A that started the game does not also jump
  const scenes = createScenes({ onEnter: (name) => {
    touch?.reset(); pause?.reset(); sfx.setMoveLoop(false);
    if (name === 'play') {
      newRun();
      world.prevCmd = inputCmd?.() ?? 0;
      const n = stageNumber(stageName);
      if (n) { progress = recordLastPlayed(progress, n); saveProgress(progress); settings = { ...settings, progress }; }
    } else if (name === 'clear') {
      const n = stageNumber(stageName);
      if (n) {
        const allM = (world.missions ?? []).every((m) => m.state === 'done');
        progress = recordStageClear(progress, n, { score: world.score, timeLeft: world.timeLeft, allMissions: allM });
        saveProgress(progress);
        settings = { ...settings, progress };
      }
    }
  } });
  let vp, dpr;
  const fit = () => {
    dpr = window.devicePixelRatio || 1;
    const probe = document.getElementById('safe-probe');
    vp = createViewport(window.innerWidth, window.innerHeight, readSafeInsets(() => getComputedStyle(probe)));   // keep clear of notch / home bar
    canvas.style.width = `${window.innerWidth}px`; canvas.style.height = `${window.innerHeight}px`;
    canvas.width = Math.round(window.innerWidth * dpr); canvas.height = Math.round(window.innerHeight * dpr);
  };
  fit();
  window.addEventListener('resize', fit);

  const keyboard = createKeyboard(window);
  touch = createTouchPad(buttonLayout(settings.controlsSide));
  const gamepad = createGamepad(() => navigator.getGamepads?.() ?? []);
  const tilt = createTilt({ sensitivity: settings.tiltSensitivity, level: settings.tiltLevel ?? 0 });
  tilt.enabled = !!settings.tilt;
  window.addEventListener('deviceorientation', (e) => tilt.onOrientation(e.gamma));
  inputCmd = () => keyboard.cmd() | touch.cmd() | gamepad.cmd() | tilt.cmd();
  const settingsAction = async (action) => {
    if (action === 'back') { scenes.go('title'); return; }
    if (action === 'calibrate') { tilt.calibrate(); settings = { ...settings, tiltLevel: tilt.level }; save(settings); return; }
    if (action === 'tiltToggle' && !settings.tilt && typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
      let ok = false;
      try { ok = (await DeviceOrientationEvent.requestPermission()) === 'granted'; } catch { ok = false; }   // newer Chrome / iOS ask first
      if (!ok) { settings = { ...settings, tiltDenied: true }; return; }      // shown on the settings screen, not saved
      settings = { ...settings, tiltDenied: false };
    }
    settings = applySettingsAction(settings, action);
    tilt.enabled = settings.tilt; tilt.setSensitivity(settings.tiltSensitivity);
    sfx.setMuted(settings.muted);
    if (action === 'controlsSide') touch.setLayout(buttonLayout(settings.controlsSide));
    save(settings);
  };
  const goNextStage = () => {
    stageName = nextStage(stageName); stageDef = loadStage(stageName, settings.difficulty ?? 'easy', seed);
    if (!params.get('stagetheme')) setStage(stageDef.theme || 'office');
    scenes.go('play');
  };
  // title → play, clear → promotion (every 10 levels) | play, fail → title
  const advance = () => {
    if (!scenes.canAdvance()) return;
    if (scenes.current === 'title') scenes.go('play');
    else if (scenes.current === 'clear' && nextStage(stageName)) {          // straight on to promotion or next building
      if (shouldPromote(stageName)) {
        const nextRank = Math.floor((stageNumber(stageName) ?? 10) / 10) + 1;
        settings = { ...settings, agentRank: Math.max(settings.agentRank ?? 1, nextRank), cosmeticTier: Math.max(settings.cosmeticTier ?? 1, nextRank), nextRank };
        save(settings);
        scenes.go('promotion');
      } else goNextStage();
    } else if (scenes.current === 'promotion') goNextStage();
    else if (scenes.current !== 'play' && scenes.current !== 'settings') scenes.go('title');
  };
  if (dev.rank) settings = { ...settings, nextRank: dev.rank, cosmeticTier: dev.rank, agentRank: dev.rank };
  if (dev.scene === 'promotion') settings = { ...settings, promoLoop: true };
  if (dev.scene === 'play') scenes.go('play');
  else if (dev.scene === 'settings') scenes.go('settings');
  else if (dev.scene === 'promotion') { scenes.go('play'); scenes.update({ status: 'won' }); scenes.go('promotion'); }
  // opening cutscene: by itself on the first run, or from the title's "Watch intro". Ends → title;
  // TAP TO START (logo part) → stage play. Seen once = not shown automatically again.
  let intro = null;
  const startIntro = () => {
    intro = createIntro({ onDone: (r) => { settings = markIntroSeen(settings); save(settings); scenes.go(r === 'start' ? 'play' : 'title'); } });
    scenes.go('intro');
  };
  const tapIntro = () => { sfx.play('ui_tap'); intro.tap(); };
  if (scenes.current === 'title' && !dev.skipAutoIntro && shouldAutoIntro(settings, location.search)) startIntro();
  window.addEventListener('keydown', (e) => {
    sfx.unlock();
    if (scenes.current === 'intro') { if (['Space', 'Enter', 'Escape'].includes(e.code) && !e.repeat) tapIntro(); return; }
    if (scenes.current === 'promotion' && (e.code === 'ArrowRight' || e.code === 'ArrowLeft') && !e.repeat) {
      const next = Math.max(1, (settings.nextRank ?? 1) + (e.code === 'ArrowRight' ? 1 : -1));
      settings = { ...settings, nextRank: next, cosmeticTier: next, agentRank: next };
      world.cosmeticTier = next; world.agentRank = next;
      sfx.play('ui_tap'); return;
    }
    if ((e.code === 'Escape' || e.code === 'KeyP') && scenes.current === 'play' && !e.repeat) { pause.key(e.code); return; }
    if (e.code === 'KeyR' && scenes.current === 'play') newRun();
    if (e.code === 'KeyS' && scenes.current === 'title') { sfx.play('ui_tap'); scenes.go('settings'); }
    else if (e.code === 'Escape' && (scenes.current === 'settings' || scenes.current === 'select')) { sfx.play('ui_tap'); scenes.go('title'); }
    else if ((e.code === 'Space' || e.code === 'Enter') && scenes.current !== 'play' && scenes.current !== 'settings' && scenes.current !== 'select' && !e.repeat) { sfx.play('ui_tap'); advance(); }
  });

  let customReturn = 'title';
  const openCustomize = (from) => {
    customReturn = from;
    const maxTier = Math.max(settings.cosmeticTier ?? 1, world?.cosmeticTier ?? 1);
    settings = { ...settings, loadout: normalizeLoadout(settings.loadout, maxTier) };
    scenes.go('customize');
  };
  const menuTap = (x, y) => {
    sfx.unlock();
    if (scenes.current === 'customize') {
      const hit = customizeHit(x, y);
      if (!hit) return;
      sfx.play('ui_tap');
      if (hit.type === 'back') { scenes.go(customReturn); return; }
      const maxTier = Math.max(settings.cosmeticTier ?? 1, world?.cosmeticTier ?? 1);
      const cur = normalizeLoadout(settings.loadout, maxTier);
      let next = cur;
      if (hit.type === 'slot') next = cycleLoadoutSlot(cur, hit.slot, hit.dir, maxTier);
      else if (hit.type === 'swatch') next = { ...cur, [hit.colorKey]: hit.color };
      else if (hit.type === 'hue') { const { l } = hexToHsl(cur[hit.colorKey]); next = { ...cur, [hit.colorKey]: hslToHex(Math.round(hit.ratio * 360), 85, Math.max(15, Math.min(85, l || 50))) }; }
      else if (hit.type === 'light') { const { h } = hexToHsl(cur[hit.colorKey]); next = { ...cur, [hit.colorKey]: hslToHex(h, 85, Math.round(15 + hit.ratio * 70)) }; }
      settings = { ...settings, loadout: next }; save(settings);
      return;
    }
    if (scenes.current === 'select') {
      const page = settings.selectPage ?? Math.floor(((stageNumber(stageName) ?? 1) - 1) / 10);
      const hit = stageSelectHit(x, y, page);
      if (!hit) return;
      if (hit === 'back') { sfx.play('ui_tap'); scenes.go('title'); return; }
      if (hit === 'tab0' || hit === 'tab1' || hit === 'tab2') { sfx.play('ui_tap'); settings = { ...settings, selectPage: Number(hit[3]) }; return; }
      if (hit === 'prevPage') { sfx.play('ui_tap'); settings = { ...settings, selectPage: Math.max(0, page - 1) }; return; }
      if (hit === 'nextPage') { sfx.play('ui_tap'); settings = { ...settings, selectPage: page + 1 }; return; }
      if (typeof hit === 'number') {
        if (hit > (progress.highestUnlockedLevel ?? 1)) return;
        sfx.play('ui_tap');
        stageName = stageNumToName(hit);
        stageDef = loadStage(stageName, settings.difficulty ?? 'easy', seed);
        if (!params.get('stagetheme')) setStage(stageDef.theme || 'office');
        settings = { ...settings, selectSelected: hit };
        scenes.go('play');
      }
      return;
    }
    if (scenes.current === 'settings') { const a = settingsHit(x, y); if (a) { sfx.play('ui_tap'); settingsAction(a); } return; }
    if (scenes.current === 'intro') { tapIntro(); return; }
    if (scenes.current === 'title' && x >= TITLE_MAP_BTN.x && x <= TITLE_MAP_BTN.x + TITLE_MAP_BTN.w && y >= TITLE_MAP_BTN.y && y <= TITLE_MAP_BTN.y + TITLE_MAP_BTN.h) {
      sfx.play('ui_tap');
      const curN = stageNumber(stageName) ?? 1;
      settings = { ...settings, progress, selectPage: Math.floor((curN - 1) / 10), selectSelected: curN, selectSeed: seed };
      scenes.go('select');
      return;
    }
    if (scenes.current === 'title' && inEntry(x, y)) { sfx.play('ui_tap'); scenes.go('settings'); return; }
    if (scenes.current === 'title' && inIntroEntry(x, y)) { sfx.play('ui_tap'); startIntro(); return; }
    if (scenes.current === 'title' && x >= TITLE_CUSTOMIZE_BTN.x && x <= TITLE_CUSTOMIZE_BTN.x + TITLE_CUSTOMIZE_BTN.w && y >= TITLE_CUSTOMIZE_BTN.y && y <= TITLE_CUSTOMIZE_BTN.y + TITLE_CUSTOMIZE_BTN.h) { sfx.play('ui_tap'); openCustomize('title'); return; }
    if (scenes.current === 'promotion' && x >= PROMO_CUSTOMIZE_BTN.x && x <= PROMO_CUSTOMIZE_BTN.x + PROMO_CUSTOMIZE_BTN.w && y >= PROMO_CUSTOMIZE_BTN.y && y <= PROMO_CUSTOMIZE_BTN.y + PROMO_CUSTOMIZE_BTN.h) { sfx.play('ui_tap'); openCustomize('promotion'); return; }
    if (scenes.canAdvance()) sfx.play('ui_tap');
    advance();
  };
  // in-game pause: button at the top of the pad, Esc / P, or the app going to the background
  pause = createPause({
    onPause: () => { touch.reset(); sfx.setMoveLoop(false); sfx.play('ui_tap'); },
    onResume: () => { sfx.play('ui_tap'); world.prevCmd = inputCmd(); },
    onRestart: () => { sfx.play('ui_tap'); newRun(); world.prevCmd = inputCmd(); },
    onTitle: () => { sfx.play('ui_tap'); scenes.go('title'); },
  });
  const route = createPointerRouter({ scenes, touch, onMenuDown: menuTap, pause });
  const toPad = (type) => (e) => {
    e.preventDefault();
    if (type === 'down') sfx.unlock();
    if (type === 'down' && scenes.current === 'play') canvas.setPointerCapture?.(e.pointerId);
    const l = vp.toLogical(e.clientX, e.clientY);
    route(type, e.pointerId, l.x, l.y);
  };
  canvas.addEventListener('pointerdown', toPad('down'));
  canvas.addEventListener('pointermove', toPad('move'));
  canvas.addEventListener('pointerup', toPad('up'));
  canvas.addEventListener('pointercancel', toPad('cancel'));
  canvas.addEventListener('lostpointercapture', toPad('up'));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const tune = params.has('tune') ? import('./dev/tune.js').then((m) => m.createTunePanel(newRun, chooseTheme, () => { world.tuning = JSON.parse(JSON.stringify(TUNING)); })) : null;
  let panel = null; tune?.then((p) => { panel = p; });

  const toLogical = () => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = getTheme().letterbox; g.fillRect(0, 0, vp.screenW, vp.screenH);
    g.setTransform(vp.scale * dpr, 0, 0, vp.scale * dpr, vp.offsetX * dpr, vp.offsetY * dpr);
    g.save(); g.beginPath(); g.rect(0, 0, LOGICAL_W, LOGICAL_H); g.clip();
  };
  // the cutscene owns the whole screen (no world, no pad)
  const paintIntro = (tick) => { toLogical(); drawIntro(g, tick); g.restore(); };
  const paint = (pressed, extra) => {
    if (scenes.current === 'intro') { paintIntro(intro.tick); return; }
    toLogical();
    const [sx, sy] = fx.shakeOffset();
    g.save(); g.translate(sx, sy);
    drawWorld(g, world, cam, { loadout: settings.loadout });
    fx.draw(g, cam);
    extra?.();
    g.restore();
    drawControls(g, touch.layout, pressed);
    if (scenes.current === 'play' && !params.has('record')) {
      drawPauseButton(g, getTheme(), pause.paused);
      if (pause.paused) drawPauseOverlay(g, getTheme(), { stage: stageNumber(world.stageId) });
    }
    drawScene(g, scenes.current, world, settings, scenes.since());
    g.restore();
  };

  if (params.has('record')) { exposeRecorder(); return; }

  let lastDraw = null, lastPad = 0;
  const loop = createLoop({
    onTick: () => { if (scenes.current === 'intro') { intro.update(); return; } if (scenes.current !== 'play' || pause.paused) return; step(world, inputCmd()); fx.ingest(world); scenes.update(world); sfx.ingest(world, scenes.current); },
    onDraw: () => {
      if (scenes.current === 'promotion' && dev.scene !== 'promotion' && scenes.since() >= PROMOTION_DURATION_MS) goNextStage();
      const now = performance.now(), dt = lastDraw === null ? 0 : Math.min(0.1, (now - lastDraw) / 1000); lastDraw = now;
      updateCamera(cam, world, dt);
      fx.update(dt);
      const pad = gamepad.cmd(), padPress = pad & ~lastPad & (BTN.JUMP | BTN.FIRE); lastPad = pad;   // gamepad A/B also confirms menus
      if (padPress && scenes.current === 'intro') tapIntro();
      else if (padPress && scenes.current !== 'play' && scenes.current !== 'settings') advance();
      paint((name) => touch.pressed(name) || (pad & BTN[name]) !== 0);
      panel?.readout(world);
    },
  });

  document.addEventListener('visibilitychange', () => {
    sfx.onVisibilityChange(document.hidden);
    if (document.hidden) { loop.pause(); touch.reset(); keyboard.reset(); if (scenes.current === 'play') pause.onHidden(); }
    else { loop.resume(); lastDraw = null; }
  });
  const frame = (now) => { loop.feed(now); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);

  // ?record=1: no real-time loop. tools/*.mjs call __rec.tick()/draw() per frame (deterministic).
  function exposeRecorder() {
    const policy = params.has('bot') ? createBot() : createDemoPolicy(), cmds = [];
    let actors = [], after = 0;
    const draw = () => {
      updateCamera(cam, world, 1 / 60);
      const c = cmds[cmds.length - 1] || 0;
      paint((name) => (c & BTN[name]) !== 0, () => { for (const a of actors) drawActor(g, world, cam, a); });
    };
    window.__rec = {
      tick() {
        if (world.status !== 'playing') { after += 1; return after > 150 ? 'end' : world.status; }
        const c = policy.cmd(world); cmds.push(c); step(world, c); fx.ingest(world); fx.update(1 / 60); scenes.update(world); updateCamera(cam, world, 1 / 60);
        return policy.phase ?? policy.mode;
      },
      draw,
      drawIntro: (tick) => paintIntro(tick),          // tools/stills.mjs --intro
      info: () => ({ tick: world.tick, phase: policy.phase ?? policy.mode, status: world.status, score: world.score, lives: world.lives, docs: world.docs, events: world.events, player: world.player, cars: world.elevators }),
      cmds: () => cmds,
      world: () => world,
      stage(fn) { fn(world); },
      press(cmd, n = 1) { for (let i = 0; i < n; i++) step(world, cmd); },
      setActors(list) { actors = list; },
      settle() { cam.y = world.player.floor; },
    };
    draw();
  }
}
