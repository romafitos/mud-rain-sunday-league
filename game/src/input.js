// input.js — keyboard + mouse, remap table, touch fallback.
// One module owns all input so the game loop never touches DOM events.

import { INPUT } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered, consumed by the game loop
  const mouse = { x: 0, y: 0, clicked: false, down: false };

  function codeToAction(code) {
    for (const [action, codes] of Object.entries(INPUT.keys)) {
      if (codes.includes(code)) return action;
    }
    return null;
  }

  function onKeyDown(e) {
    const action = codeToAction(e.code);
    if (action) {
      e.preventDefault();
      if (!keys.has(action)) pressed.add(action);
      keys.add(action);
    }
  }
  function onKeyUp(e) {
    const action = codeToAction(e.code);
    if (action) keys.delete(action);
  }
  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  function onMouseMove(e) {
    const p = canvasPos(e);
    mouse.x = p.x; mouse.y = p.y;
  }
  function onMouseDown(e) {
    const p = canvasPos(e);
    mouse.x = p.x; mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
  }
  function onMouseUp() { mouse.down = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    keys, pressed, mouse,

    // Movement vector from held keys, normalised.
    moveVector() {
      let x = 0, y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },

    // Edge-triggered action: true once per key press, then cleared.
    wasPressed(action) {
      if (pressed.has(action)) { pressed.delete(action); return true; }
      return false;
    },

    // Mouse click: true once per click, then cleared.
    wasClicked() {
      if (mouse.clicked) { mouse.clicked = false; return true; }
      return false;
    },

    // Clear all edge state (call once per frame after the game reads it).
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },

    // Touch fallback: a tap on the canvas acts like a mouse click.
    enableTouch() {
      canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const t = e.touches[0];
        const p = canvasPos({ clientX: t.clientX, clientY: t.clientY });
        mouse.x = p.x; mouse.y = p.y;
        mouse.clicked = true;
      }, { passive: false });
    },
  };
}
