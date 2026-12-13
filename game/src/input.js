// Pointer + keyboard input. Translates raw events into game-level callbacks
// in logical 1280x800 coordinates; main.js owns what each action means.

import { VIEW } from './render.js';

/** Convert a pointer event to logical view coordinates. */
export function toLogical(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
  const ox = (rect.width - VIEW.w * scale) / 2;
  const oy = (rect.height - VIEW.h * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

/** Logical point -> board tile, or null when outside the grid. */
export function tileFromPoint(p) {
  const tx = Math.floor((p.x - VIEW.bx) / VIEW.tile);
  const ty = Math.floor((p.y - VIEW.by) / VIEW.tile);
  return tx >= 0 && ty >= 0 && tx < 12 && ty < 9 ? { x: tx, y: ty } : null;
}

const CURSOR_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

/**
 * Wire listeners. handlers: onClick(point, tile), onHover(tile),
 * onCursor(dx, dy), onKey(code) for Tab/Enter/Escape/KeyE/Digit1/Digit2/
 * KeyH/KeyR/KeyM/Space.
 */
export function attachInput(canvas, handlers) {
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(canvas, event);
    handlers.onClick(p, tileFromPoint(p));
  });
  canvas.addEventListener('pointermove', (event) => {
    handlers.onHover(tileFromPoint(toLogical(canvas, event)));
  });
  window.addEventListener('keydown', (event) => {
    const move = CURSOR_KEYS[event.code];
    if (move) {
      handlers.onCursor(move[0], move[1]);
      event.preventDefault();
      return;
    }
    if (['Tab', 'Enter', 'Escape', 'Space', 'KeyE', 'Digit1', 'Digit2', 'KeyH', 'KeyR', 'KeyM'].includes(event.code)) {
      if (!event.repeat) handlers.onKey(event.code);
      event.preventDefault();
    }
  });
}
