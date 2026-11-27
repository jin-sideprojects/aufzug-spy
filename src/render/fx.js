// Render-side effects fed by world.events after each sim tick: tracers, light sparks, dust,
// document sparkle, score popups, a light screen shake. Never touches the sim; positions are kept
// in world units (floor, x) and projected with the camera when drawn. Colours: theme T.fx.
import { SCORE } from '../sim/constants.js';
import { floorY, UP_SHOT_PX } from './view.js';
import { getTheme } from './theme.js';

const LIFE = { tracer: 0.12, spark: 0.5, dust: 0.6, sparkle: 0.7, popup: 0.9 };
const MAX_SHAKE = 10;

export function createFx() {
  let seed = 12345;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const fx = {
    items: [],
    shake: 0,
    add(kind, o) { fx.items.push({ kind, age: 0, life: LIFE[kind], ...o }); },
    ingest(world) {
      for (const e of world.events) {
        if (e.type === 'shot') {
          const b = [...world.bullets].reverse().find((b) => b.owner === e.owner && b.floor === e.floor);
          if (b) fx.add('tracer', { floor: b.floor, x0: e.x, x1: b.x + Math.sign(b.vx) * 120, h: b.up ? UP_SHOT_PX : b.high ? 141 : 92, owner: e.owner });
        } else if (e.type === 'docCollected') {
          const x = e.col * 90 + 45;
          fx.add('sparkle', { floor: e.floor, x, h: 120 });
          fx.add('popup', { floor: e.floor, x, h: 230, text: `+${SCORE.doc}` });
        } else if (e.type === 'enemyDown') {
          const en = world.enemies.find((x) => x.id === e.id);
          if (en) {
            fx.add('popup', { floor: Math.round(en.floor), x: en.x, h: 220, text: `+${SCORE.enemy}` });
            fx.add('dust', { floor: Math.round(en.floor), x: en.x, h: 10, r: 40 });
          }
        } else if (e.type === 'lightDown') {
          const x = e.col * 90 + 45;
          for (let i = 0; i < 10; i++) fx.add('spark', { floor: e.floor, x, h: 6, vx: (rnd() - 0.5) * 520, vy: -160 - rnd() * 320 });
          fx.add('dust', { floor: e.floor, x, h: 8, r: 60 });
          fx.shake = Math.max(fx.shake, 6);
        } else if (e.type === 'bombBlast') {
          const x = e.col * 90 + 45;
          for (let i = 0; i < 18; i++) fx.add('spark', { floor: e.floor, x, h: 20, vx: (rnd() - 0.5) * 700, vy: -200 - rnd() * 420 });
          fx.add('dust', { floor: e.floor, x, h: 30, r: 90 });
          fx.shake = Math.max(fx.shake, 10);
        } else if (e.type === 'armorBlock') {
          for (let i = 0; i < 8; i++) fx.add('spark', { floor: e.floor, x: e.x, h: 141, vx: (rnd() - 0.5) * 420, vy: -100 - rnd() * 240 });
        } else if (e.type === 'shieldBlock') {
          for (let i = 0; i < 6; i++) fx.add('spark', { floor: e.floor, x: e.x, h: 141, vx: (rnd() - 0.5) * 360, vy: -120 - rnd() * 200 });
        } else if (e.type === 'playerDown') {
          fx.shake = Math.max(fx.shake, 8);
        } else if (e.type === 'lateBoard') {
          const p = world.player;
          fx.add('popup', { floor: Math.round(p.floor), x: p.x, h: 260, text: `+${SCORE.lateBoard}` });
        }
      }
    },
    update(dt) {
      for (const i of fx.items) i.age += dt;
      fx.items = fx.items.filter((i) => i.age < i.life);
      fx.shake = Math.max(0, fx.shake - dt * 30);
      if (fx.shake < 0.05) fx.shake = 0;
    },
    shakeOffset() {
      const s = Math.min(MAX_SHAKE, fx.shake);
      return [Math.sin(fx.shake * 37) * s, Math.cos(fx.shake * 29) * s * 0.6];
    },
    draw(g, cam) {
      const T = getTheme();
      for (const i of fx.items) {
        const k = i.age / i.life, y0 = floorY(cam, i.floor);
        g.save(); g.globalAlpha *= 1 - k;
        switch (i.kind) {
          case 'tracer':
            g.strokeStyle = T.fx.tracer; g.lineWidth = 3; g.beginPath(); g.moveTo(i.x0, y0 - i.h); g.lineTo(i.x1, y0 - i.h); g.stroke(); break;
          case 'spark': {
            const t = i.age, x = i.x + i.vx * t, y = y0 - i.h + i.vy * t + 900 * t * t;
            g.fillStyle = T.fx.spark; g.fillRect(x - 3, y - 3, 6, 6); break;
          }
          case 'dust':
            g.fillStyle = T.fx.dust; g.beginPath(); g.ellipse(i.x, y0 - i.h, i.r * (0.6 + k), i.r * 0.35 * (0.6 + k), 0, 0, Math.PI * 2); g.fill(); break;
          case 'sparkle':
            g.fillStyle = T.fx.sparkle;
            for (let a = 0; a < 4; a++) { const ang = a * Math.PI / 2 + k * 2, r = 30 + k * 40; g.beginPath(); g.arc(i.x + Math.cos(ang) * r, y0 - i.h + Math.sin(ang) * r, 6 * (1 - k) + 2, 0, Math.PI * 2); g.fill(); }
            break;
          case 'popup':
            g.fillStyle = T.fx.popup; g.font = `900 44px ${T.font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText(i.text, i.x, y0 - i.h - k * 60); break;
          default: break;
        }
        g.restore();
      }
    },
  };
  return fx;
}
