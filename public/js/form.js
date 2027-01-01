// The questionnaire: flats, places you go, how you travel, and what matters nearby.
import { LEVELS, PRESETS, MAX_FLATS, MAX_PLACES, TRIP_LIMITS, DEFAULT_LIMIT } from './config.js';
import { $, esc } from './helpers.js';
import { st, app, update, forget, restore } from './state.js';
import { dot } from './flats.js';
import { icon } from './icons.js';
import { placeName } from './compare.js';
import { offerUndo } from './toast.js';
import { coords, inTrialArea, nearName } from './location.js';
import { searchAddress } from './api.js';
const { CATS, MODES } = window.Scoring;

let kind = 'work'; // what the next place added will be
const error = text => `<p class="err">${esc(text)}</p>`;
const OUTSIDE = 'That is outside the Bengaluru area this trial covers.';

export function addFlat(f) {
  if (!inTrialArea(f.lat, f.lon)) return $('flats').innerHTML = error(OUTSIDE);
  if (st.flats.length >= MAX_FLATS) return $('flats').innerHTML = error(`Remove a flat first. The limit is ${MAX_FLATS}.`);
  st.example = false;
  st.flats.push(f);
  update();
}

function addPlace(p) {
  if (!inTrialArea(p.lat, p.lon)) return $('places').innerHTML = error(OUTSIDE);
  if (st.places.length >= MAX_PLACES) return $('places').innerHTML = error(`Remove a place first. The limit is ${MAX_PLACES}.`);
  st.example = false;
  st.places.push({ label: (kind === 'work' ? 'Work: ' : 'Friend: ') + p.name, lat: p.lat, lon: p.lon, max: DEFAULT_LIMIT[kind], kind });
  update();
}

// Such as "Must: eating out. Matters: metro, cafes."
function needsText() {
  const named = level => Object.entries(CATS).filter(([k]) => st.weights[k] === level).map(([, c]) => c.label.toLowerCase()).join(', ');
  return [3, 2, 1].map(l => named(l) && `${LEVELS[l]}: ${named(l)}.`).filter(Boolean).join(' ') || 'Nothing chosen yet.';
}

// Redraws the form from the saved choices.
export function drawForm() {
  $('exnote').textContent = st.example ? `These are examples. Remove them and add your own, up to ${MAX_FLATS}.` : `Up to ${MAX_FLATS} at a time.`;
  const remove = (i, name) => `<button class="x" data-i="${i}" aria-label="Remove ${esc(name)}">×</button>`;
  $('flatl').innerHTML = st.flats.map((f, i) => `<li class="it">${dot(i)}<span class="name">${esc(f.name)}</span>${remove(i, f.name)}</li>`).join('');
  $('placel').innerHTML = st.places.map((p, i) => {
    const limits = TRIP_LIMITS.map(m => `<option value="${m}" ${m === p.max ? 'selected' : ''}>${m} min max</option>`).join('');
    return `<li class="it">${icon(p.kind)}<span class="name">${esc(placeName(p.label))}</span><select data-i="${i}" aria-label="Longest trip to ${esc(p.label)}">${limits}</select>${remove(i, p.label)}</li>`;
  }).join('');
  $('presets').innerHTML = Object.keys(PRESETS).map(k => `<button class="b2" data-k="${k}" aria-pressed="${st.preset === k}">${k}</button>`).join('');
  $('needs').textContent = needsText();
  $('weights').innerHTML = Object.entries(CATS).map(([k, c]) => {
    const levels = LEVELS.map((l, i) => `<button data-k="${k}" data-v="${i}" aria-pressed="${st.weights[k] === i}">${l}</button>`).join('');
    return `<div class="w"><span>${c.label}</span><div class="seg" role="group" aria-label="${c.label}">${levels}</div></div>`;
  }).join('');
  $('mode').value = st.mode;
  $('walk').value = st.walk;
}

// Areas and work sites that match what is being typed, from the stored lists. Spaces do not matter: "ecoworld" finds "Eco World".
function localMatches(text) {
  const plain = s => s.toLowerCase().replace(/[\s.-]/g, ''), t = plain(text);
  if (!t) return [];
  const starts = a => plain(a[2]).startsWith(t), suburb = a => a[3] === 'suburb', office = a => a[3] === 'office';
  return [...app.data.areas, ...app.data.offices]
    .filter(a => plain(a[2]).includes(t) && inTrialArea(a[0], a[1]))
    .sort((a, b) => (starts(b) - starts(a)) || (suburb(b) - suburb(a)) || (office(a) - office(b)) || a[2].length - b[2].length)
    .slice(0, 5)
    .map(([lat, lon, name, detail]) => ({ name, lat, lon, detail }));
}

// Connects one search box: suggestions while typing, and a full search on Add or Enter.
function searchBox(inputId, buttonId, listId, add) {
  const input = $(inputId), box = $(listId);
  const clear = () => { input.value = ''; box.innerHTML = ''; };

  function show(list) {
    const credit = list[0]?.from ? `<p class="h">Results from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">${esc(list[0].from)}</a></p>` : '';
    box.innerHTML = list.map((x, i) => `<button data-i="${i}">${esc(x.name)} <small>${esc(x.detail || '')}</small></button>`).join('') + credit;
    box.onclick = e => {
      const b = e.target.closest('button');
      if (b) { clear(); add(list[b.dataset.i]); }
    };
  }

  async function search() {
    const text = input.value.trim();
    if (!text) return;
    const point = coords(text);
    if (point) { clear(); return add({ ...point, name: nearName(point) }); }
    if (/goo\.gl|maps\.app/.test(text)) return box.innerHTML = error('Short links hide the location. Open it in Google Maps, then paste the full address-bar link or the coordinates.');
    box.innerHTML = '<p class="h">Searching</p>';
    try {
      const found = await searchAddress(text);
      if (found.length) show(found);
      else box.innerHTML = error('No match in Bengaluru. Try the area name, or click the map.');
    } catch (e) { box.innerHTML = error(e.message); }
  }

  input.oninput = () => {
    const text = input.value.trim();
    if (app.data && text.length > 1 && !coords(text)) show(localMatches(text));
    else box.innerHTML = '';
  };
  input.onkeydown = e => { if (e.key === 'Enter') search(); };
  $(buttonId).onclick = search;
}

// Needs the places data, so main.js calls this once it has loaded.
export function connectSearch() {
  searchBox('flatq', 'flatb', 'flats', addFlat);
  searchBox('placeq', 'placeb', 'places', addPlace);
}

export function connectForm() {
  const removeFrom = list => e => {
    const b = e.target.closest('.x');
    if (!b) return;
    const i = +b.dataset.i, wasExample = st.example, [gone] = st[list].splice(i, 1);
    st.example = false;
    update();
    offerUndo(`${list === 'flats' ? gone.name : placeName(gone.label)} removed`, () => { st[list].splice(i, 0, gone); st.example = wasExample; update(); });
  };
  $('flatl').onclick = removeFrom('flats');
  $('placel').onclick = removeFrom('places');
  $('placel').onchange = e => { st.places[e.target.dataset.i].max = +e.target.value; update(); };

  const setKind = k => {
    kind = k;
    $('kwork').setAttribute('aria-pressed', k === 'work');
    $('kfriend').setAttribute('aria-pressed', k === 'friend');
  };
  $('kwork').onclick = () => setKind('work');
  $('kfriend').onclick = () => setKind('friend');

  $('mode').innerHTML = Object.entries(MODES).filter(([k]) => k !== 'metro').map(([k, m]) => `<option value="${k}">${m.label}</option>`).join('');
  $('mode').onchange = e => { st.mode = e.target.value; update(); };
  $('walk').onchange = e => { st.walk = +e.target.value; update(); };

  $('presets').onclick = e => {
    const k = e.target.dataset.k;
    if (k) { st.preset = k; st.weights = { ...PRESETS[k] }; update(); }
  };
  $('weights').onclick = e => {
    const { k, v } = e.target.dataset;
    if (!k) return;
    st.weights[k] = +v;
    st.preset = '';
    // The buttons are redrawn, so put the keyboard focus back.
    update().then(() => document.querySelector(`#weights [data-k=${k}][data-v="${v}"]`)?.focus());
  };
  $('reset').onclick = () => {
    const old = st;
    forget();
    update();
    offerUndo('Everything cleared', () => { restore(old); update(); });
  };
}
