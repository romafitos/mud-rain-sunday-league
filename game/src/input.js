// input.js — keyboard + mouse, remap table, touch fallback.

import { INPUT } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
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
    moveVector() {
      let x = 0, y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    wasPressed(action) {
      if (pressed.has(action)) { pressed.delete(action); return true; }
      return false;
    },
    wasClicked() {
      if (mouse.clicked) { mouse.clicked = false; return true; }
      return false;
    },
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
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
