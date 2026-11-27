// Entry point: canvas + letterbox, 60 Hz fixed-step loop, keyboard + touch → sim, scenes.
// URL options: ?stage=stage01|proto  ?seed=N  ?theme=dark|light  ?play=1 (skip title)
//              ?preview=1 (rig preview)  ?tune=1 (elevator feel panel)
//              ?record=1 [&bot=1] (deterministic frame-by-frame mode for tools/record.mjs, tools/stills.mjs)
import stage01 from '../stages/stage01.json';
import proto from '../stages/proto.json';
import { createWorld, step } from './sim/world.js';
import { createLoop } from './game/loop.js';
import { createScenes } from './game/scenes.js';
import { createKeyboard } from './input/keyboard.js';
import { createTouchPad } from './input/touch.js';
import { createViewport, LOGICAL_W, LOGICAL_H } from './input/viewport.js';
import { BUTTON_LAYOUT } from './input/layout.js';
import { BTN } from './sim/input.js';
import { drawWorld, drawControls, drawActor, drawScene, createCamera, updateCamera } from './render/view.js';
import { startPreview } from './dev/preview.js';
import { createDemoPolicy } from './dev/demo.js';
import { createBot } from './dev/bot.js';
import { getTheme, setTheme, otherTheme, resolveThemeName } from './render/theme.js';
import { loadSettings, saveSettings } from './game/settings.js';

const STAGES = { stage01, proto };
const params = new URLSearchParams(location.search);
const stageDef = STAGES[params.get('stage')] || stage01;
const seed = Number(params.get('seed') || 1);
const canvas = document.getElementById('game');
const settings = loadSettings();
setTheme(resolveThemeName(location.search, settings));
// Settings: T toggles the theme and remembers it (a settings screen comes with Task 10).
export function chooseTheme(name) { setTheme(name); settings.theme = getTheme().name; saveSettings(settings); document.body.style.background = getTheme().letterbox; }
document.body.style.background = getTheme().letterbox;
window.addEventListener('keydown', (e) => { if (e.code === 'KeyT') chooseTheme(otherTheme()); });

if (params.has('preview')) startPreview(canvas);
else startGame();

function startGame() {
  const g = canvas.getContext('2d');
  let world, cam;
  const newRun = () => { world = createWorld(stageDef, seed); cam = createCamera(world); };
  newRun();
  const scenes = createScenes({ onEnter: (name) => { if (name === 'play') newRun(); } });
  let vp, dpr;
  const fit = () => {
    dpr = window.devicePixelRatio || 1;
    vp = createViewport(window.innerWidth, window.innerHeight);
    canvas.style.width = `${window.innerWidth}px`; canvas.style.height = `${window.innerHeight}px`;
    canvas.width = Math.round(window.innerWidth * dpr); canvas.height = Math.round(window.innerHeight * dpr);
  };
  fit();
  window.addEventListener('resize', fit);

  const keyboard = createKeyboard(window);
  const touch = createTouchPad(BUTTON_LAYOUT);
  // title → play, clear/fail → title
  const advance = () => { if (scenes.current === 'title') scenes.go('play'); else if (scenes.current !== 'play') scenes.go('title'); };
  if (params.has('play') || params.has('record')) scenes.go('play');
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyR' && scenes.current === 'play') newRun();
    if ((e.code === 'Space' || e.code === 'Enter') && scenes.current !== 'play' && !e.repeat) advance();
  });

  const toPad = (type) => (e) => {
    e.preventDefault();
    if (scenes.current !== 'play') { if (type === 'down') advance(); return; }   // menus: any tap advances
    if (type === 'down') canvas.setPointerCapture?.(e.pointerId);
    const l = vp.toLogical(e.clientX, e.clientY);
    touch.onPointer(type, e.pointerId, l.x, l.y);
  };
  canvas.addEventListener('pointerdown', toPad('down'));
  canvas.addEventListener('pointermove', toPad('move'));
  canvas.addEventListener('pointerup', toPad('up'));
  canvas.addEventListener('pointercancel', toPad('cancel'));
  canvas.addEventListener('lostpointercapture', toPad('up'));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const tune = params.has('tune') ? import('./dev/tune.js').then((m) => m.createTunePanel(newRun, chooseTheme)) : null;
  let panel = null; tune?.then((p) => { panel = p; });

  const paint = (pressed, extra) => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = getTheme().letterbox; g.fillRect(0, 0, vp.screenW, vp.screenH);
    g.setTransform(vp.scale * dpr, 0, 0, vp.scale * dpr, vp.offsetX * dpr, vp.offsetY * dpr);
    g.save(); g.beginPath(); g.rect(0, 0, LOGICAL_W, LOGICAL_H); g.clip();
    drawWorld(g, world, cam);
    extra?.();
    drawControls(g, BUTTON_LAYOUT, pressed);
    drawScene(g, scenes.current, world);
    g.restore();
  };

  if (params.has('record')) { exposeRecorder(); return; }

  let lastDraw = null;
  const loop = createLoop({
    onTick: () => { if (scenes.current !== 'play') return; step(world, keyboard.cmd() | touch.cmd()); scenes.update(world); },
    onDraw: () => {
      const now = performance.now(), dt = lastDraw === null ? 0 : Math.min(0.1, (now - lastDraw) / 1000); lastDraw = now;
      updateCamera(cam, world, dt);
      paint((name) => touch.pressed(name));
      panel?.readout(world);
    },
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { loop.pause(); touch.reset(); keyboard.reset(); }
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
        const c = policy.cmd(world); cmds.push(c); step(world, c); scenes.update(world); updateCamera(cam, world, 1 / 60);
        return policy.phase ?? policy.mode;
      },
      draw,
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
