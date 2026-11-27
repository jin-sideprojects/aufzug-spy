// In-game pause menu state (render: render/ui.js drawPauseButton / drawPauseOverlay).
// During play a tap on the pause button (or Esc / P, or the app going to the background) freezes
// the game; while paused every tap belongs to the menu: Resume, Restart, Lobby (title screen).
import { PAUSE_BUTTON, pauseHit } from '../render/ui.js';

export function createPause({ onPause, onResume, onRestart, onTitle } = {}) {
  let paused = false;
  const self = {
    get paused() { return paused; },
    pause() { if (!paused) { paused = true; onPause?.(); } },
    resume() { if (paused) { paused = false; onResume?.(); } },
    // a pointer-down during play; true when the pause UI takes it (it then never reaches the pad)
    down(x, y) {
      if (!paused) {
        if (Math.hypot(x - PAUSE_BUTTON.x, y - PAUSE_BUTTON.y) > PAUSE_BUTTON.r) return false;
        self.pause(); return true;
      }
      const a = pauseHit(x, y);
      if (a === 'resume') self.resume();
      else if (a === 'restart') { paused = false; onRestart?.(); }
      else if (a === 'title') { paused = false; onTitle?.(); }
      return true;
    },
    key(code) { if (code === 'Escape' || code === 'KeyP') (paused ? self.resume() : self.pause()); },
    onHidden() { self.pause(); },
    reset() { paused = false; },
  };
  return self;
}
