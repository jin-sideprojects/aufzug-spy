// src/render/stickman.js — adapter over the GrowKaz studio rig (vendor/growkaz, unmodified).
// The rig is time-free here: the caller passes `phase` (0..1, loops) every tick.
// Colours come from the active theme (src/render/theme.js).
//
// drawStickman(ctx, pose, opts)
//   pose = { action: 'idle'|'walk'|'run'|'jump'|'duck'|'shoot'|'ride', phase: 0..1, facing: 1|-1 }
//   opts = { x, y /* feet */, scale, role?: 'hero'|'enemy', tint?: css colour, alpha?: 0..1, silhouette?: bool, outfit?, expr? }
//   silhouette (unlit floor): hero = fedora shape + faint teal rim; enemy = sunglasses glint + faint red rim
//   role 'ghost' (ghost race): one translucent neon colour (theme.ghost), soft glow, no outfit — never mistaken for the hero
import { E, setStyle, rr, shade } from '../../vendor/growkaz/core.js';
import { STYLES } from '../../vendor/growkaz/styles.js';
import { POSES, walkPose, blendPose, drawFigure, bigFace } from '../../vendor/growkaz/rig2d.js';
import { getTheme } from './theme.js';

export const ACTIONS = ['idle', 'walk', 'run', 'jump', 'duck', 'shoot', 'ride'];
export const GHOST_ALPHA = 0.45;
// extra poses on top of the core seven: shootLow = crouched, gun out (low shot / ducking fire)
export const EXTRA_ACTIONS = ['shootLow', 'fall'];
const GUN_ACTIONS = ['shoot', 'shootLow'];

// the hero: trench coat + fedora; colours per theme
export const heroOutfit = (T = getTheme()) => ({ top: 'trench', head: 'fedora', ...T.figure.outfit });
// enemies: black suit, tie, sunglasses
export const enemyOutfit = (T = getTheme()) => ({ top: 'suit', color: T.enemy.suit, color2: T.enemy.tie, legs: T.enemy.suit, face: 'sunglasses' });

const TAU = Math.PI * 2;
const wrap = (p) => ((p % 1) + 1) % 1;

// Rig colours come from the studio's global style (S()). Register one runtime style per
// theme (+ one for silhouettes) on the studio STYLES table — the vendor files stay untouched.
function useStyle(T, silhouette) {
  const id = silhouette ? `ses_${T.name}_sil` : `ses_${T.name}`;
  if (!STYLES[id]) {
    const c = silhouette ? { ink: T.darkFloor.silhouette, inkFar: T.darkFloor.silhouette, feature: T.darkFloor.silhouette }
      : { ink: T.figure.ink, inkFar: T.figure.inkFar, feature: T.figure.feature };
    STYLES[id] = { ...STYLES.pop, ...c, name: id };
  }
  if (E.styleId !== id) setStyle(id);
}

// small breathing offset on the upper body, looping exactly once per phase cycle
function breatheLoop(p, phase, amt = 1) {
  const b = Math.sin(phase * TAU) * 1.8 * amt;
  const q = { ...p };
  for (const k of ['head', 'sh', 'eF', 'hF', 'eB', 'hB']) q[k] = [p[k][0], p[k][1] + b];
  return q;
}

export function poseFor(action, phase) {
  const ph = wrap(phase);
  switch (action) {
    case 'walk': return walkPose(ph * TAU);
    case 'run': return walkPose(ph * TAU, { run: true });
    case 'jump': return blendPose('ready', 'jump', Math.sin(ph * Math.PI)); // take-off → apex → landing
    case 'duck': return breatheLoop(POSES.crouch, ph, 0.6);
    case 'shoot': {
      // arm out; recoil kicks the hand up during the first quarter of the cycle
      const kick = Math.max(0, 1 - ph * 4) * 14;
      const p = POSES.point;
      return { ...p, hF: [p.hF[0] - kick * 0.3, p.hF[1] - kick], eF: [p.eF[0], p.eF[1] - kick * 0.4] };
    }
    case 'shootLow': {
      const kick = Math.max(0, 1 - ph * 4) * 10;
      return { ...POSES.crouch, eF: [32, -104 - kick * 0.4], hF: [64 - kick * 0.3, -108 - kick] };
    }
    case 'fall': return POSES.fall;
    case 'ride': return breatheLoop(POSES.relaxed, ph, 0.7);
    case 'idle':
    default: return breatheLoop(POSES.stand, ph, 1);
  }
}

// gun tip in world coords for a shooter (where a muzzle flash goes)
export function muzzlePoint(pose, opts) {
  const p = poseFor(pose.action === 'shootLow' ? 'shootLow' : 'shoot', pose.phase ?? 0), f = pose.facing === -1 ? -1 : 1, s = opts.scale ?? 1;
  return { x: opts.x + f * s * (p.hF[0] + 26), y: opts.y + s * (p.hF[1] - 7) };
}

function drawPistol(ctx, p, x, y, s, f, ink) {
  const h = p.hF;
  ctx.save();
  ctx.translate(x, y); ctx.scale(f * s, s);
  rr(ctx, h[0] - 4, h[1] - 12, 30, 10, 3); ctx.fillStyle = ink; ctx.fill();   // barrel + slide
  rr(ctx, h[0] - 4, h[1] - 6, 10, 16, 3); ctx.fill();                        // grip
  ctx.restore();
}

export function drawStickman(ctx, pose, opts) {
  const T = getTheme();
  if (opts.role === 'ghost') {                      // ghost race: translucent single-colour neon figure
    ctx.save(); ctx.shadowBlur = 16; ctx.shadowColor = T.ghost.glow;
    drawStickman(ctx, pose, { ...opts, role: 'hero', silhouette: false, tint: T.ghost.ink, ghost: true, alpha: (opts.alpha ?? 1) * GHOST_ALPHA });
    ctx.restore();
    return;
  }
  const sil = !!opts.silhouette;
  useStyle(T, sil);
  const action = ACTIONS.includes(pose.action) || EXTRA_ACTIONS.includes(pose.action) ? pose.action : 'idle';
  const p = poseFor(action, pose.phase ?? 0);
  const f = pose.facing === -1 ? -1 : 1;
  const s = opts.scale ?? 1;
  const enemy = opts.role === 'enemy';
  const tinted = !sil && typeof opts.tint === 'string';
  const silOutfit = enemy ? undefined : { head: 'fedora', headColor: T.darkFloor.silhouette };
  const fig = {
    x: opts.x, y: opts.y, s, facing: f, pose: p,
    outfit: tinted ? undefined : sil ? silOutfit : (opts.outfit ?? (enemy ? enemyOutfit(T) : heroOutfit(T))),
    expr: opts.expr ?? (GUN_ACTIONS.includes(action) || enemy ? 'determined' : 'neutral'),
    alpha: opts.alpha,
    rim: { color: T.figure.rim },
  };
  let ink = E.style.ink;
  if (sil) { fig.rim = { color: enemy ? T.darkFloor.rimEnemy : T.darkFloor.rimHero, w: 2.5 }; fig.shadow = false; }
  if (tinted) { ink = opts.tint; fig.ink = opts.tint; fig.inkFar = opts.ghost ? opts.tint : shade(opts.tint, -0.2); fig.rim = false; }
  if (opts.ghost) fig.shadow = false;               // a ghost casts no shadow
  drawFigure(ctx, fig);
  if (!enemy && !sil && !tinted) drawCosmeticLayer(ctx, p, opts.x, opts.y, s, f, opts.cosmeticTier ?? 1, T.cosmetic);
  if (GUN_ACTIONS.includes(action)) {
    ctx.save(); if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    drawPistol(ctx, p, opts.x, opts.y, s, f, ink);
    ctx.restore();
  }
  if (sil && enemy) drawGlint(ctx, p, opts.x, opts.y, s, f, T.darkFloor.glint, opts.alpha);
}

// tiered hero cosmetics drawn purely as an adapter layer over the unmodified rig
function drawCosmeticLayer(ctx, p, x, y, s, f, tier, C) {
  if (!C || tier < 1) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(f * s, s);
  const hx = p.head[0], hy = p.head[1], sx = p.sh[0], sy = p.sh[1];
  if (tier === 1) {
    // Lv.1 (1-10): tie & earpiece
    ctx.fillStyle = C.tie; rr(ctx, sx - 2, sy + 6, 5, 22, 2); ctx.fill();
    ctx.fillStyle = C.trim; ctx.beginPath(); ctx.arc(hx - 10, hy + 2, 3, 0, TAU); ctx.fill();
  } else if (tier === 2) {
    // Lv.2 (11-20): trench collar & sunglasses
    ctx.fillStyle = C.shades; rr(ctx, hx + 1, hy - 10, 24, 8, 2); ctx.fill();
    ctx.strokeStyle = C.trim; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx - 10, sy + 4); ctx.lineTo(sx, sy + 16); ctx.lineTo(sx + 10, sy + 4); ctx.stroke();
  } else if (tier === 3) {
    // Lv.3 (21-30): tactical vest & headset
    ctx.fillStyle = C.vest; rr(ctx, sx - 12, sy + 4, 24, 34, 4); ctx.fill();
    ctx.strokeStyle = C.trim; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(hx - 10, hy, 5, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 10, hy + 4); ctx.lineTo(hx + 6, hy + 10); ctx.stroke();
  } else if (tier === 4) {
    // Lv.4 (31-40): night-vision goggles & shoulder pads
    ctx.fillStyle = C.vest; rr(ctx, sx - 16, sy - 2, 32, 10, 4); ctx.fill();
    ctx.fillStyle = C.goggle; rr(ctx, hx + 2, hy - 11, 10, 8, 2); ctx.fill(); rr(ctx, hx + 14, hy - 11, 10, 8, 2); ctx.fill();
  } else {
    // Lv.5+ (41+): holo scarf & neon trim (cycles trim/holo accent on higher tiers)
    const accent = tier % 2 === 1 ? C.holo : C.goggle;
    ctx.fillStyle = accent; rr(ctx, sx - 14, sy - 2, 28, 9, 4); ctx.fill();
    ctx.fillRect(sx - 14, sy + 4, 8, 22);
    ctx.strokeStyle = C.trim; ctx.lineWidth = 3; ctx.strokeRect(sx - 12, sy + 8, 24, 30);
    ctx.fillStyle = C.trim; rr(ctx, hx + 2, hy - 10, 22, 6, 2); ctx.fill();
  }
  ctx.restore();
}

// two faint glints where the sunglasses lenses are
function drawGlint(ctx, p, x, y, s, f, color, alpha) {
  ctx.save();
  ctx.globalAlpha *= 0.75 * (alpha ?? 1);
  ctx.translate(x, y); ctx.scale(f * s, s);
  ctx.fillStyle = color;
  ctx.fillRect(p.head[0] + 3, p.head[1] - 8, 6, 2.5);
  ctx.fillRect(p.head[0] + 21, p.head[1] - 8, 6, 2.5);
  ctx.restore();
}

// big hero face (fedora) for the app icon
export function drawHeroFace(g, cx, cy, r) {
  const T = getTheme();
  useStyle(T, false);
  bigFace(g, cx, cy, r, { outfit: heroOutfit(T), expr: 'determined', rimColor: T.figure.rim });
}

// vertical extent helper for layout (base rig height ≈ 240 units)
export const STICKMAN_HEIGHT = 240;
