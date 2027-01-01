// A short message with an Undo button, shown after something is removed.
import { $, esc } from './helpers.js';
const SHOW_MS = 10000;
let timer;

export function hideToast() {
  clearTimeout(timer);
  $('toast').innerHTML = '';
}

export function offerUndo(text, undo) {
  clearTimeout(timer);
  $('toast').innerHTML = `<span>${esc(text)}</span><button>Undo</button>`;
  $('toast').querySelector('button').onclick = () => { hideToast(); undo(); };
  timer = setTimeout(hideToast, SHOW_MS);
}
