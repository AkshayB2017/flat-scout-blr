// The full details of each flat, closed until opened.
import { $, esc, OLA_CREDIT } from './helpers.js';
import { st, app, save } from './state.js';
import { id } from './location.js';
import { exampleTrip } from './config.js';
import { dot } from './flats.js';
import { icon } from './icons.js';
import { placeNames } from './api.js';
import { addNames } from './places.js';
import { STRONG, WEAK, count, overLimit, placeName } from './compare.js';

const open = new Set(); // flats whose details are open, so a redraw keeps them open

export function drawCards(results, points) {
  $('cards').innerHTML = results.map(r => card(r, points(r, results))).join('');
  if ($('cards').querySelector('.c[open]')) fillNames();
}

// Place names are a separate file, loaded the first time someone opens a flat.
let loading;
async function fillNames() {
  if (app.data.named) return;
  let failed = false;
  try { await (loading ||= placeNames().then(names => addNames(app.data, names))); } catch { failed = true; loading = null; } // the next flat opened tries again
  for (const el of $('cards').querySelectorAll('[data-list]')) {
    const [i, k] = el.dataset.list.split(','), r = app.results?.find(x => x.i === +i), p = r?.parts.find(x => x.key === k);
    if (!p || p.ola) continue;
    if (!failed) p.top = window.Scoring.topPlaces(app.data, k, r.f);
    el.innerHTML = listText(p);
  }
}

// Opens one flat's details and scrolls to them.
export function openCard(i) {
  const el = $('cards').querySelector(`[data-card="${i}"]`);
  if (!el || document.body.classList.contains('blind')) return;
  el.open = true;
  el.scrollIntoView();
  el.querySelector('summary').focus({ preventScroll: true });
}

function card(r, points) {
  const needs = r.parts.slice().sort((a, b) => b.weight - a.weight);
  return `<details class="c" data-card="${r.i}" data-id="${id(r.f)}" ${open.has(id(r.f)) ? 'open' : ''}>
    <summary>${dot(r.i)}<h3>${esc(r.f.name)}</h3><span class="score" title="Score out of 100">${r.score}</span></summary>
    ${points}
    <div class="items">${r.trips.map(t => trip(r, t)).join('')}${needs.filter(p => p.score < STRONG).map(p => need(p, r.i)).join('')}${needs.filter(p => p.score >= STRONG).map(p => need(p, r.i)).join('')}</div>
    ${app.olaOn ? `<div class="olap"><button class="b2" data-ola="${r.i}">Show nearby places from Ola Maps</button></div>` : ''}
    ${opinion(r.f)}
  </details>`;
}

const directions = (from, to, mode, text) => `<a class="b2" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}&travelmode=${mode}">${text}</a>`;

function trip(r, t) {
  const limit = overLimit(t) ? `, over your ${t.max} min limit` : t.border ? `, borderline for your ${t.max} min limit` : '';
  return `<div class="p"><b>${icon(t.kind)} ${t.kind === 'work' ? 'Work' : 'Friend'}, ${esc(placeName(t.label))}</b>
    <div class="val"><span>Rush hour (estimate)</span><span class="${overLimit(t) ? 'bad' : ''}">~${t.min} min</span></div>
    ${app.olaOn ? `<div class="val"><span>Right now (${OLA_CREDIT})</span>${exampleTrip(r.f, st.places[t.i]) ? '<span>Not checked for examples</span>' : `<span data-trip="${r.i},${t.i}">Checking</span>`}</div>` : ''}
    <small>${t.road.toFixed(1)} km ${t.estimated ? '(rough, routing was unavailable)' : 'by road'}${limit}.${t.metro ? ` Metro possible: ${esc(t.metro.board.name)} to ${esc(t.metro.alight.name)}.` : ''}</small>
    ${app.olaOn ? '<small data-checked></small>' : ''}
    <div class="links">${directions(r.f, t, 'driving', 'Live traffic')}${t.metro ? directions(r.f, t, 'transit', 'Transit route') : ''}</div></div>`;
}

const walk = x => Math.max(1, Math.round(x.min)) + ' min walk';
const listText = p => (p.top.length ? p.top.map(x => `${esc(x.name)}, ${walk(x)}`).join('<br>')
  : p.nearest ? `Nearest is about ${walk(p.nearest)}` : 'None mapped nearby') + (p.ola ? `<br>From ${OLA_CREDIT}` : '');

// Strong needs start closed, so the ones to think about stand out.
function need(p, i) {
  const strong = p.score >= STRONG;
  const title = `<b>${icon(p.key)} ${p.label}${p.must ? ' (must)' : ''}</b>`, total = `${count(p)} in ${Math.round(p.limit)} min`;
  const list = `<small data-list="${i},${p.key}">${listText(p)}</small>`;
  return strong ? `<details class="p"><summary>${title}<span>${total}</span></summary>${list}</details>`
    : `<div class="p"><div class="val">${title}<span class="${p.score < WEAK ? 'bad' : ''}">${total}</span></div>${list}</div>`;
}

function opinion(f) {
  const given = st.fb[id(f)] || {};
  const buttons = ['Yes', 'Maybe', 'No'].map(v => `<button class="b2" data-f="${id(f)}" data-v="${v}" aria-pressed="${given.v === v}">${v}</button>`).join('');
  return `<div class="fb"><p class="h">Would you live here?</p><div class="row">${buttons}</div>
    <input type="text" data-n="${id(f)}" value="${esc(given.n || '')}" placeholder="What did the score miss?" aria-label="What did the score miss for ${esc(f.name)}"></div>`;
}

export function connectCards() {
  // Remembers which flats are open. "toggle" does not bubble, so listen on the way down.
  $('cards').addEventListener('toggle', e => {
    const key = e.target.dataset.id;
    if (!key || !e.target.isConnected) return;
    open[e.target.open ? 'add' : 'delete'](key);
    if (e.target.open) fillNames();
  }, true);
  $('cards').onclick = e => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    (st.fb[b.dataset.f] ||= {}).v = b.dataset.v;
    save();
    for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
  };
  $('cards').oninput = e => {
    const k = e.target.dataset.n;
    if (k) { (st.fb[k] ||= {}).n = e.target.value; save(); }
  };
}
