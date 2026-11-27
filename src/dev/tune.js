// Dev-only tuning panel (?tune=1): edits TUNING live and shows the car readout.
import { TUNING } from '../sim/constants.js';
import { t } from '../i18n/index.js';
import { THEMES, getTheme } from '../render/theme.js';

const SLIDERS = [
  ['tune.speedManual', () => TUNING.ELEV_SPEED.manual, (v) => { TUNING.ELEV_SPEED.manual = v; }, 0.8, 5, 0.1],
  ['tune.speedCargo', () => TUNING.ELEV_SPEED.cargo, (v) => { TUNING.ELEV_SPEED.cargo = v; }, 0.4, 3, 0.1],
  ['tune.speedAuto', () => TUNING.ELEV_SPEED.auto, (v) => { TUNING.ELEV_SPEED.auto = v; }, 0.5, 4, 0.1],
  ['tune.accel', () => TUNING.ELEV_ACCEL, (v) => { TUNING.ELEV_ACCEL = v; }, 2, 60, 1],
  ['tune.brake', () => TUNING.ELEV_BRAKE, (v) => { TUNING.ELEV_BRAKE = v; }, 2, 90, 1],
  ['tune.callSpeed', () => TUNING.CALL_SPEED, (v) => { TUNING.CALL_SPEED = v; }, 0.2, 2.4, 0.1],
  ['tune.stopAssist', () => TUNING.STOP_ASSIST, (v) => { TUNING.STOP_ASSIST = v; }, 0, 0.8, 0.01],
  ['tune.tapTicks', () => TUNING.TAP_TICKS, (v) => { TUNING.TAP_TICKS = v; }, 0, 24, 1],
  ['tune.tolerance', () => TUNING.STOP_TOLERANCE, (v) => { TUNING.STOP_TOLERANCE = v; }, 0.01, 0.2, 0.01],
];

export function createTunePanel(onRestart, onTheme, onTune) {
  const box = document.createElement('div');
  box.style.cssText = `position:fixed;top:8px;right:8px;z-index:10;background:${getTheme().panel.bg};color:${getTheme().panel.text};font:13px system-ui,sans-serif;padding:10px 12px;border-radius:10px;width:250px;touch-action:auto`;
  const h = document.createElement('div'); h.textContent = t('tune.title'); h.style.cssText = 'font-weight:800;margin-bottom:6px'; box.append(h);
  for (const [key, get, set, min, max, stepV] of SLIDERS) {
    const row = document.createElement('label'); row.style.cssText = 'display:block;margin:6px 0';
    const name = document.createElement('div'); const input = document.createElement('input');
    Object.assign(input, { type: 'range', min, max, step: stepV, value: get() }); input.style.width = '100%';
    const show = () => { name.textContent = `${t(key)}: ${(+get()).toFixed(2)}`; };
    input.addEventListener('input', () => { set(+input.value); onTune?.(); show(); });
    input.addEventListener('sync', () => { input.value = get(); show(); });   // dev: re-freeze into the running world
    show(); row.append(name, input); box.append(row);
  }
  const themeRow = document.createElement('label'); themeRow.style.cssText = 'display:block;margin:6px 0';
  const sel = document.createElement('select');
  for (const name of Object.keys(THEMES)) { const o = document.createElement('option'); o.value = name; o.textContent = t(`theme.${name}`); sel.append(o); }
  sel.value = getTheme().name; sel.addEventListener('change', () => onTheme?.(sel.value));
  themeRow.append(`${t('settings.theme')} `, sel); box.append(themeRow);
  const presets = document.createElement('div'); presets.textContent = `${t('tune.assistPresets')}: `;   // stop-assist candidates to compare quickly
  for (const v of [0.2, 0.35, 0.5]) { const b = document.createElement('button'); b.textContent = String(v); b.addEventListener('click', () => { TUNING.STOP_ASSIST = v; onTune?.(); box.querySelectorAll('input').forEach((i) => i.dispatchEvent(new Event('sync'))); }); presets.append(b); }
  box.append(presets);
  const btn = document.createElement('button'); btn.textContent = t('tune.reset'); btn.style.cssText = 'margin-top:6px;width:100%'; btn.addEventListener('click', onRestart); box.append(btn);
  const out = document.createElement('pre'); out.style.cssText = 'margin:8px 0 0;font:12px ui-monospace,monospace;white-space:pre'; box.append(out);
  document.body.append(box);
  return {
    readout(world) {
      out.textContent = world.elevators.map((el) => `${t('tune.readout')} ${el.shaftId}  y ${el.y.toFixed(3)}  vy ${el.vy.toFixed(2)}  ${el.doors}`).join('\n');
    },
  };
}
