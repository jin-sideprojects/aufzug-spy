// Per-device settings (theme now; controls/tilt/language later). Storage may be missing
// or throw (private mode, blocked site data): everything falls back to defaults.
const KEY = 'ses.settings';

const defaultStore = () => { try { return globalThis.localStorage; } catch { return undefined; } };

export function loadSettings(store = defaultStore()) {
  try {
    const raw = store?.getItem(KEY);
    const v = raw ? JSON.parse(raw) : {};
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

export function saveSettings(settings, store = defaultStore()) {
  try { store?.setItem(KEY, JSON.stringify(settings)); } catch { /* not persisted; still applied this session */ }
}
