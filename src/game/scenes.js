// Screen flow: title → play → clear | fail → title, clear → play (next stage), title ⇄ settings,
// play → title (the pause menu's Lobby). Win/lose is decided by the world only.
// Result screens ignore "advance" for MENU_LOCK_MS so a tap or key held at the moment of
// escape/death cannot skip the score.
// intro: the opening cutscene (first run, or "Watch intro" on the title) → title, or → play (TAP TO START)
const NEXT = { title: ['play', 'settings', 'intro'], intro: ['title', 'play'], settings: ['title'], play: ['title'], clear: ['title', 'play'], fail: ['title'] };
export const MENU_LOCK_MS = 600;

export function createScenes({ onEnter, now = () => (typeof performance !== 'undefined' ? performance.now() : 0) } = {}) {
  let current = 'title', enteredAt = now();
  const enter = (name) => { current = name; enteredAt = now(); onEnter?.(name); };
  return {
    get current() { return current; },
    go(name) {
      if (!NEXT[current].includes(name)) throw new Error(`scene ${current} -> ${name} not allowed`);
      enter(name);
    },
    update(world) {
      if (current !== 'play') return;
      if (world.status === 'won') enter('clear');
      else if (world.status === 'lost') enter('fail');
    },
    since() { return now() - enteredAt; },
    canAdvance() { return !(current === 'clear' || current === 'fail') || now() - enteredAt >= MENU_LOCK_MS; },
  };
}
