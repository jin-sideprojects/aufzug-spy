// Client-only campaign progression persistence (localStorage).
// Never enters src/sim/step() or worldHash.
const KEY = 'ses.progress';

const defaultStore = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const uniqSorted = (arr) => [...new Set((Array.isArray(arr) ? arr : []).filter((n) => Number.isInteger(n) && n >= 1))].sort((a, b) => a - b);
const cleanMap = (obj) => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && Number.isFinite(v) && v >= 0) out[n] = v;
  }
  return out;
};

export function defaultProgress() {
  return {
    cleared: [],
    missions: [],
    bestScores: {},
    bestTimes: {},
    highestUnlockedLevel: 1,
    lastPlayedLevel: 1,
  };
}

export function normalizeProgress(raw) {
  const base = defaultProgress();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const cleared = uniqSorted(raw.cleared);
  const missions = uniqSorted(raw.missions);
  const derivedUnlock = cleared.length ? cleared[cleared.length - 1] + 1 : 1;
  const highestUnlockedLevel = Math.max(
    1,
    derivedUnlock,
    Number.isInteger(raw.highestUnlockedLevel) ? raw.highestUnlockedLevel : 1,
  );
  const lastPlayedLevel = Math.max(
    1,
    Number.isInteger(raw.lastPlayedLevel) ? raw.lastPlayedLevel : derivedUnlock,
  );
  return {
    cleared,
    missions,
    bestScores: cleanMap(raw.bestScores),
    bestTimes: cleanMap(raw.bestTimes),
    highestUnlockedLevel,
    lastPlayedLevel,
  };
}

export function loadProgress(store = defaultStore()) {
  try {
    const raw = store?.getItem(KEY);
    return normalizeProgress(raw ? JSON.parse(raw) : null);
  } catch {
    return defaultProgress();
  }
}

export function saveProgress(progress, store = defaultStore()) {
  try {
    store?.setItem(KEY, JSON.stringify(normalizeProgress(progress)));
  } catch {
    /* not persisted; still applied this session */
  }
}

export function recordStageClear(progress, stageNum, { score = 0, timeLeft = 0, allMissions = false } = {}) {
  const cur = normalizeProgress(progress);
  const n = Math.max(1, Math.floor(stageNum));
  const cleared = uniqSorted([...cur.cleared, n]);
  const missions = allMissions ? uniqSorted([...cur.missions, n]) : cur.missions;
  const bestScores = { ...cur.bestScores, [n]: Math.max(cur.bestScores[n] ?? 0, Math.floor(score)) };
  const bestTimes = { ...cur.bestTimes, [n]: Math.max(cur.bestTimes[n] ?? 0, Math.floor(timeLeft)) };
  const highestUnlockedLevel = Math.max(cur.highestUnlockedLevel, n + 1);
  return {
    cleared,
    missions,
    bestScores,
    bestTimes,
    highestUnlockedLevel,
    lastPlayedLevel: n,
  };
}

export function recordLastPlayed(progress, stageNum) {
  const cur = normalizeProgress(progress);
  const n = Math.max(1, Math.floor(stageNum));
  return { ...cur, lastPlayedLevel: n };
}

export const stageNumToName = (n) => `stage${String(Math.max(1, Math.floor(n))).padStart(2, '0')}`;

export function resumeLevel(progress) {
  const cur = normalizeProgress(progress);
  return Math.max(1, Math.min(cur.lastPlayedLevel, cur.highestUnlockedLevel));
}
