// Hidden-room mini-games. Entering a hidden door starts one (world.rng picks the kind); the corridor
// freezes while it runs (world.step only steps the mini-game). All state lives in world.minigame
// (hashed) and every random choice comes from world.rng, so replays stay exact.
//
//   dial  SAFE CRACK   3 tumblers: stop the spinning needle in the green notch; the dial reverses and
//                      speeds up each time and the notch narrows; a miss jolts the dial; 2 misses = alarm
//   wire  CIRCUIT TAP  7 sparks run down 3 wires (◀ ▲ ▶), faster and faster; tap a spark's wire as it
//                      crosses the fuse line; 2 red decoys must NOT be tapped; a missed spark or a wrong
//                      tap is a mistake; 2 mistakes = blown
//   code  CODE SCAN    a 5-key code flashes one key at a time on the keypad (◀ ▲ ▶ ▼); repeat it; the first
//                      mistake replays the code from the start, the second fails
//   dodge LASER GRAB   run (◀▶) to the briefcase past a sweeping low beam (jump), a high beam (duck), a
//                      blinking curtain (wait) and a fast low beam; the first hit throws you back to the
//                      start, the second fails
//   pins  LOCKPICK     4 pins bounce at different speeds; FIRE when the current pin is up at the shear
//                      line; a miss drops the last set pin; 3 misses = the pick breaks
// Every game: level-scaled limit (shorter on higher levels), unlimited retries while time remains,
// then a result banner for RESULT_TICKS before the hero steps back out.
// Win: +MINIGAME_BONUS, +1 life, 30s timed shield refilled (no armor item). Lose: triggers alarm.
import { ARMOR_TICKS, JUMP_HEIGHT_PX, CARD_TICKS } from './constants.js';
import { raiseAlarm } from './cameras.js';
import { BTN } from './input.js';

export const MINIGAME_KINDS = ['dial', 'wire', 'code', 'dodge', 'pins'];
export const MINIGAME_BONUS = 500;
export const RESULT_TICKS = 50;                 // result banner shown before returning to the corridor
const FLASH_TICKS = 14;
export const WIRE_BTNS = [BTN.LEFT, BTN.UP, BTN.RIGHT];
export const CODE_DIRS = [BTN.LEFT, BTN.UP, BTN.RIGHT, BTN.DOWN];
export const CODE_ON = 22, CODE_STEP = 32;      // a code key is lit CODE_ON ticks of every CODE_STEP
const DIAL = { speeds: [0.011, 0.015, 0.019], halfW: [0.06, 0.046, 0.036] };
export const DODGE_HIT = 0.055, DODGE_CLEAR_PX = 45;
export const DODGE_JUMP_TICKS = 30, DODGE_SPEED = 0.014;   // a short hop: one jump clears one beam, not the next one too

const wrap = (v) => ((v % 1) + 1) % 1;
export function angleDist(a, b) { const d = Math.abs(a - b) % 1; return d > 0.5 ? 1 - d : d; }
const tri = (p) => 1 - Math.abs(2 * wrap(p) - 1);           // 0 → 1 → 0 once per unit
export const jumpPxOf = (jumpT, n = DODGE_JUMP_TICKS) => (jumpT > 0 ? 4 * JUMP_HEIGHT_PX * (jumpT / n) * (1 - jumpT / n) : 0);

function stageLevel(stageId) {
  const m = typeof stageId === 'string' && stageId.match(/^stage(\d+)$/);
  return m ? Math.max(1, Math.min(20, Number(m[1]))) : 1;
}
const levelTicks = (world, base) => base - (stageLevel(world.stageId) - 1) * 30;

function build(world, kind) {
  const rng = world.rng;
  const base = { kind, phase: 'play', result: null, resultT: 0, mistakes: 0, flash: null, flashT: 0 };
  if (kind === 'dial') {
    const pos = rng.int(0, 99) / 100;
    return { ...base, maxTicks: levelTicks(world, 1320), maxMistakes: 2, stage: 0, stages: 3, dir: 1, speed: DIAL.speeds[0], halfW: DIAL.halfW[0], pos, target: wrap(pos + 0.3 + rng.int(0, 40) / 100) };
  }
  if (kind === 'wire') {
    const lv = stageLevel(world.stageId), t = (lv - 1) / 19;
    const total = lv <= 4 ? 4 : lv <= 10 ? 5 : lv <= 16 ? 6 : 7;
    const decoyCount = lv <= 10 ? 1 : 2;
    const baseSpeed = 0.0084 + t * 0.0036, stepSpeed = 0.0008 + t * 0.0006;
    const gap = 0.42 - t * 0.14, halfW = 0.095 - t * 0.03;
    const decoys = new Set();
    while (decoys.size < decoyCount) decoys.add(rng.int(1, total - 1));
    const pulses = Array.from({ length: total }, (_, i) => ({ ch: rng.int(0, 2), y: -0.1 - i * gap, speed: baseSpeed + i * stepSpeed, decoy: decoys.has(i), hit: false, gone: false }));
    return { ...base, maxTicks: levelTicks(world, 1440), maxMistakes: 2, pulses, targetY: 0.82, halfW, cleared: 0 };
  }
  if (kind === 'code') {
    return { ...base, maxTicks: levelTicks(world, 1440), maxMistakes: 2, seq: Array.from({ length: 5 }, () => CODE_DIRS[rng.int(0, 3)]), index: 0, showing: true, showT: 0, lit: 0 };
  }
  if (kind === 'dodge') {
    return {
      ...base, maxTicks: levelTicks(world, 1440), maxMistakes: 2, startX: -0.85, x: -0.85, goalX: 0.82, jumpT: 0, duck: false, facing: 1, step: 0,
      lasers: [
        { type: 'low', x: -0.55, speed: 0, minX: -0.55, maxX: -0.55 },
        { type: 'high', x: -0.1, speed: 0.004, minX: -0.16, maxX: -0.04 },
        { type: 'curtain', x: 0.26, period: 80, onT: 45, t: rng.int(0, 79), on: true },
        { type: 'low', x: 0.62, speed: -0.009, minX: 0.54, maxX: 0.7 },
      ],
    };
  }
  // pins
  const speeds = [0.008, 0.010, 0.012, 0.014];
  for (let i = speeds.length - 1; i > 0; i--) { const j = rng.int(0, i); [speeds[i], speeds[j]] = [speeds[j], speeds[i]]; }
  const pins = speeds.map((speed) => { const phase = rng.int(0, 99) / 100; return { speed, phase, h: tri(phase), set: false }; });
  return { ...base, maxTicks: levelTicks(world, 1440), maxMistakes: 3, pins, index: 0, band: [0.8, 1.0] };
}

// kind: optional (tests, stills); otherwise world.rng picks one
export function startMinigame(world, kind) {
  const k = kind ?? MINIGAME_KINDS[world.rng.int(0, MINIGAME_KINDS.length - 1)];
  world.minigame = { ...build(world, k), ticks: 0 };
  world.minigame.ticks = world.minigame.maxTicks;
}

function flash(mg, kind) { mg.flash = kind; mg.flashT = FLASH_TICKS; }

function finish(world, won) {
  const mg = world.minigame, p = world.player;
  mg.phase = 'result'; mg.result = won ? 'win' : 'lose'; mg.resultT = RESULT_TICKS;
  if (won) {
    p.armorT = ARMOR_TICKS; p.cardT = CARD_TICKS;
    world.score += MINIGAME_BONUS;
    world.lives += 1;
    world.events.push({ type: 'minigameWin', kind: mg.kind });
  } else {
    raiseAlarm(world, 'minigame');
    world.events.push({ type: 'minigameLose', kind: mg.kind });
  }
}

// a mistake; time limit alone ends the game so the player can retry while time remains
function mistake(world) {
  const mg = world.minigame;
  mg.mistakes += 1; flash(mg, 'bad');
  world.events.push({ type: 'minigameMiss', kind: mg.kind });
  return false;
}
function good(world) { flash(world.minigame, 'good'); world.events.push({ type: 'minigameHit', kind: world.minigame.kind }); }

export function stepMinigame(world, cmd) {
  const mg = world.minigame;
  if (!mg) return;
  if (mg.flashT > 0 && --mg.flashT === 0) mg.flash = null;
  if (mg.phase === 'result') {
    if (--mg.resultT <= 0) { world.minigame = null; Object.assign(world.player, { state: 'idle', doorT: 0 }); }
    return;
  }
  const pressed = cmd & ~world.prevCmd;
  if (--mg.ticks <= 0) { finish(world, false); return; }
  STEP[mg.kind](world, mg, cmd, pressed);
}

const STEP = {
  dial(world, mg, cmd, pressed) {
    mg.pos = wrap(mg.pos + mg.dir * mg.speed);
    if (!(pressed & (BTN.FIRE | BTN.JUMP))) return;
    if (angleDist(mg.pos, mg.target) <= mg.halfW) {
      mg.stage += 1; good(world);
      if (mg.stage >= mg.stages) { finish(world, true); return; }
      mg.dir = -mg.dir; mg.speed = DIAL.speeds[mg.stage]; mg.halfW = DIAL.halfW[mg.stage];
      mg.target = wrap(mg.pos + mg.dir * (0.3 + world.rng.int(0, 40) / 100));
    } else if (!mistake(world)) mg.pos = wrap(mg.pos + mg.dir * 0.25);      // the dial jolts on a miss
  },

  wire(world, mg, cmd, pressed) {
    for (const p of mg.pulses) {
      if (p.hit || p.gone) continue;
      p.y += p.speed;
      if (p.y > mg.targetY + mg.halfW) { p.gone = true; if (!p.decoy && mistake(world)) return; }
    }
    const ch = WIRE_BTNS.findIndex((b) => pressed & b);
    if (ch >= 0) {
      const live = mg.pulses.filter((p) => !p.hit && !p.gone && p.ch === ch && Math.abs(p.y - mg.targetY) <= mg.halfW)
        .sort((a, b) => Math.abs(a.y - mg.targetY) - Math.abs(b.y - mg.targetY))[0];
      if (live) live.hit = true;
      if (!live || live.decoy) { if (mistake(world)) return; } else { mg.cleared += 1; good(world); }
    }
    if (mg.pulses.every((p) => p.decoy || p.hit || p.gone)) {
      if (mg.pulses.every((p) => p.decoy || p.hit)) finish(world, true);
      else { mg.pulses = build(world, 'wire').pulses; mg.cleared = 0; }
    }
  },

  code(world, mg, cmd, pressed) {
    if (mg.showing) {
      mg.showT += 1;
      if (mg.showT >= mg.seq.length * CODE_STEP) { mg.showing = false; mg.lit = null; return; }
      mg.lit = mg.showT % CODE_STEP < CODE_ON ? Math.floor(mg.showT / CODE_STEP) : null;
      return;
    }
    const key = CODE_DIRS.find((b) => pressed & b);
    if (!key) return;
    if (key === mg.seq[mg.index]) {
      mg.index += 1; good(world);
      if (mg.index >= mg.seq.length) finish(world, true);
    } else if (!mistake(world)) Object.assign(mg, { index: 0, showing: true, showT: 0, lit: 0 });   // watch it again
  },

  dodge(world, mg, cmd) {
    for (const l of mg.lasers) {
      if (l.type === 'curtain') { l.t = (l.t + 1) % l.period; l.on = l.t < l.onT; continue; }
      l.x += l.speed;
      if (l.x > l.maxX || l.x < l.minX) { l.speed = -l.speed; l.x = Math.max(l.minX, Math.min(l.maxX, l.x)); }
    }
    const dx = (cmd & BTN.RIGHT ? 1 : 0) - (cmd & BTN.LEFT ? 1 : 0);
    const pressed = cmd & ~world.prevCmd;
    if (dx) mg.facing = dx;
    mg.duck = mg.jumpT === 0 && (cmd & BTN.DOWN) !== 0;
    if (mg.jumpT === 0 && !mg.duck && (pressed & BTN.JUMP)) mg.jumpT = 1;
    else if (mg.jumpT > 0 && ++mg.jumpT > DODGE_JUMP_TICKS) mg.jumpT = 0;
    mg.x = Math.max(-0.92, Math.min(0.92, mg.x + dx * (mg.duck ? DODGE_SPEED / 2 : DODGE_SPEED)));
    if (dx) mg.step += 1;
    const jumpPx = jumpPxOf(mg.jumpT);
    for (const l of mg.lasers) {
      if (Math.abs(mg.x - l.x) >= DODGE_HIT) continue;
      const hit = l.type === 'low' ? jumpPx < DODGE_CLEAR_PX : l.type === 'high' ? !mg.duck : l.on;
      if (!hit) continue;
      if (mistake(world)) return;
      Object.assign(mg, { x: mg.startX, jumpT: 0, duck: false });       // thrown back to the start
      return;
    }
    if (mg.x >= mg.goalX) { good(world); finish(world, true); }
  },

  pins(world, mg, cmd, pressed) {
    for (const p of mg.pins) { if (p.set) { p.h = 0.9; continue; } p.phase = wrap(p.phase + p.speed); p.h = tri(p.phase); }
    if (!(pressed & (BTN.FIRE | BTN.JUMP))) return;
    const cur = mg.pins[mg.index];
    if (cur.h >= mg.band[0] && cur.h <= mg.band[1]) {
      cur.set = true; mg.index += 1; good(world);
      if (mg.index >= mg.pins.length) finish(world, true);
    } else if (!mistake(world) && mg.index > 0) { mg.index -= 1; mg.pins[mg.index].set = false; }   // the last set pin drops
  },
};
