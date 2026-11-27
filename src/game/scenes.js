// Screen flow: title → play → clear | fail → title, title ⇄ settings. Win/lose is decided by the world only.
const NEXT = { title: ['play', 'settings'], settings: ['title'], play: [], clear: ['title'], fail: ['title'] };

export function createScenes({ onEnter } = {}) {
  let current = 'title';
  const enter = (name) => { current = name; onEnter?.(name); };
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
  };
}
