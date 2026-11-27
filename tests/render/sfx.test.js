import { test, expect } from 'vitest';
import { createSfx, DEFAULT_VOLUMES } from '../../src/render/sfx.js';
import { applySettingsAction, DEFAULT_SETTINGS } from '../../src/game/settingsScreen.js';
import fs from 'node:fs';
import path from 'node:path';

function makeFakeWorld(overrides = {}) {
  return {
    events: [],
    elevators: [{ vy: 0, doors: 'closed' }],
    player: { state: 'idle', animPhase: 0, armorT: 0 },
    enemies: [],
    floors: [{ darkTicks: 0 }],
    ...overrides,
  };
}

test('public/sfx에 volumes.json과 기본 효과음 WAV가 존재한다', () => {
  const vols = JSON.parse(fs.readFileSync(path.resolve('public/sfx/volumes.json'), 'utf8'));
  for (const name of Object.keys(DEFAULT_VOLUMES)) {
    expect(typeof vols[name]).toBe('number');
    if (name === 'elev_stop') continue; // 사용자 커스텀 교체 대상
    expect(fs.existsSync(path.resolve('public/sfx', `${name}.wav`))).toBe(true);
  }
});

test('world.events에서 주요 효과음(히든문, 봉쇄, 방탄 포함)을 재생한다', () => {
  const played = [];
  const sfx = createSfx({ onPlay: (n) => played.push(n) });
  const w = makeFakeWorld({
    events: [
      { type: 'call' },
      { type: 'callRefused' },
      { type: 'shot', owner: 'player' },
      { type: 'shot', owner: 'enemy' },
      { type: 'shieldBlock' },
      { type: 'armorBlock' },
      { type: 'enemyDown', cause: 'kick' },
      { type: 'lightShot' },
      { type: 'lightDown', floor: 0 },
      { type: 'hiddenReveal' },
      { type: 'doorSealed' },
      { type: 'docCollected' },
      { type: 'hiddenDoor' },
      { type: 'itemPickup' },
      { type: 'playerDown' },
      { type: 'escape' },
    ],
  });
  sfx.ingest(w, 'play');
  expect(played).toEqual([
    'shot_player', 'shot_enemy',
    'shield_block', 'shield_block', 'kick_hit', 'shatter',
    'lamp_break', 'lights_out', 'secret_reveal', 'door_seal',
    'doc_get', 'item_get', 'item_get', 'player_down', 'escape_car',
  ]);
});

test('렌더 상태 전이로 발걸음, 점프/착지, 조준, 방탄 경고, 승패를 재생한다', () => {
  const played = [];
  const sfx = createSfx({ onPlay: (n) => played.push(n) });
  const w = makeFakeWorld({
    elevators: [{ shaftId: 's1', kind: 'manual', vy: 0, doors: 'closed', rider: 'player' }],
    player: { state: 'ride', ridingShaft: 's1', animPhase: 0, armorT: 0 },
  });
  sfx.ingest(w, 'play');

  // Player-ridden elevator stops & opens -> no elev_stop / elev_ding / elev_door
  w.elevators[0] = { shaftId: 's1', kind: 'manual', vy: 1.5, doors: 'closed', rider: 'player' };
  sfx.ingest(w, 'play');

  w.elevators[0] = { shaftId: 's1', kind: 'manual', vy: 0, doors: 'opening', rider: 'player' };
  sfx.ingest(w, 'play');
  expect(played).toEqual([]);

  // Jump + land + walk step + enemy aim + armor warning
  played.length = 0;
  w.elevators[0].rider = null;
  w.player = { state: 'jump', ridingShaft: null, animPhase: 0.1, armorT: 181 };
  w.enemies = [{ id: 1, state: 'walk' }];
  sfx.ingest(w, 'play');
  expect(played).toContain('jump');

  w.player = { state: 'walk', ridingShaft: null, animPhase: 0.4, armorT: 180 };
  w.enemies = [{ id: 1, state: 'aim' }];
  sfx.ingest(w, 'play');
  expect(played).toEqual(expect.arrayContaining(['land', 'enemy_aim', 'shield_warning']));

  // Walk step crossing 0.5
  w.player = { state: 'walk', ridingShaft: null, animPhase: 0.55, armorT: 179 };
  sfx.ingest(w, 'play');
  expect(played).toContain('step_1');

  // Stage clear
  sfx.ingest(w, 'clear');
  expect(played).toContain('stage_clear');
});

test('규칙 1 & 5: elev_move_loop는 주인공이 탄 차가 움직일 때만 반복되고, 자동/적 엘리베이터에서는 안 난다', () => {
  let loopCount = 0, activeLoops = 0;
  const fakeCtx = () => ({
    state: 'running',
    destination: {},
    createGain: () => ({ gain: { value: 1 }, connect() {}, disconnect() {} }),
    createBufferSource: () => ({
      connect() {},
      start() { loopCount += 1; activeLoops += 1; },
      stop() { activeLoops = Math.max(0, activeLoops - 1); },
      disconnect() {},
    }),
    decodeAudioData: () => Promise.resolve({}),
    suspend: () => Promise.resolve(),
    resume: () => Promise.resolve(),
  });
  const sfx = createSfx({ createAudioCtx: fakeCtx });
  // Pre-seed elev_move_loop buffer via global fetch mock
  const origFetch = globalThis.fetch;
  globalThis.fetch = () => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)), json: () => Promise.resolve({}) });

  return (async () => {
    sfx.unlock();
    await new Promise((r) => setTimeout(r, 10));

    // Auto elevator & enemy-ridden elevator moving: NO loop
    const w = makeFakeWorld({
      elevators: [
        { shaftId: 'auto1', kind: 'auto', vy: 1.2, doors: 'closed', rider: null },
        { shaftId: 'man1', kind: 'manual', vy: 1.5, doors: 'closed', rider: 'enemy' },
      ],
      player: { state: 'walk', ridingShaft: null, animPhase: 0, armorT: 0 },
    });
    sfx.ingest(w, 'play');
    expect(activeLoops).toBe(0);

    // Player rides man1 while moving: 1 loop starts
    w.elevators[1].rider = 'player';
    w.player = { state: 'ride', ridingShaft: 'man1', animPhase: 0, armorT: 0 };
    sfx.ingest(w, 'play');
    expect(activeLoops).toBe(1);

    // Calling again while still moving keeps only 1 loop
    sfx.ingest(w, 'play');
    expect(activeLoops).toBe(1);
    expect(loopCount).toBe(1);

    // Car stops -> loop stops immediately
    w.elevators[1].vy = 0;
    sfx.ingest(w, 'play');
    expect(activeLoops).toBe(0);

    // Moving again, then player dies -> loop stops immediately
    w.elevators[1].vy = 1.0;
    sfx.ingest(w, 'play');
    expect(activeLoops).toBe(1);
    w.player.state = 'dead';
    sfx.ingest(w, 'play');
    expect(activeLoops).toBe(0);

    // Moving again, then scene changes / background -> loop stops immediately
    w.player.state = 'ride';
    sfx.ingest(w, 'play');
    expect(activeLoops).toBe(1);
    sfx.onVisibilityChange(true);
    expect(activeLoops).toBe(0);
    sfx.onVisibilityChange(false);
    expect(activeLoops).toBe(1);
    sfx.ingest(w, 'clear');
    expect(activeLoops).toBe(0);
  })().finally(() => { globalThis.fetch = origFetch; });
});

test('자동/적 엘리베이터는 무음이고, 주인공이 호출한 차가 도착해 열릴 때만 elev_stop 재생', () => {
  const played = [];
  const sfx = createSfx({ onPlay: (n) => played.push(n) });
  const w = makeFakeWorld({
    elevators: [
      { shaftId: 'auto1', kind: 'auto', vy: 1.0, doors: 'closed', rider: null },
      { shaftId: 'man1', kind: 'manual', vy: 0, doors: 'closed', rider: null },
    ],
    player: { state: 'idle', ridingShaft: null, animPhase: 0, armorT: 0 },
  });
  sfx.ingest(w, 'play');

  // Auto elevator stops and opens -> NO elevator sounds
  w.elevators[0] = { shaftId: 'auto1', kind: 'auto', vy: 0, doors: 'opening', rider: null };
  sfx.ingest(w, 'play');
  expect(played).toEqual([]);

  // Player calls man1 -> call_ok is no longer used
  w.events = [{ type: 'call', shaftId: 'man1', floor: 0 }];
  w.elevators[1] = { shaftId: 'man1', kind: 'manual', vy: -1.5, doors: 'closed', rider: null };
  sfx.ingest(w, 'play');
  expect(played).toEqual([]);

  // man1 arrives and opens -> elev_stop once
  w.events = [];
  w.elevators[1] = { shaftId: 'man1', kind: 'manual', vy: 0, doors: 'opening', rider: null };
  sfx.ingest(w, 'play');
  expect(played).toEqual(['elev_stop']);
  played.length = 0;

  // Subsequent ticks while opening -> no repeat
  sfx.ingest(w, 'play');
  expect(played).toEqual([]);
});

test('음소거 설정 토글 및 백그라운드 전환 시 AudioContext/루프가 제어된다', () => {
  let s = { ...DEFAULT_SETTINGS };
  expect(s.muted).toBe(false);
  s = applySettingsAction(s, 'muteToggle');
  expect(s.muted).toBe(true);

  let suspended = 0, resumed = 0;
  const fakeCtx = () => {
    const obj = {
      state: 'running',
      destination: {},
      createGain: () => ({ gain: { value: 1 }, connect() {} }),
      createBufferSource: () => ({ connect() {}, start() {}, stop() {}, disconnect() {} }),
      suspend: () => { suspended += 1; obj.state = 'suspended'; return Promise.resolve(); },
      resume: () => { resumed += 1; obj.state = 'running'; return Promise.resolve(); },
    };
    return obj;
  };
  const sfx = createSfx({ createAudioCtx: fakeCtx });
  sfx.unlock();
  sfx.onVisibilityChange(true);
  expect(suspended).toBe(1);
  sfx.onVisibilityChange(false);
  expect(resumed).toBe(1);
});
