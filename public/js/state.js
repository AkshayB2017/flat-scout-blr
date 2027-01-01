// What the visitor has chosen, saved in their browser, plus what the page is showing now.
import { example } from './config.js';
const { CATS } = window.Scoring;

export const TEST = new URLSearchParams(location.search).has('test'); // ?test opens a user-test session
const KEY = TEST ? 'flatscout-test' : 'flatscout1';

function blank() {
  const empty = { ...example(), flats: [], places: [], example: false, t: {} };
  return TEST ? { ...empty, preset: '', weights: Object.fromEntries(Object.keys(CATS).map(k => [k, 0])) } : empty;
}

function load() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch {}
  const s = saved && saved.weights ? saved : TEST ? blank() : example();
  if (TEST) s.t ||= {};
  if (s.example) { // show the current example to returning visitors too, keeping any trip limits they changed
    s.flats = example().flats;
    for (const p of s.places) p.example = true;
  }
  return s;
}

// Saved choices: flats, places, weights, mode, walk, preset, fb (verdict on each flat) and t (test answers).
export let st = load();
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
export const restore = old => { st = old; }; // for Undo
export const startOver = () => { st = blank(); };
export const forget = () => { try { localStorage.removeItem(KEY); } catch {} startOver(); };

// Not saved: the places data, whether Ola is on, the latest results, and the number of the latest update.
export const app = { data: null, olaOn: false, results: null, run: 0 };

// Call update() after changing st. main.js sets what it does: save, redraw and rescore.
let onUpdate = () => {};
export const setUpdate = f => { onUpdate = f; };
export const update = () => onUpdate();
