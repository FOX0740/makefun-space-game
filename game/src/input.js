// Keyboard and mouse, read once per frame into a plain object the game
// steps with. Edge-triggered actions (scan, land, pause) report as "pressed"
// for exactly one step, so holding a key never scans twice.
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    thrust: false,
    // Edge-triggered: true for one step after the key goes down.
    scanPressed: false,
    landPressed: false,
    pausePressed: false,
    helpPressed: false,
    confirmPressed: false,
    // Mouse in screen pixels; clickWorld is set for one step when clicked.
    mouseX: 0,
    mouseY: 0,
    clickWorld: null,
    _keys: new Set(),
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

const EDGE_KEYS = {
  Space: 'scanPressed',
  KeyE: 'landPressed',
  KeyP: 'pausePressed',
  Escape: 'pausePressed',
  KeyH: 'helpPressed',
  Enter: 'confirmPressed',
};

/** Wire the listeners onto a canvas. Call once at boot. */
export function attachInput(input, canvas, toWorld) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const held = KEYMAP[event.code];
    if (held) {
      input[held] = true;
      input._keys.add(event.code);
      event.preventDefault();
      return;
    }
    const edge = EDGE_KEYS[event.code];
    if (edge) {
      input[edge] = true;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const held = KEYMAP[event.code];
    if (!held) return;
    input._keys.delete(event.code);
    // Release only when no other key still holds this direction.
    const stillHeld = [...input._keys].some((code) => KEYMAP[code] === held);
    input[held] = stillHeld;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.clickWorld = toWorld(x, y);
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input._keys.clear();
  });
}

/** The held keys as the ship step understands them. */
export function heldInput(input) {
  return {
    thrust: input.up || input.thrust,
    left: input.left,
    right: input.right,
  };
}

/** Clear every edge-triggered flag after a step has read them. */
export function clearEdges(input) {
  input.scanPressed = false;
  input.landPressed = false;
  input.pausePressed = false;
  input.helpPressed = false;
  input.confirmPressed = false;
  input.clickWorld = null;
}
