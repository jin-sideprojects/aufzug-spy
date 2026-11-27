// Entry point: canvas + letterbox, 60 Hz fixed-step loop, keyboard + touch → sim.
// ?preview=1 shows the stickman rig preview; ?tune=1 adds the elevator feel panel.
import stage01 from '../stages/stage01.json';
import { createWorld, step } from './sim/world.js';
import { createLoop } from './game/loop.js';
import { createKeyboard } from './input/keyboard.js';
import { createTouchPad } from './input/touch.js';
import { createViewport, LOGICAL_W, LOGICAL_H } from './input/viewport.js';
import { BUTTON_LAYOUT } from './input/layout.js';
import { drawWorld, drawControls, drawActor, createCamera, updateCamera } from './render/view.js';
import { startPreview } from './dev/preview.js';
import { createDemoPolicy } from './dev/demo.js';
import { getTheme, setTheme, otherTheme, resolveThemeName } from './render/theme.js';
import { loadSettings, saveSettings } from './game/settings.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const settings = loadSettings();
setTheme(resolveThemeName(location.search, settings));
// Settings: T toggles the theme and remembers it (the settings screen arrives with Task 9/10).
export function chooseTheme(name) { setTheme(name); settings.theme = getTheme().name; saveSettings(settings); document.body.style.background = getTheme().letterbox; }
document.body.style.background = getTheme().letterbox;
window.addEventListener('keydown', (e) => { if (e.code === 'KeyT') chooseTheme(otherTheme()); });

if (params.has('preview')) startPreview(canvas);
else startGame();

function startGame() {
  const g = canvas.getContext('2d');
  let world = createWorld(stage01, 1), cam = createCamera(world);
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
  const restart = () => { world = createWorld(stage01, 1); cam = createCamera(world); };
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyR') restart(); });

  const toPad = (type) => (e) => {
    if (type === 'down') canvas.setPointerCapture?.(e.pointerId);
    const l = vp.toLogical(e.clientX, e.clientY);
    touch.onPointer(type, e.pointerId, l.x, l.y);
    e.preventDefault();
  };
  canvas.addEventListener('pointerdown', toPad('down'));
  canvas.addEventListener('pointermove', toPad('move'));
  canvas.addEventListener('pointerup', toPad('up'));
  canvas.addEventListener('pointercancel', toPad('cancel'));
  canvas.addEventListener('lostpointercapture', toPad('up'));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const tune = params.has('tune') ? import('./dev/tune.js').then((m) => m.createTunePanel(restart, chooseTheme)) : null;
  let panel = null; tune?.then((p) => { panel = p; });

  if (params.has('record')) { exposeRecorder(); return; }

  let lastDraw = null;
  const loop = createLoop({
    onTick: () => step(world, keyboard.cmd() | touch.cmd()),
    onDraw: () => {
      const now = performance.now(), dt = lastDraw === null ? 0 : Math.min(0.1, (now - lastDraw) / 1000); lastDraw = now;
      updateCamera(cam, world, dt);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = getTheme().letterbox; g.fillRect(0, 0, vp.screenW, vp.screenH);
      g.setTransform(vp.scale * dpr, 0, 0, vp.scale * dpr, vp.offsetX * dpr, vp.offsetY * dpr);
      g.save(); g.beginPath(); g.rect(0, 0, LOGICAL_W, LOGICAL_H); g.clip();
      drawWorld(g, world, cam);
      drawControls(g, BUTTON_LAYOUT, (name) => touch.pressed(name));
      g.restore();
      panel?.readout(world);
    },
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { loop.pause(); touch.reset(); keyboard.reset(); }
    else { loop.resume(); lastDraw = null; }
  });
  const frame = (now) => { loop.feed(now); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);

  // ?record=1: no real-time loop. tools/record.mjs calls __rec.tick()/draw() per frame (deterministic).
  function exposeRecorder() {
    const demo = createDemoPolicy(), cmds = [];
    let actors = [];
    const draw = () => {
      updateCamera(cam, world, 1 / 60);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = getTheme().letterbox; g.fillRect(0, 0, vp.screenW, vp.screenH);
      g.setTransform(vp.scale * dpr, 0, 0, vp.scale * dpr, vp.offsetX * dpr, vp.offsetY * dpr);
      drawWorld(g, world, cam);
      for (const a of actors) drawActor(g, world, cam, a);
      const c = cmds[cmds.length - 1] || 0;
      drawControls(g, BUTTON_LAYOUT, (name) => (c & { LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, FIRE: 16, JUMP: 32 }[name]) !== 0);
    };
    window.__rec = {
      tick() { const c = demo.cmd(world); cmds.push(c); step(world, c); updateCamera(cam, world, 1 / 60); return demo.phase; },
      draw,
      info: () => ({ tick: world.tick, phase: demo.phase, events: world.events, player: world.player, cars: world.elevators }),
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
