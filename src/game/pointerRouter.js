// Routes pointer events: during play a new touch goes to the button pad; in menus a new touch
// is a menu tap. Releases (up / cancel / lost capture) and moves always reach the pad, so a
// finger lifted after the scene changed can never leave a button stuck on.
export function createPointerRouter({ scenes, touch, onMenuDown }) {
  return (type, id, x, y) => {
    if (type === 'down') {
      if (scenes.current === 'play') touch.onPointer('down', id, x, y);
      else onMenuDown(x, y);
      return;
    }
    touch.onPointer(type, id, x, y);   // move: only for pointers the pad already holds; up/cancel: release
  };
}
