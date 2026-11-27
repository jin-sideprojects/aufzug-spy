import { test, expect, describe } from 'vitest';
import { createPause } from '../../src/game/pause.js';
import { createPointerRouter } from '../../src/game/pointerRouter.js';
import { createScenes } from '../../src/game/scenes.js';
import { PAUSE_BUTTON, PAUSE_LAYOUT } from '../../src/render/ui.js';

const mid = (r) => [r.x + r.w / 2, r.y + r.h / 2];
function setup() {
  const log = [];
  const pause = createPause({ onPause: () => log.push('pause'), onResume: () => log.push('resume'), onRestart: () => log.push('restart'), onTitle: () => log.push('title') });
  return { pause, log };
}

describe('게임 중 일시정지 메뉴', () => {
  test('일시정지 버튼을 누르면 멈추고, 재개를 누르면 이어서', () => {
    const { pause, log } = setup();
    expect(pause.paused).toBe(false);
    expect(pause.down(PAUSE_BUTTON.x, PAUSE_BUTTON.y)).toBe(true);
    expect(pause.paused).toBe(true);
    expect(pause.down(...mid(PAUSE_LAYOUT.buttons.resume))).toBe(true);
    expect(pause.paused).toBe(false);
    expect(log).toEqual(['pause', 'resume']);
  });

  test('다시 시작 / 로비(타이틀)로', () => {
    const a = setup(); a.pause.pause(); a.pause.down(...mid(PAUSE_LAYOUT.buttons.restart));
    expect(a.pause.paused).toBe(false); expect(a.log).toEqual(['pause', 'restart']);
    const b = setup(); b.pause.pause(); b.pause.down(...mid(PAUSE_LAYOUT.buttons.title));
    expect(b.pause.paused).toBe(false); expect(b.log).toEqual(['pause', 'title']);
  });

  test('멈춰 있는 동안 다른 곳을 눌러도 메뉴가 먹고(패드로 안 감), 멈추지 않았으면 패드로 간다', () => {
    const { pause } = setup();
    expect(pause.down(100, 1700)).toBe(false);                      // a pad button while playing
    pause.pause();
    expect(pause.down(100, 1700)).toBe(true);
    expect(pause.paused).toBe(true);
  });

  test('키보드: Esc나 P로 멈춤/재개, 앱이 뒤로 가면 멈춘 채로 돌아온다', () => {
    const { pause } = setup();
    pause.key('KeyP'); expect(pause.paused).toBe(true);
    pause.key('Escape'); expect(pause.paused).toBe(false);
    pause.key('KeyX'); expect(pause.paused).toBe(false);
    pause.onHidden(); expect(pause.paused).toBe(true);
  });

  test('포인터 라우터: 플레이 중 일시정지 버튼은 패드가 아니라 메뉴로', () => {
    const scenes = createScenes(); scenes.go('play');
    const pad = []; const touch = { onPointer: (...a) => pad.push(a) };
    const { pause } = setup();
    const route = createPointerRouter({ scenes, touch, onMenuDown: () => {}, pause });
    route('down', 1, PAUSE_BUTTON.x, PAUSE_BUTTON.y);
    expect(pause.paused).toBe(true);
    expect(pad.length).toBe(0);
    pause.resume();
    route('down', 2, 120, 1690);
    expect(pad.length).toBe(1);
  });

  test('장면: 플레이 중에 타이틀(로비)로 나갈 수 있다', () => {
    const s = createScenes(); s.go('play'); s.go('title'); expect(s.current).toBe('title');
  });
});
