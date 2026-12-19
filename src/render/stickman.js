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
import { resolveColor } from '../game/customize.js';

export const ACTIONS = ['idle', 'walk', 'run', 'jump', 'duck', 'shoot', 'ride'];
export const GHOST_ALPHA = 0.45;
export const COSMETIC_TIERS = 5;
// extra poses on top of the core seven: shootLow = crouched, gun out (low shot / ducking fire)
export const EXTRA_ACTIONS = ['shootLow', 'fall', 'salute', 'victory', 'inspect'];
const GUN_ACTIONS = ['shoot', 'shootLow'];

// the hero: trench coat + fedora; colours per theme (and optional loadout overrides)
export const heroOutfit = (T = getTheme(), loadout) => {
  const coatC = resolveColor(loadout?.coatColor, T.figure.outfit.color);
  const headC = resolveColor(loadout?.headColor, T.figure.outfit.headColor);
  const topMap = { hoodie: 'hoodie', tie: 'suit', stealth: 'suit', vest: 'suit' };
  const headMap = { none: 'none', cap: 'cap', fedora: 'fedora' };
  return {
    ...T.figure.outfit,
    top: topMap[loadout?.coat] ?? 'trench',
    head: headMap[loadout?.headgear] ?? 'fedora',
    color: coatC,
    headColor: headC,
  };
};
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
    case 'salute': {
      const p = POSES.stand;
      return breatheLoop({ ...p, eF: [22, -138], hF: [14, -158] }, ph, 0.5);
    }
    case 'victory': {
      const p = POSES.stand;
      return breatheLoop({ ...p, eF: [26, -156], hF: [34, -184], eB: [-22, -148], hB: [-28, -172] }, ph, 0.8);
    }
    case 'inspect': {
      const p = POSES.ready;
      return breatheLoop({ ...p, eF: [24, -124], hF: [42, -132] }, ph, 0.6);
    }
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
  const FACE_EXPR = { smile: 'smile', cool: 'neutral', wink: 'smirk', stern: 'determined' };
  const fig = {
    x: opts.x, y: opts.y, s, facing: f, pose: p,
    outfit: tinted ? undefined : sil ? silOutfit : (opts.outfit ?? (enemy ? enemyOutfit(T) : heroOutfit(T, opts.loadout))),
    expr: opts.expr ?? (!enemy && opts.loadout?.face ? (FACE_EXPR[opts.loadout.face] ?? 'neutral') : (GUN_ACTIONS.includes(action) || enemy ? 'determined' : 'neutral')),
    alpha: opts.alpha,
    rim: { color: T.figure.rim },
  };
  let ink = E.style.ink;
  if (!enemy && !sil && !tinted && opts.loadout?.faceColor) {
    ink = resolveColor(opts.loadout.faceColor, ink);
    fig.ink = ink;
    fig.inkFar = shade(ink, -0.2);
  }
  if (sil) { fig.rim = { color: enemy ? T.darkFloor.rimEnemy : T.darkFloor.rimHero, w: 2.5 }; fig.shadow = false; }
  if (tinted) { ink = opts.tint; fig.ink = opts.tint; fig.inkFar = opts.ghost ? opts.tint : shade(opts.tint, -0.2); fig.rim = false; }
  if (opts.ghost) fig.shadow = false;               // a ghost casts no shadow
  drawFigure(ctx, fig);
  if (!enemy && !sil && !tinted) drawCosmeticLayer(ctx, p, opts.x, opts.y, s, f, opts.cosmeticTier ?? 1, T.cosmetic, action, pose.phase ?? 0, opts.loadout);
  if (GUN_ACTIONS.includes(action)) {
    ctx.save(); if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    drawPistol(ctx, p, opts.x, opts.y, s, f, ink);
    ctx.restore();
  }
  if (sil && enemy) drawGlint(ctx, p, opts.x, opts.y, s, f, T.darkFloor.glint, opts.alpha);
}

// tiered hero cosmetics drawn purely as an adapter layer over the unmodified rig
function drawCosmeticLayer(ctx, p, x, y, s, f, tier, C, action = 'idle', phase = 0, loadout) {
  if (!C || tier < 1) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(f * s, s);
  const hx = p.head[0], hy = p.head[1], sx = p.sh[0], sy = p.sh[1];
  const moveSway = (action === 'walk' || action === 'run' ? 6 : action === 'jump' ? 9 : 1.5) * Math.sin(phase * TAU);
  const accent = resolveColor(loadout?.accentColor, tier >= 5 ? (tier % 2 === 1 ? C.holo : C.goggle) : C.trim);
  const coatC = resolveColor(loadout?.coatColor, C.vest);
  const headC = resolveColor(loadout?.headColor, C.shades);
  const accC = resolveColor(loadout?.accColor, accent);
  const head = loadout?.headgear ?? ['earpiece', 'shades', 'headset', 'goggles', 'visor'][Math.min(4, tier - 1)];
  const coat = loadout?.coat ?? ['tie', 'trench', 'vest', 'pack', 'cape'][Math.min(4, tier - 1)];
  const acc = loadout?.accessory ?? ['none', 'collar', 'pads', 'thruster', 'aura'][Math.min(4, tier - 1)];

  // ---- coat / armor layer ----
  if (coat === 'tie') {
    ctx.fillStyle = loadout?.accColor ? accC : C.tie;
    ctx.beginPath(); ctx.moveTo(sx - 2, sy + 6); ctx.lineTo(sx + 4, sy + 6);
    ctx.lineTo(sx + 5 - moveSway * 0.7, sy + 34); ctx.lineTo(sx - 1 - moveSway * 0.7, sy + 36); ctx.closePath(); ctx.fill();
  } else if (coat === 'trench') {
    const flare = action === 'run' || action === 'jump' ? 14 : action === 'walk' ? 9 : 4;
    ctx.fillStyle = loadout?.coatColor ? coatC : C.vest;
    ctx.beginPath(); ctx.moveTo(sx - 12, sy + 28); ctx.lineTo(sx - 24 - flare - moveSway * 0.5, sy + 72);
    ctx.lineTo(sx + 2, sy + 68); ctx.lineTo(sx + 10, sy + 28); ctx.closePath(); ctx.fill();
  } else if (coat === 'hoodie') {
    ctx.fillStyle = accent;
    rr(ctx, sx - 11, sy + 30, 22, 14, 4); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(sx - 4, sy + 6); ctx.lineTo(sx - 5, sy + 22);
    ctx.moveTo(sx + 4, sy + 6); ctx.lineTo(sx + 5, sy + 22); ctx.stroke();
  } else if (coat === 'vest') {
    ctx.fillStyle = loadout?.coatColor ? coatC : C.vest;
    ctx.beginPath(); ctx.moveTo(sx - 15, sy + 2); ctx.lineTo(sx + 15, sy + 2);
    ctx.lineTo(sx + 13, sy + 42); ctx.lineTo(sx - 13, sy + 42); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.5; ctx.stroke();
  } else if (coat === 'stealth') {
    ctx.fillStyle = loadout?.coatColor ? coatC : C.vest;
    rr(ctx, sx - 14, sy + 4, 28, 40, 5); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx - 12, sy + 6); ctx.lineTo(sx + 12, sy + 40); ctx.stroke();
  } else if (coat === 'pack') {
    ctx.fillStyle = loadout?.coatColor ? coatC : C.vest; rr(ctx, sx - 25, sy + 6, 14, 34, 4); ctx.fill();
  } else if (coat === 'cape') {
    const capeSway = (action === 'run' || action === 'jump' ? 18 : 10) + moveSway;
    ctx.fillStyle = loadout?.coatColor ? coatC : C.vest;
    ctx.beginPath(); ctx.moveTo(sx - 10, sy + 4); ctx.lineTo(sx - 34 - capeSway, sy + 78);
    ctx.lineTo(sx - 8 - capeSway * 0.4, sy + 82); ctx.lineTo(sx + 8, sy + 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.stroke();
  }

  // ---- accessory layer ----
  if (acc === 'sunglasses') {
    ctx.fillStyle = loadout?.accColor ? accC : C.shades; rr(ctx, hx + 1, hy - 11, 25, 9, 2); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(hx + 4, hy - 8, 19, 2.5);
  } else if (acc === 'scarf') {
    ctx.fillStyle = accC;
    rr(ctx, sx - 13, sy - 3, 26, 11, 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(sx - 6, sy + 6); ctx.lineTo(sx - 20 - moveSway * 0.8, sy + 32);
    ctx.lineTo(sx - 10 - moveSway * 0.8, sy + 35); ctx.lineTo(sx + 2, sy + 8); ctx.closePath(); ctx.fill();
  } else if (acc === 'briefcase') {
    const bx = p.hB[0], by = p.hB[1];
    ctx.fillStyle = accC; rr(ctx, bx - 12, by + 2, 26, 18, 3); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(bx - 5, by + 2); ctx.lineTo(bx - 5, by - 3); ctx.lineTo(bx + 5, by - 3); ctx.lineTo(bx + 5, by + 2); ctx.stroke();
  } else if (acc === 'collar') {
    ctx.strokeStyle = accC; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx - 10, sy + 4); ctx.lineTo(sx, sy + 16); ctx.lineTo(sx + 10, sy + 4); ctx.stroke();
  } else if (acc === 'pads') {
    ctx.fillStyle = loadout?.accColor ? accC : C.vest; rr(ctx, sx - 19, sy - 3, 13, 11, 3); ctx.fill(); rr(ctx, sx + 6, sy - 3, 13, 11, 3); ctx.fill();
  } else if (acc === 'thruster') {
    ctx.fillStyle = accC;
    ctx.beginPath(); ctx.moveTo(sx - 23, sy + 40); ctx.lineTo(sx - 13, sy + 40);
    ctx.lineTo(sx - 19 - moveSway * 0.4, sy + 58 + (action === 'jump' ? 12 : 0)); ctx.closePath(); ctx.fill();
  } else if (acc === 'aura') {
    ctx.strokeStyle = accC; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(sx, sy + 30, 34, 62, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = accC; rr(ctx, sx - 15, sy - 3, 30, 10, 4); ctx.fill();
    ctx.fillRect(sx - 16, sy + 4, 9, 28);
  }

  // ---- wink detail for 'wink' face ----
  if (loadout?.face === 'wink') {
    ctx.strokeStyle = accent; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(hx + 16, hy - 3, 4.5, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
  }

  // ---- headgear layer ----
  if (head === 'earpiece') {
    ctx.fillStyle = loadout?.headColor ? headC : accent; ctx.beginPath(); ctx.arc(hx - 11, hy + 2, 3.5, 0, TAU); ctx.fill();
  } else if (head === 'shades') {
    ctx.fillStyle = loadout?.headColor ? headC : C.shades; rr(ctx, hx + 1, hy - 11, 25, 9, 2); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(hx + 4, hy - 8, 19, 2.5);
  } else if (head === 'headset') {
    ctx.strokeStyle = loadout?.headColor ? headC : accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(hx - 11, hy, 6, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 12, hy - 4); ctx.lineTo(hx - 16, hy - 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 10, hy + 4); ctx.lineTo(hx + 8, hy + 10); ctx.stroke();
  } else if (head === 'goggles') {
    ctx.fillStyle = loadout?.headColor ? headC : C.shades; rr(ctx, hx + 1, hy - 12, 26, 10, 3); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(hx + 8, hy - 7, 4.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + 20, hy - 7, 4.5, 0, TAU); ctx.fill();
  } else if (head === 'visor') {
    ctx.fillStyle = loadout?.headColor ? headC : accent; rr(ctx, hx + 2, hy - 11, 23, 7, 2); ctx.fill();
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
