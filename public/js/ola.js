// Ola Maps on the page. Travel times and the places button never change the score.
// Only placesForScore does, where OpenStreetMap has too few places.
// Answers are kept in this page's memory only, never saved.
import { $, esc, OLA_CREDIT } from './helpers.js';
import { st, app } from './state.js';
import { id } from './location.js';
import { exampleTrip } from './config.js';
import { olaArea, olaTrips, olaNearby } from './api.js';
const { CATS, OLA_CATS, THIN, mapped, missing } = window.Scoring;

// --- Places used in the score ---
const areaAnswers = new Map(); // flat + category -> promise of a list

export async function placesForScore(flat) {
  if (!app.olaOn || mapped(app.data, flat) >= THIN) return null;
  const key = c => id(flat) + c, cats = OLA_CATS.filter(c => st.weights[c]), need = cats.filter(c => !areaAnswers.has(key(c)));
  if (need.length) {
    const answer = olaArea(flat, need);
    for (const c of need) areaAnswers.set(key(c), answer.then(found => {
      if (!found[c]) areaAnswers.delete(key(c)); // failed, so ask again next time
      return found[c];
    }));
  }
  return Object.fromEntries(await Promise.all(cats.map(async c => [c, await areaAnswers.get(key(c))])));
}

// --- Travel times ---
const REUSE_MS = 15 * 60e3; // then asked again on the next change
const times = new Map(); // flat > place -> {wait} while asking, then {at, min} or {at: 0, err}
const pair = (flat, place) => id(flat) + '>' + id(place);

function held(flat, place) {
  if (exampleTrip(flat, place)) return true;
  const x = times.get(pair(flat, place));
  return x && (x.wait || Date.now() - x.at < REUSE_MS) ? x : null;
}

// Asks only for the pairs we do not already hold, and never for the example's own trips.
async function fetchTimes() {
  const need = missing(st.flats, st.places, held);
  if (!need.flats.length) return;
  let done;
  const wait = new Promise(r => done = r);
  const each = f => need.flats.forEach((a, i) => need.places.forEach((p, k) => f(pair(a, p), i, k)));
  each(key => times.set(key, { wait }));
  const { minutes, error } = await olaTrips(need.flats, need.places);
  each((key, i, k) => times.set(key, minutes ? { at: Date.now(), min: minutes[i]?.[k] ?? null } : { at: 0, err: error }));
  done();
}

const timeText = x => x.err ? esc(x.err) : x.min == null ? 'No route found' : x.min + ' min';

function checkedText(x) {
  if (x.err || x.min == null) return '';
  const d = new Date(x.at), h = d.getHours(), weekday = d.getDay() % 6;
  const peak = weekday && ((h >= 8 && h < 11) || (h >= 17 && h < 21));
  const clock = esc(d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }));
  return `Ola checked at ${clock}${peak ? '' : ', outside rush hour'}.`;
}

// Fills in the travel times on the cards, unless a newer update has started.
export async function showTimes(run) {
  fetchTimes();
  await Promise.all(st.flats.flatMap(f => st.places.map(p => times.get(pair(f, p))?.wait)));
  if (run !== app.run) return;
  for (const el of document.querySelectorAll('[data-trip]')) {
    const [f, p] = el.dataset.trip.split(',').map(Number), x = times.get(pair(st.flats[f], st.places[p]));
    if (!x || x.wait) continue;
    el.innerHTML = timeText(x);
    el.closest('.p').querySelector('[data-checked]').textContent = checkedText(x);
  }
}

// --- The "Show nearby places" button ---
const nearbyAnswers = new Map();
const NEAREST = ['bus', 'grocery', 'park']; // the server asks for popular places in the other categories

async function nearby(flat, cat) {
  const key = cat + id(flat);
  if (nearbyAnswers.has(key)) return { cat, list: nearbyAnswers.get(key) };
  const answer = await olaNearby(flat, cat);
  if (answer.list) nearbyAnswers.set(key, answer.list);
  return { cat, ...answer };
}

const distance = m => m == null ? '' : ', ' + (m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km');

function nearbyRow({ cat, list, error }) {
  const text = error ? esc(error) : list.length ? list.map(x => esc(x.name) + distance(x.m)).join('<br>') : 'None returned';
  return `<div class="p"><div class="val"><b>${CATS[cat].label}</b><span>${NEAREST.includes(cat) ? 'Nearest' : 'Popular'}</span></div><small>${text}</small></div>`;
}

export function connectOla() {
  $('cards').addEventListener('click', async e => {
    const b = e.target.closest('[data-ola]');
    if (!b) return;
    const flat = st.flats[b.dataset.ola], box = b.parentNode;
    const cats = Object.entries(st.weights).filter(([k, w]) => w && k !== 'metro').sort((x, y) => y[1] - x[1]).map(([k]) => k);
    b.disabled = true;
    b.textContent = 'Asking Ola Maps';
    const answers = await Promise.all(cats.map(c => nearby(flat, c)));
    box.innerHTML = `<p class="h" style="margin:0"><b>Nearby, from ${OLA_CREDIT}</b><br>Not part of the score. Some entries are mislabelled, so check before relying on one.</p>` + `<div class="items">${answers.map(nearbyRow).join('')}</div>`;
  });
}
