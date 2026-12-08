// Sunset Strikers — keyboard and mouse state, kept in one place.
// The game reads this each frame; nothing else touches the DOM events.
export const keys = new Set();
export const mouse = { x: 0, y: 0, down: false, clicked: false, moved: false };

// Keys that scroll the page if we do not stop them.
const HANDLED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
  'w', 'a', 's', 'd', 'W', 'A', 'S', 'D',
]);

let canvas = null;

export function bindInput(canvasEl) {
  canvas = canvasEl;
  window.addEventListener('keydown', (e) => {
    if (HANDLED.has(e.key)) e.preventDefault();
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!e.repeat) {
      keys.add(key);
      noteKeyPress(key);
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });
  window.addEventListener('blur', () => keys.clear());

  canvasEl.addEventListener('mousemove', (e) => {
    const rect = canvasEl.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * canvasEl.width;
    mouse.y = ((e.clientY - rect.top) / rect.height) * canvasEl.height;
    mouse.moved = true;
  });
  canvasEl.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      mouse.down = true;
      mouse.clicked = true;
    }
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  // A click is consumed once per frame by whoever handles it.
  canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** True on the single frame the key went down (edge trigger). */
const pressedThisFrame = new Set();
export function noteKeyPress(key) {
  pressedThisFrame.add(key);
}

export function wasPressed(key) {
  return pressedThisFrame.has(key);
}

export function endFrameInput() {
  pressedThisFrame.clear();
  mouse.clicked = false;
}

/** Movement vector from WASD or the arrow keys, normalised. */
export function moveVector() {
  let x = 0;
  let y = 0;
  if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('d') || keys.has('ArrowRight')) x += 1;
  if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('s') || keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.hypot(x, y);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

export function isSprinting() {
  return keys.has('Shift');
}

export function canvasEl() {
  return canvas;
}
