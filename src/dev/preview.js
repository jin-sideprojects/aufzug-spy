// Dev preview: the seven stickman actions looping side by side (logical 1080x1920).
import { drawStickman, ACTIONS } from '../render/stickman.js';
import { t } from '../i18n/index.js';
import { getTheme } from '../render/theme.js';

const W = 1080, H = 1920;
// seconds per loop — render-side only; the game sim will drive phase per tick instead
const CYCLE = { idle: 3, walk: 0.9, run: 0.55, jump: 0.9, duck: 2, shoot: 0.5, ride: 3 };

export function startPreview(canvas) {
  const g = canvas.getContext('2d');
  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    const k = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = `${W * k}px`; canvas.style.height = `${H * k}px`;
    canvas.width = Math.round(W * k * dpr); canvas.height = Math.round(H * k * dpr);
    return canvas.width / W;
  };
  let px = fit();
  window.addEventListener('resize', () => { px = fit(); });
  const t0 = performance.now();
  const frame = (now) => {
    const sec = (now - t0) / 1000;
    const T = getTheme();
    g.setTransform(px, 0, 0, px, 0, 0);
    g.fillStyle = T.preview.bg; g.fillRect(0, 0, W, H);
    g.fillStyle = T.preview.title; g.font = `800 54px ${T.font}`; g.textAlign = 'center';
    g.fillText(t('preview.title'), W / 2, 110);
    ACTIONS.forEach((action, i) => {
      const col = i % 3, row = Math.floor(i / 3);
      const cx = i === 6 ? W / 2 : 190 + col * 350, floor = 640 + row * 560;
      g.fillStyle = T.preview.floor; g.fillRect(cx - 150, floor, 300, 10);
      const phase = (sec / CYCLE[action]) % 1;
      const lift = action === 'jump' ? Math.sin(phase * Math.PI) * 110 : 0;
      drawStickman(g, { action, phase, facing: col === 2 ? -1 : 1 }, { x: cx, y: floor - lift, scale: 1.2 });
      g.fillStyle = T.preview.label; g.font = `800 40px ${T.font}`;
      g.fillText(t(`action.${action}`), cx, floor + 60);
    });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
