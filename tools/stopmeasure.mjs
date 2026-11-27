// First-try landing rate: a "hand" holds ▲/▼ and releases when the remaining distance reaches the
// braking distance plus a reaction error (uniform ±ERR floors, seeded). Success = the car ends
// aligned on the intended floor without any correction. Usage: node tools/stopmeasure.mjs
import * as NEW from '../src/sim/elevator.js';
import { TUNING } from '../src/sim/constants.js';
import { createRng } from '../src/sim/rng.js';

const TRIALS = 600;
// optional baseline: OLD_ELEVATOR=path/to/previous/elevator.js (e.g. from git show) for the "before" column
const OLD = process.env.OLD_ELEVATOR ? await import(new URL(process.env.OLD_ELEVATOR, import.meta.url)) : NEW;
const shaft = { id: 'A', col: 5, kind: 'manual', minFloor: 0, maxFloor: 9, startFloor: 4 };

function trial(E, tuning, k, rng, mode, ERR) {
  const { createElevator, stepElevator, alignedFloor, useTuning } = E;
  useTuning(tuning);
  const el = Object.assign(createElevator(shaft), { doors: 'closed', rider: 'player' });
  const target = 4 + k, err = (rng.next() * 2 - 1) * ERR;
  if (mode === 'tap') { for (let i = 0; i < 6; i++) stepElevator(el, 1, shaft); }
  else {
    for (let i = 0; i < 600; i++) {
      const stop = (el.vy * el.vy) / (2 * tuning.ELEV_BRAKE);
      if (target - el.y <= stop + err && el.vy > 0) break;
      stepElevator(el, 1, shaft);
    }
  }
  for (let i = 0; i < 300 && !(el.vy === 0 && !el.call && el.doors !== 'closed'); i++) stepElevator(el, 0, shaft);
  return alignedFloor(el) === target;
}
function rate(E, tuning, k, mode, err) { const r = createRng(1000 + k); let ok = 0; for (let i = 0; i < TRIALS; i++) ok += trial(E, tuning, k, r, mode, err) ? 1 : 0; return ok / TRIALS; }

const base = JSON.parse(JSON.stringify(TUNING));
const before = { ...base, ELEV_SPEED: { ...base.ELEV_SPEED }, STOP_ASSIST: 0.32, TAP_TICKS: 0 };   // previous values
const after = { ...base, ELEV_SPEED: { ...base.ELEV_SPEED } };
const pct = (x) => `${(x * 100).toFixed(0)}%`;
for (const err of [0.2, 0.35]) {
  console.log(`
손 오차 ±${err}층
| 이동 | 이전 (보조 0.32 앞쪽만, 탭 없음) | 지금 길게 눌러 맞추기 (보조 ${after.STOP_ASSIST} 가장 가까운 층) | 지금 탭 (한 층) |`);
  console.log('|---|---|---|---|');
  for (const k of [1, 2, 3]) console.log(`| ${k}층 | ${pct(rate(OLD, before, k, 'hold', err))} | ${pct(rate(NEW, after, k, 'hold', err))} | ${k === 1 ? pct(rate(NEW, after, 1, 'tap', err)) : '-'} |`);
}
