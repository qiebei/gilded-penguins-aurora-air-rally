// Keyboard, mouse and touch. Keys are tracked as held codes; one-shot presses (pause, mute,
// restart, menu picks) are queued for main.js. Holding the pointer steers like a joystick:
// its offset from the screen centre sets bank and climb.

export function createInput(canvas) {
  const held = new Set();
  const presses = [];
  const pointer = { down: false, x: 0, y: 0, moved: false };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) presses.push(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * canvas.width;
    pointer.y = ((e.clientY - r.top) / r.height) * canvas.height;
  };
  canvas.addEventListener('pointerdown', (e) => {
    pos(e);
    pointer.down = true;
    pointer.moved = true;
    presses.push('Pointer');
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => { pos(e); pointer.moved = true; });
  const up = () => { pointer.down = false; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  const any = (...codes) => codes.some((c) => held.has(c));

  return {
    pointer,
    takePresses() { return presses.splice(0, presses.length); },
    /** Flight controls from keys plus the pointer joystick. */
    flight() {
      let steerX = (any('ArrowRight', 'KeyD') ? 1 : 0) - (any('ArrowLeft', 'KeyA') ? 1 : 0);
      let steerY = (any('ArrowUp', 'KeyW') ? 1 : 0) - (any('ArrowDown', 'KeyS') ? 1 : 0);
      if (pointer.down) {
        const w = canvas.width;
        const h = canvas.height;
        const px = (pointer.x - w / 2) / (w * 0.22);
        const py = -(pointer.y - h * 0.55) / (h * 0.25);
        steerX = Math.max(-1, Math.min(1, steerX + px));
        steerY = Math.max(-1, Math.min(1, steerY + py));
      }
      return {
        steerX,
        steerY,
        boost: any('ShiftLeft', 'ShiftRight', 'Space'),
        brake: any('ControlLeft', 'ControlRight', 'KeyB'),
      };
    },
  };
}
