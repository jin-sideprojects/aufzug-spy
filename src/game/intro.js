// Intro cutscene timeline (render/menu side, never part of the sim). Time is counted in loop
// ticks (60 Hz), so the cutscene runs the same on every device and in the still tool.
//   city 0-180   camera eases down over the night city onto the enemy HQ tower
//   roof 180-360 the hero on the roof with the floppy disk; an agent's shadow passes a window
//   logo 360-600 the logo lights up in neon, TAP TO START blinks
// A tap in city/roof skips (→ title); a tap in the logo part starts the game; at 600 it ends (→ title).
export const INTRO_TICKS = 600;
export const INTRO_PARTS = [
  { name: 'city', from: 0, to: 180 },
  { name: 'roof', from: 180, to: 360 },
  { name: 'logo', from: 360, to: INTRO_TICKS },
];
const LOGO_FROM = INTRO_PARTS[2].from;
const BLINK_TICKS = 30;
const LOGO_WARM_TICKS = 60;
// on/off pattern while the neon warms up (one entry per 4 ticks): flickers, then holds
const WARM = [0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1];

export function introPart(tick) {
  const k = Math.max(0, tick);
  for (const p of INTRO_PARTS) if (k < p.to) return { name: p.name, t: (k - p.from) / (p.to - p.from) };
  return { name: 'logo', t: 1 };
}

export const tapVisible = (tick) => tick >= LOGO_FROM && Math.floor((tick - LOGO_FROM) / BLINK_TICKS) % 2 === 0;

// 0 = logo off, 1 = fully lit; between them a deterministic flicker then a fade to full
export function logoLight(tick) {
  const k = tick - LOGO_FROM;
  if (k < 0) return 0;
  if (k >= LOGO_WARM_TICKS) return 1;
  return WARM[Math.floor(k / 4)] ? 0.55 + 0.45 * (k / LOGO_WARM_TICKS) : 0;
}

export function createIntro({ onDone } = {}) {
  let tick = 0, done = false, result = null;
  const finish = (r) => { if (done) return null; done = true; result = r; onDone?.(r); return r; };
  return {
    get tick() { return tick; },
    get done() { return done; },
    get result() { return result; },
    update() { if (done) return; tick += 1; if (tick >= INTRO_TICKS) finish('end'); },
    tap() { return done ? null : finish(tick >= LOGO_FROM ? 'start' : 'skip'); },
  };
}

// first run only: no saved introSeen and not a dev/record/direct-play launch
export function shouldAutoIntro(settings, search) {
  const q = new URLSearchParams(search || '');
  return !settings?.introSeen && !q.has('play') && !q.has('record');
}
export const markIntroSeen = (settings) => ({ ...settings, introSeen: true });
