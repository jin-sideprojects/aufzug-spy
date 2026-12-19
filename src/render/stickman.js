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
import { resolveColor, OUTFIT_DETAIL as D } from '../game/customize.js';

export const ACTIONS = ['idle', 'walk', 'run', 'jump', 'duck', 'shoot', 'ride'];
export const GHOST_ALPHA = 0.45;
export const COSMETIC_TIERS = 5;
// extra poses on top of the core seven: shootLow = crouched, gun out (low shot / ducking fire)
export const EXTRA_ACTIONS = ['shootLow', 'fall', 'salute', 'victory', 'inspect'];
const GUN_ACTIONS = ['shoot', 'shootLow'];

// the hero: trench coat + fedora; colours per theme (and optional loadout overrides)
export const heroOutfit = (T = getTheme(), loadout) => {
  const coatC = resolveColor(loadout?.outfitColor ?? loadout?.coatColor, T.figure.outfit.color);
  const headC = resolveColor(loadout?.headColor, T.figure.outfit.headColor);
  const outfitId = loadout?.outfit ?? loadout?.coat;
  const topMap = { casual: 'hoodie', hoodie: 'hoodie', suit: 'suit', tie: 'suit', tracksuit: 'tracksuit', hiphop: 'hoodie', tactical: 'suit', stealth: 'suit', cape: 'trench' };
  const headMap = { none: 'none', cap: 'cap', beanie: 'beanie', fedora: 'fedora', balaclava: 'none' };
  const legsColor = outfitId === 'casual' ? D.denimLeg : outfitId === 'tracksuit' || outfitId === 'suit' || outfitId === 'hiphop' || outfitId === 'tactical' || outfitId === 'stealth' ? coatC : T.figure.outfit.legs;
  return {
    ...T.figure.outfit,
    top: topMap[outfitId] ?? 'trench',
    head: headMap[loadout?.headgear] ?? (loadout?.headgear ? 'none' : 'fedora'),
    color: coatC,
    legs: legsColor,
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
  const headMap = { none: 'none', cap: 'cap', beanie: 'beanie', fedora: 'fedora', balaclava: 'none' };
  const silOutfit = enemy ? undefined : (opts.loadout
    ? { head: headMap[opts.loadout.headgear] ?? 'none', headColor: T.darkFloor.silhouette }
    : { head: 'fedora', headColor: T.darkFloor.silhouette });
  const fig = {
    x: opts.x, y: opts.y, s, facing: f, pose: p,
    outfit: tinted ? undefined : sil ? silOutfit : (opts.outfit ?? (enemy ? enemyOutfit(T) : heroOutfit(T, opts.loadout))),
    expr: opts.expr ?? (GUN_ACTIONS.includes(action) || enemy ? 'determined' : 'neutral'),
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
  if (!enemy && !tinted && (!sil || opts.loadout)) {
    drawCosmeticLayer(ctx, p, opts.x, opts.y, s, f, opts.cosmeticTier ?? 1, T.cosmetic, action, pose.phase ?? 0, opts.loadout, sil ? T.darkFloor.silhouette : null, sil ? T.darkFloor.rimHero : null);
  }
  if (GUN_ACTIONS.includes(action)) {
    ctx.save(); if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
    drawPistol(ctx, p, opts.x, opts.y, s, f, ink);
    ctx.restore();
  }
  if (sil && enemy) drawGlint(ctx, p, opts.x, opts.y, s, f, T.darkFloor.glint, opts.alpha);
}

// tiered hero cosmetics & custom outfit sets drawn purely as an adapter layer over the unmodified rig
function drawCosmeticLayer(ctx, p, x, y, s, f, tier, C, action = 'idle', phase = 0, loadout, silColor = null, silRim = null) {
  if (!C || tier < 1) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(f * s, s);
  const hx = p.head[0], hy = p.head[1], sx = p.sh[0], sy = p.sh[1];
  const hipX = p.hip[0], hipY = p.hip[1];
  const moveSway = (action === 'walk' || action === 'run' ? 6 : action === 'jump' ? 9 : 1.5) * Math.sin(phase * TAU);
  const outfit = loadout?.outfit ?? loadout?.coat ?? ['suit', 'tactical', 'tactical', 'stealth', 'cape'][Math.min(4, tier - 1)];
  const head = loadout?.headgear ?? ['fedora', 'shades', 'headset', 'goggles', 'visor'][Math.min(4, tier - 1)];
  const faceShape = loadout?.faceShape ?? 'round';
  const rawBase = resolveColor(loadout?.outfitColor ?? loadout?.coatColor, C.vest);
  const baseC = silColor ?? rawBase;
  const darkC = silColor ?? shade(rawBase, -0.28);
  const hiC = silColor ?? shade(rawBase, 0.28);
  const trimC = silColor ?? shade(rawBase, 0.48);
  const rawHead = resolveColor(loadout?.headColor, C.shades);
  const headC = silColor ?? rawHead;
  const headDark = silColor ?? shade(rawHead, -0.26);
  const headHi = silColor ?? shade(rawHead, 0.28);
  const skinC = silColor ?? resolveColor(loadout?.faceColor, D.skinDefault);
  const accent = silColor ?? (tier >= 5 ? (tier % 2 === 1 ? C.holo : C.goggle) : C.trim);
  if (silColor && silRim) { ctx.strokeStyle = silRim; ctx.shadowColor = silRim; ctx.shadowBlur = 4; }
  const shirtC = silColor ?? D.shirt;
  const denimC = silColor ?? D.denim;
  const denimDarkC = silColor ?? D.denimDark;
  const denimStitchC = silColor ?? D.denimStitch;
  const denimKneeC = silColor ?? D.denimKnee;
  const denimCuffC = silColor ?? D.denimCuff;
  const chainC = silColor ?? D.chain;
  const eyeInkC = silColor ?? D.eyeInk;
  const maskFillC = silColor ?? D.maskFill;
  const maskEdgeC = silColor ?? D.maskEdge;
  const tieC = silColor ?? C.tie;

  const drawLegPath = (pts, color, width) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  };

  // ---- OUTFIT SET layer (upper + lower body with texture/stripes/highlights) ----
  if (outfit === 'suit' || outfit === 'tie') {
    // tailored jacket torso
    ctx.fillStyle = baseC; rr(ctx, sx - 16, sy + 2, 32, 66, 6); ctx.fill();
    // fabric highlight & shadow panels
    ctx.fillStyle = darkC; ctx.fillRect(sx - 15, sy + 10, 8, 54);
    ctx.fillStyle = hiC; ctx.fillRect(sx + 8, sy + 10, 6, 54);
    // crisp shirt V + tie
    ctx.fillStyle = shirtC;
    ctx.beginPath(); ctx.moveTo(sx - 6, sy + 2); ctx.lineTo(sx + 10, sy + 2); ctx.lineTo(sx + 2, sy + 28); ctx.closePath(); ctx.fill();
    ctx.fillStyle = tieC;
    ctx.beginPath(); ctx.moveTo(sx, sy + 6); ctx.lineTo(sx + 5, sy + 6); ctx.lineTo(sx + 5 - moveSway * 0.4, sy + 34); ctx.lineTo(sx - moveSway * 0.4, sy + 36); ctx.closePath(); ctx.fill();
    // jacket lapels & buttons
    ctx.strokeStyle = trimC; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx - 7, sy + 3); ctx.lineTo(sx + 1, sy + 28); ctx.moveTo(sx + 11, sy + 3); ctx.lineTo(sx + 3, sy + 28); ctx.stroke();
    ctx.fillStyle = trimC;
    ctx.beginPath(); ctx.arc(sx + 2, sy + 40, 2.2, 0, TAU); ctx.arc(sx + 2, sy + 52, 2.2, 0, TAU); ctx.fill();
    // pocket square
    ctx.fillStyle = shirtC; ctx.fillRect(sx + 7, sy + 22, 6, 3);
    // slacks pressed crease lines
    drawLegPath([p.hip, p.kB, p.fB], darkC, 11);
    drawLegPath([p.hip, p.kF, p.fF], baseC, 12);
    drawLegPath([[hipX + 2, hipY + 4], [p.kF[0] + 2, p.kF[1]], [p.fF[0] + 2, p.fF[1] - 4]], hiC, 2);
  } else if (outfit === 'tracksuit') {
    // athletic zip jacket
    ctx.fillStyle = baseC; rr(ctx, sx - 17, sy + 2, 34, 62, 8); ctx.fill();
    ctx.fillStyle = darkC; ctx.fillRect(sx - 16, sy + 12, 8, 48);
    // high athletic collar + zipper
    ctx.fillStyle = hiC; rr(ctx, sx - 11, sy - 4, 22, 9, 4); ctx.fill();
    ctx.strokeStyle = shirtC; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(sx + 3, sy + 4); ctx.lineTo(sx + 3, sy + 62); ctx.stroke();
    // side racing stripes on jacket
    ctx.fillStyle = trimC;
    ctx.fillRect(sx - 15, sy + 6, 3.5, 52); ctx.fillRect(sx - 10, sy + 6, 2.5, 52);
    // track pants with bold dual side stripes
    drawLegPath([p.hip, p.kB, p.fB], darkC, 13);
    drawLegPath([p.hip, p.kF, p.fF], baseC, 14);
    drawLegPath([[hipX - 4, hipY + 2], [p.kF[0] - 4, p.kF[1]], [p.fF[0] - 4, p.fF[1] - 3]], shirtC, 2.4);
    drawLegPath([[hipX + 1, hipY + 2], [p.kF[0] + 1, p.kF[1]], [p.fF[0] + 1, p.fF[1] - 3]], trimC, 2.4);
    // ribbed waistband & cuffs
    ctx.fillStyle = darkC; rr(ctx, sx - 17, sy + 58, 34, 8, 3); ctx.fill();
  } else if (outfit === 'casual' || outfit === 'hoodie') {
    // layered hoodie/jacket
    ctx.fillStyle = baseC; rr(ctx, sx - 18, sy + 2, 36, 62, 10); ctx.fill();
    ctx.fillStyle = darkC; rr(ctx, sx - 15, sy + 36, 30, 18, 5); ctx.fill(); // kangaroo pocket
    ctx.strokeStyle = hiC; ctx.lineWidth = 2; ctx.strokeRect(sx - 14, sy + 37, 28, 16);
    // drawstrings
    ctx.strokeStyle = shirtC; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx - 3, sy + 6); ctx.lineTo(sx - 5, sy + 24);
    ctx.moveTo(sx + 5, sy + 6); ctx.lineTo(sx + 7, sy + 24); ctx.stroke();
    // denim textured pants
    drawLegPath([p.hip, p.kB, p.fB], denimDarkC, 14);
    drawLegPath([p.hip, p.kF, p.fF], denimC, 15);
    // subtle diagonal weave & knee highlight
    ctx.strokeStyle = denimStitchC; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const t = 0.18 + i * 0.18;
      const lx = hipX + (p.kF[0] - hipX) * t, ly = hipY + (p.kF[1] - hipY) * t;
      ctx.beginPath(); ctx.moveTo(lx - 5, ly - 2); ctx.lineTo(lx + 5, ly + 2); ctx.stroke();
    }
    ctx.fillStyle = denimKneeC;
    ctx.beginPath(); ctx.ellipse(p.kF[0] + 1, p.kF[1] - 2, 4, 7, 0.1, 0, TAU); ctx.fill();
    // cuffed ankle hem
    ctx.fillStyle = denimCuffC; ctx.fillRect(p.fF[0] - 8, p.fF[1] - 9, 16, 4);
  } else if (outfit === 'hiphop') {
    // oversized boxy tee/hoodie
    ctx.fillStyle = baseC; rr(ctx, sx - 23, sy + 1, 46, 68, 9); ctx.fill();
    ctx.fillStyle = darkC; ctx.fillRect(sx - 22, sy + 12, 10, 50);
    // chest trim stripe + chain highlight
    ctx.fillStyle = trimC; ctx.fillRect(sx - 22, sy + 22, 44, 7);
    ctx.fillStyle = hiC; ctx.fillRect(sx - 22, sy + 58, 44, 6);
    ctx.strokeStyle = chainC; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx + 2, sy + 8, 10, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
    // wide baggy cargo pants
    drawLegPath([p.hip, p.kB, p.fB], darkC, 19);
    drawLegPath([p.hip, p.kF, p.fF], baseC, 21);
    // bulky cargo knee pocket + seam + ankle trim
    const cx = (p.hip[0] + p.kF[0]) / 2, cy = (p.hip[1] + p.kF[1]) / 2;
    ctx.fillStyle = darkC; rr(ctx, cx - 10, cy - 2, 19, 17, 3); ctx.fill();
    ctx.strokeStyle = trimC; ctx.lineWidth = 2; ctx.strokeRect(cx - 10, cy - 2, 19, 17);
    ctx.fillStyle = hiC; ctx.fillRect(cx - 10, cy - 2, 19, 5); // pocket flap
    ctx.fillStyle = trimC; ctx.fillRect(p.fF[0] - 11, p.fF[1] - 10, 22, 4);
  } else if (outfit === 'tactical') {
    ctx.fillStyle = baseC; rr(ctx, sx - 18, sy + 2, 36, 60, 6); ctx.fill();
    ctx.fillStyle = darkC;
    for (let y = 14; y <= 40; y += 12) ctx.fillRect(sx - 14, sy + y, 28, 5); // MOLLE webbing
    ctx.strokeStyle = trimC; ctx.lineWidth = 2; ctx.strokeRect(sx - 16, sy + 4, 32, 44);
    ctx.fillStyle = baseC; rr(ctx, sx - 21, sy - 3, 12, 10, 3); ctx.fill(); rr(ctx, sx + 9, sy - 3, 12, 10, 3); ctx.fill();
    drawLegPath([p.hip, p.kB, p.fB], darkC, 14);
    drawLegPath([p.hip, p.kF, p.fF], baseC, 15);
    ctx.fillStyle = darkC; ctx.fillRect(hipX - 16, hipY - 4, 32, 7);
  } else if (outfit === 'stealth') {
    ctx.fillStyle = baseC; rr(ctx, sx - 15, sy + 2, 30, 64, 5); ctx.fill();
    ctx.strokeStyle = hiC; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx - 13, sy + 6); ctx.lineTo(sx + 13, sy + 48); ctx.stroke();
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(sx + 2, sy + 22, 4, 0, TAU); ctx.fill();
    drawLegPath([p.hip, p.kB, p.fB], darkC, 12);
    drawLegPath([p.hip, p.kF, p.fF], baseC, 13);
    ctx.fillStyle = hiC; rr(ctx, p.kF[0] - 5, p.kF[1] - 4, 10, 20, 3); ctx.fill();
  } else if (outfit === 'cape') {
    const capeSway = (action === 'run' || action === 'jump' ? 18 : 10) + moveSway;
    ctx.fillStyle = darkC;
    ctx.beginPath(); ctx.moveTo(sx - 10, sy + 4); ctx.lineTo(sx - 36 - capeSway, sy + 80);
    ctx.lineTo(sx - 8 - capeSway * 0.4, sy + 84); ctx.lineTo(sx + 8, sy + 12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = baseC; rr(ctx, sx - 15, sy + 4, 30, 56, 6); ctx.fill();
    drawLegPath([p.hip, p.kB, p.fB], darkC, 12);
    drawLegPath([p.hip, p.kF, p.fF], baseC, 13);
  }

  // ---- FACE SHAPE layer (contour + subtle jaw/mask silhouette) ----
  if (faceShape === 'square') {
    ctx.fillStyle = skinC; rr(ctx, hx - 24, hy - 24, 48, 48, 9); ctx.fill();
    if (!silColor) {
      ctx.fillStyle = shade(skinC, -0.14); ctx.fillRect(hx - 22, hy + 12, 44, 9);
      ctx.fillStyle = eyeInkC; ctx.beginPath(); ctx.arc(hx + 3, hy - 5, 3, 0, TAU); ctx.arc(hx + 16, hy - 5, 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = eyeInkC; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(hx + 2, hy + 9); ctx.lineTo(hx + 16, hy + 9); ctx.stroke();
    }
  } else if (faceShape === 'slim') {
    ctx.fillStyle = skinC;
    ctx.beginPath(); ctx.ellipse(hx, hy + 1, 20, 27, 0, 0, TAU); ctx.fill();
    if (!silColor) {
      ctx.strokeStyle = shade(skinC, -0.2); ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = eyeInkC; ctx.beginPath(); ctx.arc(hx + 3, hy - 5, 2.8, 0, TAU); ctx.arc(hx + 13, hy - 5, 2.8, 0, TAU); ctx.fill();
      ctx.strokeStyle = eyeInkC; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(hx + 3, hy + 9); ctx.lineTo(hx + 13, hy + 8); ctx.stroke();
    }
  } else if (faceShape === 'mask') {
    ctx.fillStyle = skinC; ctx.beginPath(); ctx.arc(hx, hy, 25, 0, TAU); ctx.fill();
    if (!silColor) {
      ctx.fillStyle = maskFillC;
      ctx.beginPath(); ctx.moveTo(hx - 25, hy - 1); ctx.lineTo(hx + 26, hy + 2);
      ctx.arc(hx, hy, 25, 0.08, Math.PI - 0.04); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = maskEdgeC; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx - 23, hy - 1); ctx.lineTo(hx + 24, hy + 2); ctx.stroke();
      ctx.fillStyle = eyeInkC; ctx.beginPath(); ctx.arc(hx + 4, hy - 7, 3, 0, TAU); ctx.arc(hx + 16, hy - 7, 3, 0, TAU); ctx.fill();
    }
  }

  // ---- HEADGEAR layer (distinct silhouettes) ----
  if (head === 'fedora') {
    ctx.fillStyle = headC;
    ctx.beginPath(); ctx.ellipse(hx, hy - 17, 38, 7, 0, 0, TAU); ctx.fill();
    rr(ctx, hx - 21, hy - 42, 42, 26, 8); ctx.fill();
    if (!silColor) { ctx.fillStyle = headDark; ctx.fillRect(hx - 21, hy - 23, 42, 6); ctx.fillStyle = headHi; ctx.fillRect(hx - 14, hy - 38, 12, 4); }
  } else if (head === 'beanie') {
    ctx.fillStyle = headC;
    ctx.beginPath(); ctx.arc(hx, hy - 10, 26, Math.PI, TAU); ctx.fill();
    rr(ctx, hx - 27, hy - 17, 54, 12, 5); ctx.fill();
    if (!silColor) {
      ctx.strokeStyle = headDark; ctx.lineWidth = 2;
      for (let dx = -18; dx <= 18; dx += 9) { ctx.beginPath(); ctx.moveTo(hx + dx, hy - 16); ctx.lineTo(hx + dx, hy - 6); ctx.stroke(); }
      ctx.fillStyle = headHi; ctx.beginPath(); ctx.arc(hx - 8, hy - 25, 5, 0, TAU); ctx.fill();
    }
  } else if (head === 'balaclava') {
    ctx.fillStyle = headC;
    ctx.beginPath(); ctx.arc(hx, hy, 28, 0, TAU); ctx.fill();
    rr(ctx, hx - 22, hy + 16, 44, 18, 6); ctx.fill();
    if (!silColor) {
      ctx.strokeStyle = headDark; ctx.lineWidth = 2;
      for (let dx = -16; dx <= 16; dx += 8) { ctx.beginPath(); ctx.moveTo(hx + dx, hy + 16); ctx.lineTo(hx + dx, hy + 32); ctx.stroke(); }
      ctx.fillStyle = skinC; rr(ctx, hx - 6, hy - 13, 30, 13, 6); ctx.fill();
      ctx.strokeStyle = headDark; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = eyeInkC; ctx.beginPath(); ctx.arc(hx + 3, hy - 6, 3, 0, TAU); ctx.arc(hx + 15, hy - 6, 3, 0, TAU); ctx.fill();
    }
  } else if (head === 'cap') {
    ctx.fillStyle = headC;
    ctx.beginPath(); ctx.arc(hx, hy - 10, 26, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = headDark;
    ctx.beginPath(); ctx.moveTo(hx + 4, hy - 12); ctx.lineTo(hx + 38, hy - 8); ctx.lineTo(hx + 35, hy - 2); ctx.lineTo(hx + 4, hy - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = headHi; ctx.fillRect(hx - 12, hy - 30, 10, 4);
  } else if (head === 'shades') {
    ctx.fillStyle = headC; rr(ctx, hx + 1, hy - 11, 25, 9, 2); ctx.fill();
    ctx.fillStyle = headHi; ctx.fillRect(hx + 4, hy - 8, 19, 2.5);
  } else if (head === 'headset') {
    ctx.strokeStyle = headC; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(hx - 11, hy, 7, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 12, hy - 4); ctx.lineTo(hx - 16, hy - 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 10, hy + 4); ctx.lineTo(hx + 8, hy + 10); ctx.stroke();
    ctx.fillStyle = headHi; ctx.beginPath(); ctx.arc(hx + 9, hy + 10, 3, 0, TAU); ctx.fill();
  } else if (head === 'goggles') {
    ctx.fillStyle = headC; rr(ctx, hx + 1, hy - 13, 27, 11, 3); ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(hx + 8, hy - 7.5, 4.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + 21, hy - 7.5, 4.5, 0, TAU); ctx.fill();
  } else if (head === 'visor') {
    ctx.fillStyle = headC; rr(ctx, hx + 1, hy - 12, 26, 8, 2); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(hx + 4, hy - 9, 20, 3);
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
