// Render-side SFX player driven by world.events and render-observed state transitions.
// Never mutates sim state. Uses Web Audio API for low-latency one-shots and seamless loops.

export const DEFAULT_VOLUMES = {
  elev_move_loop: 0.28,
  elev_stop: 0.65,
  step_1: 0.09,
  step_2: 0.09,
  jump: 0.16,
  land: 0.52,
  shot_player: 0.42,
  shot_enemy: 0.45,
  enemy_aim: 0.65,
  shield_block: 0.72,
  kick_hit: 0.75,
  shatter: 0.68,
  lamp_break: 0.70,
  lights_out: 0.68,
  secret_reveal: 0.75,
  door_seal: 0.68,
  door_enter: 0.55,
  doc_get: 0.78,
  item_get: 0.75,
  shield_warning: 0.70,
  player_down: 0.78,
  ui_tap: 0.55,
  stage_clear: 0.82,
  escape_car: 0.75,
  game_fail: 0.78,
};

const SHIELD_WARN_TICKS = new Set([180, 120, 60]);

export function createSfx({ baseUrl = 'sfx', createAudioCtx, onPlay } = {}) {
  let ctx = null;
  let master = null;
  let muted = false;
  let hidden = false;
  let volumes = { ...DEFAULT_VOLUMES };
  let volumesLoaded = false;
  const buffers = new Map();
  const loading = new Map();
  let loopSource = null;
  let loopGain = null;
  let wantMoveLoop = false;

  // Render-only previous-tick snapshots for sounds that have no world.events entry
  let prevEl = [];
  let prevPlayer = null;
  let prevEnemyStates = new Map();
  let prevDark = [];
  let prevScene = null;
  let stepToggle = 0;
  const calledShafts = new Set();

  const ensureCtx = () => {
    if (ctx) return ctx;
    if (createAudioCtx) {
      ctx = createAudioCtx();
    } else {
      const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
    return ctx;
  };

  const loadVolumes = async () => {
    if (volumesLoaded || typeof fetch !== 'function') return;
    volumesLoaded = true;
    try {
      const res = await fetch(`${baseUrl}/volumes.json`);
      if (res.ok) {
        const json = await res.json();
        if (json && typeof json === 'object') volumes = { ...volumes, ...json };
      }
    } catch { /* fallback to DEFAULT_VOLUMES */ }
  };

  const loadBuffer = (name) => {
    if (buffers.has(name)) return Promise.resolve(buffers.get(name));
    if (loading.has(name)) return loading.get(name);
    const c = ensureCtx();
    if (!c || typeof fetch !== 'function') return Promise.resolve(null);
    const p = fetch(`${baseUrl}/${name}.wav`)
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((ab) => (ab ? c.decodeAudioData(ab) : null))
      .then((buf) => { if (buf) buffers.set(name, buf); loading.delete(name); return buf; })
      .catch(() => { loading.delete(name); return null; });
    loading.set(name, p);
    return p;
  };

  const startMoveLoop = () => {
    if (muted || hidden || loopSource) return;
    const c = ensureCtx();
    if (!c) return;
    const buf = buffers.get('elev_move_loop');
    if (!buf) {
      loadBuffer('elev_move_loop').then(() => { if (wantMoveLoop) startMoveLoop(); });
      return;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = c.createGain();
    g.gain.value = volumes.elev_move_loop ?? 0.28;
    src.connect(g);
    g.connect(master);
    src.start(0);
    loopSource = src;
    loopGain = g;
  };

  const stopMoveLoop = () => {
    if (!loopSource) return;
    try { loopSource.stop(); } catch { /* already stopped */ }
    loopSource.disconnect();
    loopGain?.disconnect();
    loopSource = null;
    loopGain = null;
  };

  const play = (name) => {
    onPlay?.(name);
    if (muted || hidden) return;
    const c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    const buf = buffers.get(name);
    if (!buf) {
      loadBuffer(name).then((loaded) => {
        if (!loaded || muted || hidden) return;
        const src = c.createBufferSource();
        src.buffer = loaded;
        const g = c.createGain();
        g.gain.value = volumes[name] ?? 0.7;
        src.connect(g);
        g.connect(master);
        src.start(0);
      });
      return;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = volumes[name] ?? 0.7;
    src.connect(g);
    g.connect(master);
    src.start(0);
  };

  const setMoveLoop = (active) => {
    wantMoveLoop = !!active;
    if (wantMoveLoop && !muted && !hidden) startMoveLoop();
    else stopMoveLoop();
  };

  return {
    get muted() { return muted; },
    unlock() {
      loadVolumes();
      const c = ensureCtx();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
      loadBuffer('elev_move_loop');
    },
    setMuted(m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : 1;
      if (muted) stopMoveLoop();
      else if (wantMoveLoop && !hidden) startMoveLoop();
    },
    onVisibilityChange(isHidden) {
      hidden = !!isHidden;
      if (hidden) {
        stopMoveLoop();
        if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      } else {
        if (ctx && ctx.state === 'suspended' && !muted) ctx.resume().catch(() => {});
        if (wantMoveLoop && !muted) startMoveLoop();
      }
    },
    reset() {
      prevEl = [];
      prevPlayer = null;
      prevEnemyStates.clear();
      prevDark = [];
      prevScene = null;
      stepToggle = 0;
      calledShafts.clear();
      setMoveLoop(false);
    },
    play,
    setMoveLoop,
    ingest(world, scene = 'play') {
      if (scene !== 'play') {
        if (prevScene === 'play') {
          if (scene === 'clear') play('stage_clear');
          else if (scene === 'fail') play('game_fail');
        }
        prevScene = scene;
        setMoveLoop(false);
        return;
      }
      prevScene = scene;

      // 1. Direct world.events
      let playedDoorEnter = false;
      for (const e of world.events) {
        switch (e.type) {
          case 'call':
            if (e.shaftId) calledShafts.add(e.shaftId);
            break;
          case 'callRefused': break;
          case 'shot': play(e.owner === 'player' ? 'shot_player' : 'shot_enemy'); break;
          case 'shieldBlock':
          case 'armorBlock': play('shield_block'); break;
          case 'enemyDown':
            if (e.cause === 'kick') play('kick_hit');
            play('shatter');
            break;
          case 'lightShot': play('lamp_break'); break;
          case 'lightDown': play('lights_out'); break;
          case 'hiddenReveal': play('secret_reveal'); break;
          case 'doorSealed': play('door_seal'); break;
          case 'docCollected': play('doc_get'); break;
          case 'hiddenDoor':
          case 'itemPickup':
          case 'minigameWin': play('item_get'); break;
          case 'playerDown': play('player_down'); break;
          case 'escape': play('escape_car'); break;
          default: break;
        }
      }

      // 2. Elevator state transitions:
      //    - elev_move_loop: only while player-ridden car is moving
      //    - elev_stop: only when a player-called car arrives and opens
      const p = world.player;
      const playerAlive = p && p.state !== 'dead';
      let playerMoving = false;
      world.elevators.forEach((el, i) => {
        const ridingThisCar = playerAlive && p.state === 'ride'
          && (el.rider === 'player' || (p.ridingShaft && el.shaftId === p.ridingShaft));
        const isCalled = el.shaftId && calledShafts.has(el.shaftId);
        const prev = prevEl[i];

        if (ridingThisCar) {
          if (el.vy !== 0) playerMoving = true;
          if (isCalled) calledShafts.delete(el.shaftId);
        } else if (isCalled && el.kind !== 'auto' && el.rider !== 'enemy') {
          if (prev && prev.doors !== 'opening' && el.doors === 'opening') {
            play('elev_stop');
            calledShafts.delete(el.shaftId);
          }
        }
        prevEl[i] = { vy: el.vy, doors: el.doors };
      });
      setMoveLoop(playerMoving);

      // 3. Player state transitions (jump, land, step_1/step_2, door_enter, shield_warning)
      if (prevPlayer) {
        if (prevPlayer.state !== 'jump' && p.state === 'jump') play('jump');
        else if (prevPlayer.state === 'jump' && p.state !== 'jump' && p.state !== 'dead') play('land');

        if (prevPlayer.state !== 'door' && p.state === 'door' && !playedDoorEnter) {
          play('door_enter');
          playedDoorEnter = true;
        }

        if (p.state === 'walk') {
          const crossedZero = prevPlayer.state === 'walk' && p.animPhase < prevPlayer.animPhase;
          const crossedHalf = prevPlayer.state === 'walk' && prevPlayer.animPhase < 0.5 && p.animPhase >= 0.5;
          if (crossedZero || crossedHalf) {
            play(stepToggle === 0 ? 'step_1' : 'step_2');
            stepToggle ^= 1;
          }
        }

        if (p.armorT > 0 && p.armorT < prevPlayer.armorT && SHIELD_WARN_TICKS.has(p.armorT)) {
          play('shield_warning');
        }
      }
      prevPlayer = { state: p.state, animPhase: p.animPhase, armorT: p.armorT };

      // 4. Enemy aim transition (enemy_aim)
      const seenIds = new Set();
      for (const en of world.enemies) {
        seenIds.add(en.id);
        const prevState = prevEnemyStates.get(en.id);
        if (prevState !== undefined && prevState !== 'aim' && en.state === 'aim') {
          play('enemy_aim');
        }
        prevEnemyStates.set(en.id, en.state);
      }
      for (const id of prevEnemyStates.keys()) {
        if (!seenIds.has(id)) prevEnemyStates.delete(id);
      }

      // 5. Dark floor transition (fallback if lights go dark without lightDown)
      if (world.floors) {
        world.floors.forEach((fl, idx) => {
          const dark = (fl?.darkTicks ?? 0) > 0;
          if (prevDark[idx] === false && dark && !world.events.some((e) => e.type === 'lightDown' && e.floor === idx)) {
            play('lights_out');
          }
          prevDark[idx] = dark;
        });
      }
    },
  };
}
