// The results: the one-line verdict and a card for each flat.
import { $, esc, OLA_CREDIT } from './helpers.js';
import { st, app, save } from './state.js';
import { id } from './location.js';

// Shows a message in place of results.
export function showMessage(text) {
  $('verdict').textContent = text;
  $('why').textContent = '';
  $('cards').innerHTML = '';
}

// results: best first. Each has f (the flat), i (its number), score, parts, trips and fails.
export function drawResults(results) {
  const [best, second] = results;
  $('verdict').textContent = verdict(best, second);
  $('why').textContent = second ? compare(best, second) : '';
  $('cards').innerHTML = results.map(card).join('');
}

function verdict(best, second) {
  const name = best.f.name;
  if (best.fails.length) return second ? `None of these meets everything you need. ${name} comes closest.` : `${name} misses something you need.`;
  if (second && !second.fails.length && best.score - second.score < 5) return `${name} and ${second.f.name} are close to a tie.`;
  return `${name} fits you best${second ? ' of these' : ''}.`;
}

// The biggest differences between the top two.
function compare(best, second) {
  const items = r => [...r.parts, ...r.trips], other = items(second);
  const gaps = items(best).map((x, i) => ({ label: x.label, gap: x.score - other[i].score })).sort((a, b) => b.gap - a.gap);
  const up = gaps[0], down = gaps[gaps.length - 1];
  return (up.gap > 7 ? `Its biggest edge over ${second.f.name} is ${up.label}. ` : '')
    + (down.gap < -7 ? `${second.f.name} does better on ${down.label}.` : '');
}

function card(r) {
  return `<article class="c">
    <div><h3>${r.i + 1}. ${esc(r.f.name)}</h3><span class="sc" title="Score out of 100">${r.score}</span></div>
    ${r.fails.map(x => `<p class="fl">${esc(x)}</p>`).join('')}
    ${r.thin ? thinNote(r) : ''}
    ${r.trips.map(t => tripRow(r, t)).join('')}
    ${r.parts.slice().sort((a, b) => b.weight - a.weight).map(partRow).join('')}
    ${app.olaOn ? `<div class="olap"><button class="b2" data-ola="${r.i}">Show nearby places from Ola Maps</button></div>` : ''}
    ${opinion(r.f)}
  </article>`;
}

function thinNote(r) {
  return `<p class="warn">${r.ola
    ? `OpenStreetMap has only ${r.mapped} places within 1 km, so parts marked Ola Maps use its places instead. Ola lists more, so this score may run high next to others.`
    : `Only ${r.mapped} places are mapped within 1 km, so this score may be too low. Check in person.`}</p>`;
}

// One line of a card: a title, a value, a score bar and details.
const row = (title, value, score, details) => `<div class="p">
  <b><span>${title}</span><span>${value}</span></b>
  <div class="bar"><i class="${score < 40 ? 'lo' : ''}" style="width:${score}%"></i></div>${details}</div>`;

const directions = (from, to, mode, text) => `<a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}&travelmode=${mode}">${text}</a>`;

function tripRow(r, t) {
  const how = t.estimated ? '(rough, routing was unavailable)' : 'by road';
  const border = t.border ? `Borderline for your ${t.max} min limit. ` : '';
  const metro = t.metro ? `<br>Metro possible: ${esc(t.metro.board.name)} to ${esc(t.metro.alight.name)}. ${directions(r.f, t, 'transit', 'Transit route')}` : '';
  const details = `<small>${t.road.toFixed(1)} km ${how}, peak-hour estimate. ${border}${directions(r.f, t, 'driving', 'Live traffic')}${metro}</small>`;
  // ola.js fills this in once Ola answers.
  const ola = app.olaOn ? `<small class="ola" data-trip="${r.i},${t.i}">Checking Ola Maps</small>` : '';
  return row(esc(t.label), `~${t.min} min`, t.score, details + ola);
}

function partRow(p) {
  const walk = x => Math.max(1, Math.round(x.min)) + ' min walk';
  const places = p.top.length ? p.top.map(x => `${esc(x.name)}, ${walk(x)}`).join('<br>')
    : p.nearest ? `Nearest is about ${walk(p.nearest)}` : 'None mapped nearby';
  const more = p.ola && p.within >= 45 ? '+' : ''; // Ola stops at 50, so there may be more
  return row(p.label + (p.must ? ' (must)' : ''), `${p.within}${more} in ${Math.round(p.limit)} min`, p.score,
    `<small>${places}${p.ola ? `<br>From ${OLA_CREDIT}` : ''}</small>`);
}

function opinion(f) {
  const given = st.fb[id(f)] || {};
  const buttons = ['Yes', 'Maybe', 'No'].map(v => `<button class="b2" data-f="${id(f)}" data-v="${v}" aria-pressed="${given.v === v}">${v}</button>`).join('');
  return `<div class="fb"><p class="h">Would you live here?</p><div class="row">${buttons}</div>
    <input type="text" style="margin-top:8px" data-n="${id(f)}" value="${esc(given.n || '')}" placeholder="What did the score miss?" aria-label="What did the score miss for ${esc(f.name)}"></div>`;
}

// Saves the visitor's opinion of each flat.
export function connectCards() {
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
