// Keyboard + mouse. Held keys are polled each frame; one-shot presses queue up for the game.
// Mouse: hold the button and move to steer (offset from screen centre banks/pitches her).
export const keys = new Set();
export const pressed = [];
export const mouse = { down: false, x: 0, y: 0, seen: false };

export function initInput(canvas) {
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.push(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', (e) => { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; });
  addEventListener('pointerup', () => { mouse.down = false; });
  addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; });
  canvas.addEventListener('wheel', (e) => { pressed.push(e.deltaY < 0 ? 'WheelUp' : 'WheelDown'); }, { passive: true });
}

const down = (...codes) => codes.some((c) => keys.has(c));

// Continuous flight input for this frame, keyboard first, mouse steering blended in.
export function flightInput(width, height) {
  let pitch = 0, roll = 0, throttleDelta = 0;
  if (down('ArrowUp', 'KeyW')) pitch -= 1;    // push: nose down
  if (down('ArrowDown', 'KeyS')) pitch += 1;  // pull: nose up
  if (down('ArrowLeft', 'KeyA')) roll -= 1;
  if (down('ArrowRight', 'KeyD')) roll += 1;
  if (down('ShiftLeft', 'ShiftRight', 'Equal')) throttleDelta += 1;
  if (down('ControlLeft', 'ControlRight', 'Minus')) throttleDelta -= 1;
  if (mouse.down) {
    const nx = (mouse.x / width - 0.5) * 2;
    const ny = (mouse.y / height - 0.5) * 2;
    if (Math.abs(nx) > 0.06) roll += Math.max(-1, Math.min(1, nx * 1.6));
    if (Math.abs(ny) > 0.06) pitch += Math.max(-1, Math.min(1, ny * 1.6));
  }
  return {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    throttleDelta,
    brake: down('KeyB', 'Space'),
  };
}

export function drainPressed() {
  const out = pressed.slice();
  pressed.length = 0;
  return out;
}
