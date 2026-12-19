// Deterministic procedural remix generator for infinite stages (level 21+).
// Remixes curated 11-20 templates using (level, seed) via mulberry32, mirroring columns,
// rotating themes, and remixing capped missions while preserving full reachability.
import { createRng } from './rng.js';
import { createBuilding } from './building.js';
import stage11 from '../../stages/stage11.json';
import stage12 from '../../stages/stage12.json';
import stage13 from '../../stages/stage13.json';
import stage14 from '../../stages/stage14.json';
import stage15 from '../../stages/stage15.json';
import stage16 from '../../stages/stage16.json';
import stage17 from '../../stages/stage17.json';
import stage18 from '../../stages/stage18.json';
import stage19 from '../../stages/stage19.json';
import stage20 from '../../stages/stage20.json';

const TEMPLATES = [stage11, stage12, stage13, stage14, stage15, stage16, stage17, stage18, stage19, stage20];
const THEMES = ['office', 'hotel', 'broadcast', 'bank', 'lab', 'hq'];
export const INFINITE_CAPS = { floors: 24, bombs: 6, cameras: 3, hazards: 12, minTimeSeconds: 135, difficulty: 'legend' };

const mirrorCol = (c) => 11 - c;

function mirrorDef(def) {
  return {
    ...def,
    shafts: def.shafts.map((s) => ({ ...s, col: mirrorCol(s.col) })),
    doors: def.doors.map((d) => ({ ...d, col: mirrorCol(d.col) })),
    lights: def.lights.map((l) => ({ ...l, col: mirrorCol(l.col) })),
    items: (def.items || []).map((it) => ({ ...it, col: mirrorCol(it.col) })),
    bombs: (def.bombs || []).map((b) => ({ ...b, col: mirrorCol(b.col) })),
    hazards: (def.hazards || []).map((h) => (h.kind === 'drone' ? { ...h, from: mirrorCol(h.to), to: mirrorCol(h.from) } : { ...h, col: mirrorCol(h.col) })),
    cameras: (def.cameras || []).map((c) => ({ ...c, from: mirrorCol(c.from), to: mirrorCol(c.to) })),
    missions: (def.missions || []).map((m) => (m.doors ? { ...m, doors: m.doors.map((d) => ({ ...d, col: mirrorCol(d.col) })) } : { ...m })),
    spawn: { ...def.spawn, col: mirrorCol(def.spawn.col) },
    exit: { ...def.exit, col: mirrorCol(def.exit.col) },
  };
}

export function generateInfiniteStage(level, seed = 1) {
  const lv = Math.max(21, Math.floor(level));
  const rng = createRng(((lv * 2654435761) ^ ((seed || 1) * 1597334677)) >>> 0);
  const base = JSON.parse(JSON.stringify(TEMPLATES[rng.int(0, TEMPLATES.length - 1)]));
  const mirrored = rng.int(0, 1) === 1 ? mirrorDef(base) : base;
  const blueDoors = mirrored.doors.filter((d) => d.kind === 'blue');
  const hasHidden = mirrored.doors.some((d) => d.kind === 'hidden');
  const timeCap = Math.max(INFINITE_CAPS.minTimeSeconds, 165 - Math.min(30, (lv - 21) * 3));

  const missionPool = [
    [{ type: 'seal', count: Math.min(3, blueDoors.length) }, { type: 'time', seconds: timeCap }],
    [{ type: 'noHit', allow: 1 }, { type: 'seal', count: Math.min(3, blueDoors.length) }],
    [{ type: 'seal', doors: [{ floor: blueDoors[1].floor, col: blueDoors[1].col }] }, { type: 'time', seconds: timeCap }],
    ...(hasHidden ? [[{ type: 'hidden' }, { type: 'seal', count: Math.min(3, blueDoors.length) }, { type: 'noHit', allow: 1 }]] : []),
  ];

  const def = {
    ...mirrored,
    id: `stage${lv}`,
    floors: Math.min(INFINITE_CAPS.floors, mirrored.floors),
    difficulty: INFINITE_CAPS.difficulty,
    theme: THEMES[rng.int(0, THEMES.length - 1)],
    bombs: (mirrored.bombs || []).slice(0, INFINITE_CAPS.bombs),
    cameras: (mirrored.cameras || []).slice(0, INFINITE_CAPS.cameras),
    hazards: (mirrored.hazards || []).slice(0, INFINITE_CAPS.hazards),
    missions: missionPool[rng.int(0, missionPool.length - 1)],
  };
  createBuilding(def);
  return def;
}
