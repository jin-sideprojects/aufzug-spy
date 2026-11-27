// Scripted player for recordings and soak runs: plays a stage through the same input
// commands a person would (a policy world -> cmd), so a run is just an input stream.
// Goals: nearest unused red door (by floor), then the exit. Routes between floors with a
// BFS over shafts; calls manual cars, waits for auto cars, drives with braking distance.
// Fights: shoots enemies on its floor, ducks high shots, jumps low ones.
import { BTN } from '../sim/input.js';
import { alignedFloor } from '../sim/elevator.js';
import { shaftStops, servesFloor } from '../sim/building.js';
import { angleDist, WIRE_BTNS, DODGE_HIT, DODGE_SPEED, DODGE_JUMP_TICKS } from '../sim/minigame.js';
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

  // where to stand to jump-shoot a lamp: 80-220 px from it, inside the building, out of shaft columns,
  // away from bombs, preferably with no shaft column in between
  function lampSpot(w, floor, lx) {
    const cols = w.building.shafts.map((s) => centre(s.col));
    const ok = (x) => x >= 60 && x <= 1020 && cols.every((c) => Math.abs(x - c) > 62)
      && !(w.bombs || []).some((b) => b.armed && b.floor === floor && Math.abs(centre(b.col) - x) < 60);
    const clear = (x) => !cols.some((c) => c > Math.min(x, lx) && c < Math.max(x, lx));
    const cands = [-150, 150, -220, 220, -110, 110, -90, 90, -80, 80].map((d) => lx + d).filter(ok);
    return cands.find(clear) ?? cands[0] ?? lx - 150;
  }

  // targets: unused red doors, then mission targets (blue doors to seal, the hidden door or its lamp);
  // the exit once all of them are done
  function goal(w) {
    const p = w.player, list = [];
    for (const d of w.doors) if (d.kind === 'red' && !d.used) list.push({ floor: d.floor, x: centre(d.col), kind: 'door' });
    for (const m of w.missions || []) {
      if (m.state !== 'pending') continue;
      if (m.type === 'seal') {
        const open = (d) => d.kind === 'blue' && !d.sealed;
        const blues = m.doors ? w.doors.filter((d) => open(d) && m.doors.some((t) => t.floor === d.floor && t.col === d.col)) : w.doors.filter(open);
        for (const d of blues) list.push({ floor: d.floor, x: centre(d.col), kind: 'door' });
      } else if (m.type === 'hidden') {
        const h = w.doors.find((d) => d.kind === 'hidden' && !d.used);
        if (!h) continue;
        if (h.revealed) list.push({ floor: h.floor, x: centre(h.col), kind: 'door' });
        else {
          const l = w.lights.find((l) => l.floor === h.floor && l.state === 'hanging');
          if (l) list.push({ floor: l.floor, x: lampSpot(w, l.floor, centre(l.col)), kind: 'light', lightX: centre(l.col) });
        }
      }
    }
    if (!list.length) return { floor: w.building.exit.floor, x: centre(w.building.exit.col), kind: 'exit' };
    list.sort((a, b) => Math.abs(a.floor - p.floor) - Math.abs(b.floor - p.floor) || Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
    return list[0];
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

  // hidden-room mini-games: plays them the way a careful person would (see src/sim/minigame.js)
  function playMinigame(w) {
    const mg = w.minigame;
    if (mg.phase !== 'play') return 0;
    if (mg.kind === 'dial') return angleDist(mg.pos, mg.target) <= mg.halfW * 0.55 ? pressOnce(w, BTN.FIRE) : 0;
    if (mg.kind === 'wire') {
      const p = mg.pulses.filter((x) => !x.decoy && !x.hit && !x.gone && Math.abs(x.y - mg.targetY) <= mg.halfW * 0.6)[0];
      if (!p) return 0;
      // never tap a wire while a decoy sits on its fuse window closer than the real spark
      const decoy = mg.pulses.find((x) => x.decoy && !x.hit && !x.gone && x.ch === p.ch && Math.abs(x.y - mg.targetY) <= Math.abs(p.y - mg.targetY));
      return decoy ? 0 : pressOnce(w, WIRE_BTNS[p.ch]);
    }
    if (mg.kind === 'code') return mg.showing ? 0 : pressOnce(w, mg.seq[mg.index]);
    if (mg.kind === 'pins') { const h = mg.pins[mg.index].h; return h >= mg.band[0] + 0.04 ? pressOnce(w, BTN.FIRE) : 0; }
    if (mg.kind === 'dodge') {
      const ahead = mg.lasers.map((l) => ({ l, d: l.x - mg.x })).filter(({ d }) => d > -DODGE_HIT - 0.01 && d < 0.3).sort((a, b) => a.d - b.d)[0];
      if (!ahead || mg.jumpT > 0) return BTN.RIGHT;
      const { l, d } = ahead;
      if (l.type === 'high') return d < 0.12 ? BTN.RIGHT | BTN.DOWN : BTN.RIGHT;
      if (l.type === 'curtain') {
        const offLeft = l.on ? 0 : l.period - l.t;                         // ticks until it lights again
        if (d > 0.1) return BTN.RIGHT;
        return !l.on && offLeft > 14 ? BTN.RIGHT : 0;                      // wait at the curtain for a long enough gap
      }
      // low beam: jump from the spot where the high part of the hop (ticks 4..26) covers its whole sweep
      // range, so it cannot catch us whichever way it turns
      const lo = DODGE_SPEED * 4, hi = DODGE_SPEED * (DODGE_JUMP_TICKS - 4);
      const from = l.maxX + DODGE_HIT - hi, to = l.minX - DODGE_HIT - lo;
      if (mg.x < from) return BTN.RIGHT;
      return mg.x <= to + 1e-9 ? BTN.RIGHT | pressOnce(w, BTN.JUMP) : 0;   // overshot the spot: hold (it sweeps away again)
    }
    return 0;
  }

  function plan(w) {
    const p = w.player;
    if (w.status !== 'playing' || p.state === 'dead') return 0;
    if (w.minigame) return playMinigame(w);
    if (p.state === 'door') return 0;
    const g = goal(w);
    if (p.state === 'ride') {
      const i = w.building.shafts.findIndex((s) => s.id === p.ridingShaft), el = w.elevators[i], shaft = w.building.shafts[i];
      const atStop = shaftStops(shaft).reduce((x, y) => (Math.abs(y - el.y) < Math.abs(x - el.y) ? y : x));   // express: never route from a pass-through floor
      const hops = route(w.building.shafts, atStop, g.floor) || [];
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
    if (p.state === 'jump') return g.kind === 'light' && p.floor === g.floor ? BTN.FIRE : 0;   // the lamp shot
    if (opts.features) { const x = extras(w); if (x !== null) return x; }
    if (p.floor === g.floor) {
      if (g.kind === 'light') {                    // any spot 70-240 px from the lamp with no shaft between will do,
        const d = Math.abs(p.x - g.lightX);        // so turning round toward it (a 5 px step) never leaves the spot
        const cols = w.building.shafts.map((s) => centre(s.col));
        const fine = d >= 60 && d <= 240 && !cols.some((c) => c > Math.min(p.x, g.lightX) && c < Math.max(p.x, g.lightX)) && cols.every((c) => Math.abs(p.x - c) > 62);
        if (fine) {
          if ((g.lightX > p.x ? 1 : -1) === p.facing) return pressOnce(w, BTN.JUMP);
          return d >= 75 ? toward(p.x, g.lightX) : toward(g.lightX, p.x);   // too close to turn: step away first
        }
      } else if (Math.abs(p.x - g.x) <= 18) return g.kind === 'door' ? pressOnce(w, BTN.UP) : toward(p.x, g.x);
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
