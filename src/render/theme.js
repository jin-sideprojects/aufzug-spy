// Every colour the game draws lives here. Two themes with the same shape:
//   dark  (default) — the building at night: deep blues, neon trims, bright stick-figure lines
//   light           — the original pop daytime palette
// Pick with ?theme=light|dark, else the saved setting, else dark.

const light = {
  name: 'light',
  font: 'Nunito, system-ui, sans-serif',
  letterbox: '#0b0d14',
  sky: ['#dfe9f8', '#c4d4ee'],
  wallA: '#f6ecdc', wallB: '#efe1ca', trim: '#e2cfb0', trimLine: '#e2cfb0',
  slab: '#4a5478', slabTop: '#6b77a0', roof: '#4a5478',
  shaft: '#2a3150', cable: '#59648c', floorNum: 'rgba(27,31,46,.35)',
  door: { red: '#e8474f', blue: '#3e6fd8', frame: '#1b1f2e', knob: '#ffffff', used: '#2a2030' },
  exit: { fill: '#27b874', text: '#ffffff', locked: '#8a8fa3' },
  banner: { bg: 'rgba(27,31,46,.85)', text: '#ffc23d' },
  lamp: { shade: '#ffd56a', cord: '#1b1f2e', cone: 'rgba(255,213,106,.16)' },
  ground: { fill: '#3a3f52', stripe: '#ffd56a' },
  car: { manual: '#ff8a3d', cargo: '#9b8a62', auto: '#2ec27e', interior: '#fff4d6', panel: '#c7ccd9', lampOk: '#2ec27e', lampWait: '#ffb020' },
  hud: { bar: 'rgba(27,31,46,.72)', text: '#ffffff' },
  controls: { bg: '#1b1f2e', fill: 'rgba(255,255,255,.08)', stroke: 'rgba(255,255,255,.35)', onFill: 'rgba(255,194,61,.6)', onStroke: '#ffc23d', icon: '#ffffff' },
  figure: { ink: '#1b1f2e', inkFar: '#3a4058', feature: '#ffffff', rim: '#ffc68a', outfit: { color: '#e0a43a', legs: '#2a3150', headColor: '#5a3a24' } },
  glow: { neon: 0, color: 'rgba(0,0,0,0)' },
  darkFloor: { mode: 'dim', band: 'rgba(10,12,24,.62)', silhouette: '#05060c', rim: '#3a4670', rimHero: '#2a7d8c', rimEnemy: '#8a2a3c', glint: '#e8f0ff', flash: '#fff2b0', flashGlow: 'rgba(255,214,110,.55)', flashFade: 'rgba(255,214,110,0)' },
  preview: { bg: '#eef3fb', title: '#2a3150', label: '#5a6488', floor: '#c9d3e8' },
  panel: { bg: 'rgba(20,24,36,.92)', text: '#ffffff' },
  enemy: { suit: '#2a2833', tie: '#c0392b' },
  bullet: { player: '#e8a317', enemy: '#d63a3a' },
  dead: { tint: '#888888', blocks: ['#4a4a4a', '#606060', '#787878', '#909090', '#a8a8a8', '#c0c0c0'] },
  call: { panel: '#1b1f2e', frame: '#6b77a0', lamp: '#ffa21a', digit: '#ffa21a', refused: '#ff2d2d' },
};

const dark = {
  name: 'dark',
  font: 'Nunito, system-ui, sans-serif',
  letterbox: '#03040a',
  sky: ['#060a1c', '#141b3e'],
  wallA: '#141a33', wallB: '#18203d', trim: '#10162b', trimLine: '#2de2e6',
  slab: '#0b0f22', slabTop: '#ff3df2', roof: '#0b0f22',
  shaft: '#04060e', cable: '#252e55', floorNum: 'rgba(120,150,255,.45)',
  door: { red: '#ff3b5c', blue: '#3d8bff', frame: '#05070f', knob: '#e8f0ff', used: '#07080f' },
  exit: { fill: '#1fe08a', text: '#04120b', locked: '#3a4060' },
  banner: { bg: 'rgba(4,6,16,.85)', text: '#1fe08a' },
  lamp: { shade: '#ffd56a', cord: '#3a4470', cone: 'rgba(255,213,106,.13)' },
  ground: { fill: '#090c18', stripe: '#ffcf4a' },
  car: { manual: '#ff8a3d', cargo: '#c9a86a', auto: '#19e68c', interior: '#232a4a', panel: '#3a4266', lampOk: '#19e68c', lampWait: '#ffb020' },
  hud: { bar: 'rgba(4,6,16,.78)', text: '#e8f0ff' },
  controls: { bg: '#070a16', fill: 'rgba(45,226,230,.07)', stroke: 'rgba(45,226,230,.45)', onFill: 'rgba(255,61,242,.45)', onStroke: '#ff3df2', icon: '#e8f0ff' },
  figure: { ink: '#eef4ff', inkFar: '#9fb0d8', feature: '#141a2e', rim: '#2de2e6', outfit: { color: '#e0a43a', legs: '#3a4a80', headColor: '#6a4a30' } },
  glow: { neon: 18, color: 'rgba(45,226,230,.8)' },
  darkFloor: { mode: 'silhouette', band: '#020309', silhouette: '#000000', rim: '#3a4c8a', rimHero: '#1f6a78', rimEnemy: '#7a2433', glint: '#d8e4ff', flash: '#fff6c8', flashGlow: 'rgba(255,214,110,.6)', flashFade: 'rgba(255,214,110,0)' },
  preview: { bg: '#0a0f24', title: '#e8f0ff', label: '#8fa2d8', floor: '#2a3358' },
  panel: { bg: 'rgba(8,12,28,.92)', text: '#e8f0ff' },
  enemy: { suit: '#11131c', tie: '#ff3b5c' },
  bullet: { player: '#fff3a0', enemy: '#ff5a7a' },
  dead: { tint: '#888888', blocks: ['#3c3c3c', '#565656', '#707070', '#8a8a8a', '#a4a4a4', '#bebebe'] },
  call: { panel: '#0a0e1f', frame: '#2de2e6', lamp: '#ffd23f', digit: '#ffd23f', refused: '#ff2d4a' },
};

export const THEMES = { dark, light };
export const DEFAULT_THEME = 'dark';

let current = THEMES[DEFAULT_THEME];
export const getTheme = () => current;
export function setTheme(name) { if (THEMES[name]) current = THEMES[name]; return current; }
export const otherTheme = () => (current.name === 'dark' ? 'light' : 'dark');

// search = location.search ('?theme=light'), settings = saved settings object
export function resolveThemeName(search, settings) {
  const q = new URLSearchParams(search || '').get('theme');
  if (THEMES[q]) return q;
  if (settings && THEMES[settings.theme]) return settings.theme;
  return DEFAULT_THEME;
}
