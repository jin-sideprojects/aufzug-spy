// Scripted player for recordings and soak runs: plays a stage through the same input
// commands a person would (a policy world -> cmd), so a run is just an input stream.
// Goals: nearest unused red door (by floor), then the exit. Routes between floors with a
// BFS over shafts; calls manual cars, waits for auto cars, drives with braking distance.
// Fights: shoots enemies on its floor, ducks high shots, jumps low ones.
import { BTN } from '../sim/input.js';
import { alignedFloor } from '../sim/elevator.js';
import { shaftStops, servesFloor } from '../sim/building.js';
import { shieldUp } from '../sim/enemy.js';
import { COL_PX, DOORWAY_MARGIN_PX, ELEV_BRAKE } from '../sim/constants.js';

const centre = (col) => col * COL_PX + COL_PX / 2;
const HALF_ZONE = COL_PX / 2 + DOORWAY_MARGIN_PX;
const toward = (from, to) => (to < from ? BTN.LEFT : BTN.RIGHT);

// shortest list of hops [{shaft index, floor}] from floor a to floor b
export function route(shafts, a, b) {
  const prev = new Map([[a, null]]), queue = [a];
  while (queue.length) {
    const f = queue.shift();
    if (f === b) break;
    shafts.forEach((s, i) => {
      if (!servesFloor(s, f)) return;                 // express shafts: only their stops
      // try floors closest to the target first so ties prefer progress
      const floors = [];
      floors.push(...shaftStops(s));
      floors.sort((x, y) => Math.abs(x - b) - Math.abs(y - b));
      for (const g of floors) if (!prev.has(g)) { prev.set(g, { from: f, shaft: i }); queue.push(g); }
    });
  }
  if (!prev.has(b)) return null;
  const hops = [];
  for (let f = b; prev.get(f); f = prev.get(f).from) hops.unshift({ shaft: prev.get(f).shaft, floor: f });
  return hops;
}

// index of a car standing on `floor` between x1 and x2 (a wall for walking and for shots), or -1
export function carWallBetween(w, floor, x1, x2) {
  const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
  return w.building.shafts.findIndex((s, i) => { const c = centre(s.col), el = w.elevators[i]; return c > lo && c < hi && Math.abs(el.y - floor) < 1; });
}

// opts.features: also use round-3 extras on the way — duck to pick up a floor item, seal a blue door
// close by (off by default so soak numbers stay comparable; tools/botrate.mjs FEATURES=1)
export function createBot(opts = {}) {
  let mode = 'go';
  const pressOnce = (w, bit) => ((w.prevCmd & bit) ? 0 : bit);

  function goal(w) {
    const p = w.player;
    const reds = w.doors.filter((d) => d.kind === 'red' && !d.used);
    if (!reds.length) return { floor: w.building.exit.floor, x: centre(w.building.exit.col), kind: 'exit' };
    reds.sort((a, b) => Math.abs(a.floor - p.floor) - Math.abs(b.floor - p.floor) || Math.abs(centre(a.col) - p.x) - Math.abs(centre(b.col) - p.x));
    return { floor: reds[0].floor, x: centre(reds[0].col), kind: 'door' };
  }

  function fight(w) {
    const p = w.player;
    if (!['idle', 'walk', 'duck', 'jump'].includes(p.state)) return null;
    const incoming = w.bullets.find((b) => b.owner === 'enemy' && b.floor === p.floor && Math.sign(p.x - b.x) === Math.sign(b.vx) && Math.abs(p.x - b.x) < 260);
    if (incoming) return incoming.high ? BTN.DOWN : pressOnce(w, BTN.JUMP);
    // a shot that just passed is still close: do not walk (or board a car) after it
    if (w.bullets.some((b) => b.owner === 'enemy' && b.floor === p.floor && Math.abs(p.x - b.x) < 200)) return p.state === 'duck' ? BTN.DOWN : 0;
    const foes = w.enemies.filter((e) => e.state !== 'dead' && e.floor === p.floor && Math.abs(e.x - p.x) < 650 && carWallBetween(w, p.floor, p.x, e.x) < 0);
    if (!foes.length) return null;
    foes.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    const e = foes[0], dir = toward(p.x, e.x), facingOk = (e.x > p.x ? 1 : -1) === p.facing;
    if (e.state === 'aim' && e.aimHigh) return BTN.DOWN | BTN.FIRE;
    if (e.state === 'aim' && !e.aimHigh && e.stateT >= 12) return pressOnce(w, BTN.JUMP) | BTN.FIRE;
    if (e.state === 'emerge') return facingOk ? 0 : dir;
    if (shieldUp(e) && e.facing !== (e.x > p.x ? 1 : -1)) return facingOk ? 0 : dir;   // shield toward us: wait for it to aim
    return facingOk ? BTN.FIRE : dir;
  }

  // a floor item within 400 px (duck on it) or an open blue door within 250 px (▲), when no foe is here
  // and no car stands in between
  function extras(w) {
    const p = w.player;
    if (w.enemies.some((e) => e.state !== 'dead' && e.floor === p.floor)) return null;
    const it = !p.armorItem && (w.items || []).find((i) => !i.taken && i.floor === p.floor && Math.abs(centre(i.col) - p.x) < 400 && carWallBetween(w, p.floor, p.x, centre(i.col)) < 0);
    if (it) return Math.abs(centre(it.col) - p.x) <= 20 ? BTN.DOWN : toward(p.x, centre(it.col));
    const d = w.doors.find((d) => d.kind === 'blue' && !d.sealed && d.floor === p.floor && Math.abs(centre(d.col) - p.x) < 250 && carWallBetween(w, p.floor, p.x, centre(d.col)) < 0);
    if (d) return Math.abs(centre(d.col) - p.x) <= 18 ? pressOnce(w, BTN.UP) : toward(p.x, centre(d.col));
    return null;
  }

  function drive(w, el, dest) {
    const dist = dest - el.y, stop = (el.vy * el.vy) / (2 * ELEV_BRAKE);
    if (Math.abs(dist) <= stop + 0.012 || Math.abs(dist) < 0.02) return 0;
    return dist > 0 ? BTN.UP : BTN.DOWN;
  }

  function plan(w) {
    const p = w.player;
    if (w.status !== 'playing' || p.state === 'dead' || p.state === 'door') return 0;
    const g = goal(w);
    if (p.state === 'ride') {
      const i = w.building.shafts.findIndex((s) => s.id === p.ridingShaft), el = w.elevators[i], shaft = w.building.shafts[i];
      const hops = route(w.building.shafts, Math.round(el.y), g.floor) || [];
      // where this car should take us: the furthest floor of the route reachable in this shaft
      let dest = g.floor;
      if (!servesFloor(shaft, g.floor)) {          // goal not on this car's stops: ride to where the route changes cars
        dest = hops.find((h) => h.shaft === i)?.floor ?? shaftStops(shaft).reduce((a, b) => (Math.abs(b - g.floor) < Math.abs(a - g.floor) ? b : a));
      }
      const here = alignedFloor(el);
      // auto car with open doors: duck under a high shot coming in (▼ only ducks in an auto car)
      if (el.kind === 'auto' && here !== null && el.doors !== 'closed'
        && w.bullets.some((b) => b.owner === 'enemy' && b.high && b.floor === here && Math.sign(p.x - b.x) === Math.sign(b.vx) && Math.abs(p.x - b.x) < 300)) return BTN.DOWN;
      // doors open on a floor with an enemy: shoot from the car if facing it, else step out toward it
      if (here !== null && el.doors === 'open') {
        const foe = w.enemies.find((e) => e.state !== 'dead' && e.state !== 'ride' && e.floor === here && Math.abs(e.x - p.x) < 650);
        if (foe) {
          const facingOk = (foe.x > p.x ? 1 : -1) === p.facing;
          if (el.kind === 'auto' && foe.state === 'aim' && foe.aimHigh) return BTN.DOWN | (facingOk ? BTN.FIRE : 0);
          if (facingOk) return BTN.FIRE;
          return (w.prevCmd & (BTN.LEFT | BTN.RIGHT)) ? 0 : toward(p.x, foe.x);
        }
      }
      if (here === dest && el.doors === 'open') {
        const next = hops.length && hops[0].shaft !== i ? centre(w.building.shafts[hops[0].shaft].col) : g.x;
        return (w.prevCmd & (BTN.LEFT | BTN.RIGHT)) ? 0 : toward(p.x, next);
      }
      if (el.kind === 'auto') return 0;
      if (el.doors !== 'closed' && el.doors !== 'open') return 0;
      return drive(w, el, dest);
    }
    const f = fight(w);
    if (f !== null) return f;
    if (p.state === 'jump') return 0;
    if (opts.features) { const x = extras(w); if (x !== null) return x; }
    if (p.floor === g.floor) {
      if (Math.abs(p.x - g.x) <= 18) return g.kind === 'door' ? pressOnce(w, BTN.UP) : toward(p.x, g.x);
      // a parked closed car is in the way: at its doorway, ▲ opens it; walking in boards, and the ride
      // branch steps out on the far side toward the goal
      const wi = carWallBetween(w, p.floor, p.x, g.x);
      if (wi >= 0) {
        const el = w.elevators[wi], c = centre(w.building.shafts[wi].col);
        if (Math.abs(Math.abs(p.x - c) - HALF_ZONE) <= 4 && el.doors === 'closed' && alignedFloor(el) === p.floor && el.kind !== 'auto' && el.rider === null) return pressOnce(w, BTN.UP);
      }
      return toward(p.x, g.x);
    }
    const hops = route(w.building.shafts, p.floor, g.floor);
    if (!hops) return 0;
    const i = hops[0].shaft, shaft = w.building.shafts[i], el = w.elevators[i], c = centre(shaft.col);
    const side = p.x < c ? -1 : 1, door = c + side * (HALF_ZONE + 8);
    const boardable = alignedFloor(el) === p.floor && el.doors !== 'closed' && el.rider === null;
    if (boardable) return toward(p.x, c);
    if (Math.abs(p.x - door) > 4) {
      const inside = Math.abs(p.x - c) < HALF_ZONE + 2;            // never wait inside a shaft
      return inside ? toward(c, p.x) || BTN.LEFT : toward(p.x, door);
    }
    if (el.kind !== 'auto' && el.call === null && alignedFloor(el) !== p.floor) return pressOnce(w, BTN.UP);
    if (el.kind !== 'auto' && alignedFloor(el) === p.floor && el.doors === 'closed') return pressOnce(w, BTN.UP);
    mode = 'wait';
    return 0;
  }
  // walking toward an armed bomb on this floor: jump 50-100 px before it (the jump is high enough over
  // it from 44 to 136 px out); never walk onto one without jumping
  let bombDir = 0;                                 // keep walking through a jump started for a bomb
  function cmd(w) {
    const p = w.player;
    if (p.state === 'jump' && bombDir) return bombDir > 0 ? BTN.RIGHT : BTN.LEFT;
    bombDir = 0;
    const c = plan(w);
    if (!['idle', 'walk'].includes(p.state) || !(c & (BTN.LEFT | BTN.RIGHT))) return c;
    const dir = c & BTN.RIGHT ? 1 : -1;
    const ahead = (w.bombs || []).some((b) => b.armed && b.floor === p.floor && (() => { const d = (centre(b.col) - p.x) * dir; return d >= 50 && d <= 100; })());
    if (!ahead || (w.prevCmd & BTN.JUMP)) return c;
    bombDir = dir;
    return c | BTN.JUMP;
  }
  return { cmd, get mode() { return mode; } };
}
