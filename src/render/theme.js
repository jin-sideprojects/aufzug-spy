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
  car: { manual: '#ff8a3d', cargo: '#9b8a62', auto: '#2ec27e', interior: '#fff4d6', panel: '#c7ccd9', lampOk: '#2ec27e', lampWait: '#ffb020', light: '#fffbe8', indicator: '#1b1f2e', digit: '#ffb020', pulley: '#59648c' },
  hud: { bar: 'rgba(27,31,46,.72)', text: '#ffffff' },
  controls: { bg: '#1b1f2e', fill: 'rgba(255,255,255,.08)', stroke: 'rgba(255,255,255,.35)', onFill: 'rgba(255,194,61,.6)', onStroke: '#ffc23d', icon: '#ffffff', iconOn: '#fff6e0', inner: 'rgba(255,255,255,.14)', edge: 'rgba(255,194,61,.45)' },
  figure: { ink: '#1b1f2e', inkFar: '#3a4058', feature: '#ffffff', rim: '#ffc68a', outfit: { color: '#e0a43a', legs: '#2a3150', headColor: '#5a3a24' } },
  cosmetic: { tie: '#c93b44', shades: '#141926', vest: '#2d3b55', goggle: '#1ab874', holo: '#d948c8', trim: '#2589d8', coatSwatches: ['#e0a43a', '#35496e', '#513c63', '#2d544c'], accentSwatches: ['#2589d8', '#d948c8', '#1ab874', '#e0722d'] },
  promo: { beam: 'rgba(255,205,90,.20)', streak: 'rgba(37,137,216,.24)', grid: 'rgba(75,90,134,.18)', ring: '#f2b224', stamp: '#c93b44', badge: '#182034', bracket: '#2589d8', confetti: ['#f2b224', '#2589d8', '#1ab874', '#d948c8'] },
  glow: { neon: 0, color: 'rgba(0,0,0,0)' },
  darkFloor: { mode: 'dim', band: 'rgba(10,12,24,.62)', silhouette: '#05060c', rim: '#3a4670', rimHero: '#2a7d8c', rimEnemy: '#8a2a3c', glint: '#e8f0ff', flash: '#fff2b0', flashGlow: 'rgba(255,214,110,.55)', flashFade: 'rgba(255,214,110,0)' },
  preview: { bg: '#eef3fb', title: '#2a3150', label: '#5a6488', floor: '#c9d3e8' },
  panel: { bg: 'rgba(20,24,36,.92)', text: '#ffffff' },
  fx: { spark: '#ffd23f', dust: 'rgba(120,110,100,.35)', sparkle: '#ffe66d', popup: '#e8a317', tracer: 'rgba(232,163,23,.7)' },
  doc: { floppy: '#3e6fd8', label: '#ffffff', shutter: '#c7ccd9', envelope: '#e8d6a8' },
  escape: { car: '#e8474f', glass: '#9ec4ee', wheel: '#1b1f2e', road: '#3a3f52', light: '#ffe66d' },
  city: { sky: ['#9ec4ee', '#dcebfa'], far: '#9aa7bd', near: '#7a879e', lit: '#fff6c8', frame: '#3a4058', glass: 'rgba(255,255,255,.18)' },
  prop: { a: '#6b5a48', b: '#c9d3e8', c: '#4f9a5a', d: '#3a4058', glow: '#ffd56a' },
  enemy: { suit: '#2a2833', tie: '#c0392b', fast: '#4a2a6a', shield: '#8a93a6' },
  bullet: { player: '#e8a317', enemy: '#d63a3a' },
  dead: { tint: '#888888', blocks: ['#4a4a4a', '#606060', '#787878', '#909090', '#a8a8a8', '#c0c0c0'] },
  call: { panel: '#1b1f2e', frame: '#6b77a0', lamp: '#ffa21a', digit: '#ffa21a', refused: '#ff2d2d', plate: 'rgba(27,31,46,.55)', arrowDim: 'rgba(255,162,26,.38)', arrowLit: '#ff8c00' },
  mg: { scrim: 'rgba(20,24,40,.66)', bezel: '#262c3d', bezelHi: '#4d5874', bezelLo: '#141824', screw: '#8f9ab5', face: '#0b0f1b', title: '#f4f8ff', text: '#c9d4ee', dim: '#6f7ba0', good: '#2bf5a6', goodGlow: 'rgba(43,245,166,.45)', bad: '#ff3355', badGlow: 'rgba(255,51,85,.45)', warn: '#ffb733', track: 'rgba(201,212,238,.16)', chrome: '#c7d0e2', chromeDark: '#5c6680', needle: '#ffe14d', pcb: '#0c3324', pcbLine: '#145a3c', trace: '#36d98d', spark: '#fff36e', sparkGlow: 'rgba(255,243,110,.5)', decoy: '#ff4b3e', fuse: '#d8e2f5', crt: '#04150e', crtText: '#5cff9a', crtScan: 'rgba(92,255,154,.07)', key: '#18241f', keyLit: '#7dffb4', wall: '#151b2a', floor: '#1e2537', tile: '#283149', laser: '#ff2340', laserGlow: 'rgba(255,35,64,.38)', laserOff: 'rgba(255,35,64,.16)', emitter: '#3b4459', case: '#c99a3c', caseDark: '#7d5b1d', brass: '#d4a340', brassDark: '#8c6524', pinKey: '#b8c2d6', pinDriver: '#7f8aa4', shear: '#4dffc3', spring: '#a3adc4' },
  ghost: { ink: '#3fa9ff', glow: 'rgba(63,169,255,.7)' },
  hint: { bubble: 'rgba(255,255,255,.86)', edge: '#2f7cf6', icon: '#20283f' },
  ui: { screen: '#e9edf6', panel: '#f7f9fd', edge: '#4b5a86', btnFill: 'rgba(75,90,134,.10)', btnEdge: 'rgba(75,90,134,.55)', btnPrimary: 'rgba(75,90,134,.20)', btnOnFill: 'rgba(255,170,30,.45)', btnOnEdge: '#ff9a12', text: '#1d2233', dim: '#6a7496', lock: '#d08a12', badge: '#e8a512', badgeOff: 'rgba(29,34,51,.18)', scrim: 'rgba(20,24,36,.55)' },
  shaftBar: '#7f8ca6',
  mission: { bar: 'rgba(27,31,46,.55)', pending: '#f4f6fb', done: '#18b46b', failed: '#e8364a' },
  bomb: { body: '#2a2d38', band: '#e8a317', fuse: '#6b5a48', led: '#ff2424', glow: 'rgba(255,45,45,.35)', rim: '#11131c' },
  sealedDoor: { fill: '#7f8ca6', plate: '#c9d0de', bolt: '#3a4058', lock: '#e8a317' },
  hiddenDoor: { frame: '#e8a317', fill: '#5a4a7a', star: '#ffe66d', used: 'rgba(232,163,23,.35)' },
  armor: { glow: 'rgba(40,160,255,.55)', hud: '#1a7fd0', item: '#2f8fff', mark: '#ffffff', itemGlow: 'rgba(47,143,255,.35)' },
  hazard: { plate: '#545d78', spark: '#ffe94f', drone: '#8c3bf5', post: '#434c66', laser: '#ff3b7f' },
  camera: { body: '#313954', beam: 'rgba(255,220,90,.22)', alarmBeam: 'rgba(255,40,70,.28)' },
  alarm: { edge: 'rgba(255,35,60,.42)' },
  card: { body: '#19c4b0', glow: 'rgba(25,196,176,.32)' },
  // opening cutscene (render/intro.js): it is always night, light only softens it to dusk
  intro: { skyTop: '#1a1f45', skyBottom: '#c86a6a', star: '#fff6dd', moon: '#fff4d0', moonGlow: 'rgba(255,244,208,.12)', far: '#4a4e78', near: '#33375c', lit: '#ffe9a8', tower: '#1e2240', towerEdge: '#e8474f', beacon: '#ff4a55', beaconGlow: 'rgba(255,74,85,.5)', roof: '#2a2f52', roofEdge: '#ffc23d', facade: '#262a4c', window: '#3a4070', windowLit: '#ffe6b0', mullion: '#1e2240', logoOff: '#4a4e78', logo: '#ff4fa8', logoGlow: 'rgba(255,79,168,.8)', logo2: '#38c9e0', logo2Glow: 'rgba(56,201,224,.8)', tap: '#ffffff', skip: 'rgba(255,255,255,.6)', scrim: 'rgba(20,22,48,.72)', fade: '#0b0d14' },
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
  car: { manual: '#ff8a3d', cargo: '#c9a86a', auto: '#19e68c', interior: '#232a4a', panel: '#3a4266', lampOk: '#19e68c', lampWait: '#ffb020', light: '#fff1c4', indicator: '#05070f', digit: '#ff9a3d', pulley: '#3a4470' },
  hud: { bar: 'rgba(4,6,16,.78)', text: '#e8f0ff' },
  controls: { bg: '#070a16', fill: 'rgba(45,226,230,.07)', stroke: 'rgba(45,226,230,.45)', onFill: 'rgba(255,61,242,.45)', onStroke: '#ff3df2', icon: '#e8f0ff', iconOn: '#ffe9fe', inner: 'rgba(45,226,230,.18)', edge: 'rgba(45,226,230,.6)' },
  figure: { ink: '#eef4ff', inkFar: '#9fb0d8', feature: '#141a2e', rim: '#2de2e6', outfit: { color: '#e0a43a', legs: '#3a4a80', headColor: '#6a4a30' } },
  cosmetic: { tie: '#ff4b5c', shades: '#0c101c', vest: '#334668', goggle: '#38f7b2', holo: '#ff52e5', trim: '#4ce6f0', coatSwatches: ['#e0a43a', '#3f5a8a', '#63417a', '#2d6b5e'], accentSwatches: ['#4ce6f0', '#ff52e5', '#38f7b2', '#ff7b3b'] },
  promo: { beam: 'rgba(76,230,240,.16)', streak: 'rgba(255,82,229,.22)', grid: 'rgba(76,230,240,.12)', ring: '#ffe05c', stamp: '#ff4b5c', badge: '#0e152c', bracket: '#4ce6f0', confetti: ['#ffe05c', '#4ce6f0', '#38f7b2', '#ff52e5'] },
  glow: { neon: 18, color: 'rgba(45,226,230,.8)' },
  darkFloor: { mode: 'silhouette', band: '#020309', silhouette: '#000000', rim: '#3a4c8a', rimHero: '#1f6a78', rimEnemy: '#7a2433', glint: '#d8e4ff', flash: '#fff6c8', flashGlow: 'rgba(255,214,110,.6)', flashFade: 'rgba(255,214,110,0)' },
  preview: { bg: '#0a0f24', title: '#e8f0ff', label: '#8fa2d8', floor: '#2a3358' },
  panel: { bg: 'rgba(8,12,28,.92)', text: '#e8f0ff' },
  fx: { spark: '#ffe66d', dust: 'rgba(160,170,200,.25)', sparkle: '#5cfff0', popup: '#ffcf4a', tracer: 'rgba(255,243,160,.75)' },
  doc: { floppy: '#3d8bff', label: '#e8f0ff', shutter: '#9fb0d8', envelope: '#e8d6a8' },
  escape: { car: '#ff3b5c', glass: '#5cd6ff', wheel: '#05070f', road: '#0b0f22', light: '#ffe66d' },
  city: { sky: ['#03050f', '#101a3a'], far: '#0c1230', near: '#141c40', lit: '#ffd56a', frame: '#05070f', glass: 'rgba(120,160,255,.10)' },
  prop: { a: '#2a3358', b: '#4ad0ff', c: '#2ec27e', d: '#1a2142', glow: '#4ad0ff' },
  enemy: { suit: '#11131c', tie: '#ff3b5c', fast: '#3a1a5a', shield: '#7c86a0' },
  bullet: { player: '#fff3a0', enemy: '#ff5a7a' },
  dead: { tint: '#888888', blocks: ['#3c3c3c', '#565656', '#707070', '#8a8a8a', '#a4a4a4', '#bebebe'] },
  call: { panel: '#0a0e1f', frame: '#2de2e6', lamp: '#ffd23f', digit: '#ffd23f', refused: '#ff2d4a', plate: 'rgba(10,14,31,.75)', arrowDim: 'rgba(45,226,230,.32)', arrowLit: '#5cfff0' },
  mg: { scrim: 'rgba(3,4,12,.82)', bezel: '#262c3d', bezelHi: '#4d5874', bezelLo: '#141824', screw: '#8f9ab5', face: '#0b0f1b', title: '#f4f8ff', text: '#c9d4ee', dim: '#6f7ba0', good: '#2bf5a6', goodGlow: 'rgba(43,245,166,.45)', bad: '#ff3355', badGlow: 'rgba(255,51,85,.45)', warn: '#ffb733', track: 'rgba(201,212,238,.16)', chrome: '#c7d0e2', chromeDark: '#5c6680', needle: '#ffe14d', pcb: '#0c3324', pcbLine: '#145a3c', trace: '#36d98d', spark: '#fff36e', sparkGlow: 'rgba(255,243,110,.5)', decoy: '#ff4b3e', fuse: '#d8e2f5', crt: '#04150e', crtText: '#5cff9a', crtScan: 'rgba(92,255,154,.07)', key: '#18241f', keyLit: '#7dffb4', wall: '#151b2a', floor: '#1e2537', tile: '#283149', laser: '#ff2340', laserGlow: 'rgba(255,35,64,.38)', laserOff: 'rgba(255,35,64,.16)', emitter: '#3b4459', case: '#c99a3c', caseDark: '#7d5b1d', brass: '#d4a340', brassDark: '#8c6524', pinKey: '#b8c2d6', pinDriver: '#7f8aa4', shear: '#4dffc3', spring: '#a3adc4' },
  ghost: { ink: '#8afff4', glow: 'rgba(138,255,244,.75)' },
  hint: { bubble: 'rgba(8,14,34,.82)', edge: '#7af7ff', icon: '#f2fbff' },
  ui: { screen: '#050916', panel: '#0b1124', edge: '#36e3ec', btnFill: 'rgba(54,227,236,.10)', btnEdge: 'rgba(54,227,236,.55)', btnPrimary: 'rgba(54,227,236,.20)', btnOnFill: 'rgba(255,72,245,.38)', btnOnEdge: '#ff48f5', text: '#eaf3ff', dim: '#8ea4d6', lock: '#ffcc33', badge: '#ffd84a', badgeOff: 'rgba(234,243,255,.22)', scrim: 'rgba(2,3,10,.72)' },
  shaftBar: '#3a4670',
  mission: { bar: 'rgba(4,6,16,.6)', pending: '#e9f1ff', done: '#1fe08a', failed: '#ff4060' },
  bomb: { body: '#30365a', band: '#ffcf4a', fuse: '#c9b89a', led: '#ff1f44', glow: 'rgba(255,59,92,.45)', rim: '#b8c4ff' },
  sealedDoor: { fill: '#34405e', plate: '#8a96b4', bolt: '#05070f', lock: '#ffd23f' },
  hiddenDoor: { frame: '#ffd23f', fill: '#2a2140', star: '#ffe66d', used: 'rgba(255,210,63,.28)' },
  armor: { glow: 'rgba(92,255,240,.6)', hud: '#5cfff0', item: '#5cd6ff', mark: '#05070f', itemGlow: 'rgba(92,214,255,.35)' },
  hazard: { plate: '#2c3454', spark: '#ffea54', drone: '#b85cff', post: '#49547c', laser: '#ff3075' },
  camera: { body: '#242c4c', beam: 'rgba(255,225,105,.18)', alarmBeam: 'rgba(255,42,78,.28)' },
  alarm: { edge: 'rgba(255,30,68,.46)' },
  card: { body: '#22e0c4', glow: 'rgba(34,224,196,.30)' },
  intro: { skyTop: '#010209', skyBottom: '#141c48', star: '#d6deff', moon: '#fff1c9', moonGlow: 'rgba(255,241,201,.07)', far: '#0a1030', near: '#10183a', lit: '#ffcf6a', tower: '#060816', towerEdge: '#ff2d55', beacon: '#ff2d55', beaconGlow: 'rgba(255,45,85,.6)', roof: '#0b1026', roofEdge: '#2de2e6', facade: '#090d22', window: '#151d44', windowLit: '#ffe2a0', mullion: '#05070f', logoOff: '#1c2248', logo: '#ff3df2', logoGlow: 'rgba(255,61,242,.85)', logo2: '#2de2e6', logo2Glow: 'rgba(45,226,230,.85)', tap: '#e8f0ff', skip: 'rgba(232,240,255,.55)', scrim: 'rgba(1,2,8,.8)', fade: '#000000' },
};

export const THEMES = { dark, light };

// Stage (building) themes: partial overrides of the base palette — walls, trims, props, the
// night view through the windows. Gameplay colours (doors, enemies, bullets, exit, darkness) stay.
export const STAGE_PALETTES = {
  office: {
    dark: { prop: { a: '#2a3358', b: '#4ad0ff', c: '#2ec27e', d: '#1a2142', glow: '#4ad0ff' } },
    light: { prop: { a: '#8a7a68', b: '#5aa0d8', c: '#4f9a5a', d: '#c9c2b4', glow: '#5aa0d8' } },
  },
  hotel: {
    dark: { wallA: '#2a1420', wallB: '#321826', trim: '#1c0e16', trimLine: '#ffb35c', slabTop: '#ffb35c', prop: { a: '#5a2a3a', b: '#ffcf7a', c: '#2e7d4f', d: '#8a5a2a', glow: '#ffcf7a' } },
    light: { wallA: '#f3e2dc', wallB: '#ead2ca', trim: '#c9a18a', trimLine: '#c9a18a', prop: { a: '#8a3a4a', b: '#e8b860', c: '#3f8a5a', d: '#a0703a', glow: '#e8b860' } },
  },
  broadcast: {
    dark: { wallA: '#101826', wallB: '#141e30', trim: '#0a101c', trimLine: '#ff3b5c', slabTop: '#3dd6ff', prop: { a: '#2a2f3a', b: '#3dd6ff', c: '#ff3b3b', d: '#1a1f2a', glow: '#3dd6ff' } },
    light: { wallA: '#e6ebf2', wallB: '#dce3ec', trim: '#aab6c8', trimLine: '#e8474f', prop: { a: '#4a5160', b: '#3a9ad8', c: '#e8474f', d: '#9aa4b4', glow: '#3a9ad8' } },
  },
  bank: {
    dark: { wallA: '#1a1a22', wallB: '#20202a', trim: '#121218', trimLine: '#e8c35a', slabTop: '#e8c35a', prop: { a: '#3a3a48', b: '#8a8f9a', c: '#e8c35a', d: '#26262f', glow: '#e8c35a' } },
    light: { wallA: '#efeae0', wallB: '#e6e0d2', trim: '#c8bfa8', trimLine: '#c8a24a', prop: { a: '#d8d2c4', b: '#8a8f9a', c: '#c8a24a', d: '#b8b0a0', glow: '#c8a24a' } },
  },
  lab: {
    dark: { wallA: '#0f1f1e', wallB: '#132624', trim: '#0a1514', trimLine: '#5cff9d', slabTop: '#5cff9d', prop: { a: '#5cff9d', b: '#9fe8ff', c: '#ffd23f', d: '#1c302e', glow: '#5cff9d' } },
    light: { wallA: '#e8f3f1', wallB: '#dcece9', trim: '#a8cfc8', trimLine: '#3fbf7a', prop: { a: '#3fbf7a', b: '#5ab8d8', c: '#e8b81a', d: '#b8d4d0', glow: '#3fbf7a' } },
  },
  hq: {
    dark: { wallA: '#1e0f12', wallB: '#241216', trim: '#14080a', trimLine: '#ff2d2d', slabTop: '#ff5a2d', prop: { a: '#5a4a2a', b: '#ff2d2d', c: '#3a3f4a', d: '#2a1a1c', glow: '#ff2d2d' } },
    light: { wallA: '#e4dcd8', wallB: '#dad0ca', trim: '#a89890', trimLine: '#c83a2a', prop: { a: '#8a7448', b: '#c83a2a', c: '#5a606c', d: '#b8aca4', glow: '#c83a2a' } },
  },
};
export const STAGE_THEMES = Object.keys(STAGE_PALETTES);
let stage = 'office';
let merged = null;
const mergeDeep = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) ? mergeDeep(a[k] || {}, v) : v; return o; };
export const getStage = () => stage;
export function setStage(name) { if (STAGE_PALETTES[name]) { stage = name; merged = null; } return stage; }
export const DEFAULT_THEME = 'dark';

let current = THEMES[DEFAULT_THEME];
export function getTheme() {
  if (!merged || merged.name !== current.name || merged._stage !== stage) merged = { ...mergeDeep(current, STAGE_PALETTES[stage][current.name]), _stage: stage };
  return merged;
}
export function setTheme(name) { if (THEMES[name]) { current = THEMES[name]; merged = null; } return getTheme(); }
// a building theme's point colour (its trim line) in the current day/night theme — stage select cards
export const stageAccent = (name) => STAGE_PALETTES[name]?.[current.name]?.trimLine ?? current.trimLine;
export const otherTheme = () => (current.name === 'dark' ? 'light' : 'dark');

// search = location.search ('?theme=light'), settings = saved settings object
export function resolveThemeName(search, settings) {
  const q = new URLSearchParams(search || '').get('theme');
  if (THEMES[q]) return q;                         // dev / stills only: the menu no longer offers light mode
  return DEFAULT_THEME;
}
