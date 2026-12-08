// Keyboard + mouse input. `pressed` holds edge-triggered keys for one frame.
export const keys = new Set();
export const pressed = new Set();
export const mouse = { x: 640, y: 360, clicked: false, down: false };

const PREVENT = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

export function attachInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
    if (PREVENT.includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => { mouse.down = true; mouse.clicked = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });
}

export function endFrame() { pressed.clear(); mouse.clicked = false; }

export function moveDir() {
  let x = 0, y = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
  if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

export function sprinting() { return keys.has('ShiftLeft') || keys.has('ShiftRight'); }
export function passPressed() { return pressed.has('KeyZ') || pressed.has('Space'); }
export function shootPressed() { return pressed.has('KeyX') || pressed.has('Enter') || mouse.clicked; }
export function anyKey() { return pressed.size > 0; }
