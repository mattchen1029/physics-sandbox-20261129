// Keyboard and pointer input. Held keys give one-shot actions as bit flags; the pointer
// reports field coordinates (the 1280x480 playfield scaled to the window, centred).
import { FIELD, GRID } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_CLEAR = 4;
export const ACTION_GRID = 8;
export const ACTION_HELP = 16;
export const ACTION_CART = 32;
export const ACTION_WIND = 64;
export const ACTION_MATERIAL = 128;
export const ACTION_BALL = 256;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas, onToolKey) {
  let actions = 0;
  let pointer = { x: 0, y: 0, down: false, shift: false };
  let dragging = false;

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (clientX - rect.left - ox) / scale,
      y: (clientY - rect.top - oy) / scale,
    };
  }

  function snap(pos) {
    if (pointer.shift) return { x: pos.x, y: pos.y };
    return { x: Math.round(pos.x / GRID) * GRID, y: Math.round(pos.y / GRID) * GRID };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (event.code === 'KeyC') actions |= ACTION_CLEAR;
    else if (event.code === 'KeyG') actions |= ACTION_GRID;
    else if (event.code === 'KeyH') actions |= ACTION_HELP;
    else if (event.code === 'KeyR') actions |= ACTION_CART;
    else if (event.code === 'KeyW') actions |= ACTION_WIND;
    else if (event.code === 'KeyM') actions |= ACTION_MATERIAL;
    else if (event.code === 'KeyB') actions |= ACTION_BALL;
    else if (/^Digit[1-8]$/.test(event.code)) onToolKey(Number(event.code.slice(5)) - 1);
    else return;
    event.preventDefault();
  });

  canvas.addEventListener('pointerdown', (event) => {
    const pos = toField(event.clientX, event.clientY);
    pointer = { x: pos.x, y: pos.y, down: true, shift: event.shiftKey };
    dragging = true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    const pos = toField(event.clientX, event.clientY);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.shift = event.shiftKey;
  });
  canvas.addEventListener('pointerup', () => {
    pointer.down = false;
    dragging = false;
  });
  canvas.addEventListener('pointercancel', () => {
    pointer.down = false;
    dragging = false;
  });
  window.addEventListener('blur', () => {
    pointer.down = false;
    dragging = false;
  });

  return {
    pointer,
    isDragging() { return dragging; },
    snap,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
