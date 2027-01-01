// The answer at the top of the results: verdict, a summary of each flat, the comparison table, and the bar on phones.
import { $, esc, OLA_CREDIT } from './helpers.js';
import { st, app } from './state.js';
import { dot } from './flats.js';
import { icon } from './icons.js';
import { rows, strength, weakness, placeName } from './compare.js';
import { openCard } from './cards.js';

// Shows a message in place of results.
export function showMessage(text) {
  $('verdict').textContent = text;
  for (const id of ['why', 'summaries', 'compare', 'cards']) $(id).innerHTML = '';
  drawBar();
}

// results: best first. Each has f (the flat), i (its place in the list), score, parts, trips and fails.
export function drawAnswer(results) {
  const [best, second] = results;
  $('verdict').textContent = verdict(best, second);
  $('why').textContent = second ? reason(best, second) : '';
  $('summaries').innerHTML = results.map((r, n) => summary(r, n, results)).join('');
  $('compare').className = results.length > 3 ? 'four' : '';
  $('compare').innerHTML = table(results);
  drawBar();
}

const isTie = (best, second) => second && !best.fails.length && !second.fails.length && best.score - second.score < 5;

function verdict(best, second) {
  const name = best.f.name;
  if (best.fails.length) return second ? `None of these meets everything you need. ${name} comes closest.` : `${name} misses something you need.`;
  if (isTie(best, second)) return `${name} and ${second.f.name} are close to a tie.`;
  return `${name} fits you best${second ? ' of these' : ''}.`;
}

// The biggest differences between the top two.
function reason(best, second) {
  const all = r => [...r.parts, ...r.trips], other = all(second), name = x => x.key ? x.label.toLowerCase() : `the trip to ${placeName(x.label)}`;
  const gaps = all(best).map((x, i) => ({ x, gap: x.score - other[i].score })).sort((a, b) => b.gap - a.gap);
  const up = gaps[0], down = gaps[gaps.length - 1];
  return (up.gap > 7 ? `${best.f.name} beats ${second.f.name} most on ${name(up.x)}. ` : '')
    + (down.gap < -7 ? `${second.f.name} is better for ${name(down.x)}.` : '');
}

// What to know about one flat: what it fails or its weakest point, and what it does best.
export function points(r, results) {
  const good = strength(r, results), weak = weakness(r);
  const line = (name, text, more = '') => `<span class="point ${more}">${icon(name)}<span>${esc(text)}</span></span>`;
  return (good ? line('ok', good) : '')
    + (r.fails.length ? r.fails.map(x => line('warn', x, 'fail')).join('') : weak ? line('warn', weak) : line('ok', 'No weak points on your list'));
}

const summary = (r, n, results) => `<button class="s ${n ? '' : 'top'}" data-open="${r.i}">
  <span class="head">${dot(r.i)}<b>${esc(r.f.name)}</b><span class="score" title="Score out of 100">${r.score}</span></span>${points(r, results)}</button>`;

const rowName = x => x.key ? (x.key === 'metro' ? 'Metro walk' : esc(x.label)) : esc(placeName(x.label));
const tableRow = ({ item, cells }) => `<tr><th scope="row">${icon(item.key || item.kind)} ${rowName(item)}</th>${cells.map(c =>
  `<td class="${c.best ? 'best' : c.bad ? 'bad' : ''}">${c.text}${c.note ? `<small>${c.note}</small>` : ''}</td>`).join('')}</tr>`;

function table(results) {
  const all = rows(results), differ = all.filter(r => !r.strong), strong = all.filter(r => r.strong), several = results.length > 1;
  const head = `<thead><tr><td></td>${results.map(r => `<th scope="col">${dot(r.i)}${esc(r.f.name)}</th>`).join('')}</tr></thead>`;
  const scores = `<tr class="scores"><th scope="row">Score</th>${results.map(r => `<td>${r.score}</td>`).join('')}</tr>`;
  const thin = results.filter(r => r.thin).map(r => `<p class="note">${esc(r.f.name)}: ${r.ola
    ? `OpenStreetMap has only ${r.mapped} places within 1 km, so counts marked Ola Maps use its places instead. Ola lists more, so this score may run high next to others.`
    : `only ${r.mapped} places are mapped within 1 km, so this score may be too low. Check in person.`}</p>`).join('');
  return `<h2>${several ? 'Where they differ' : 'What stands out'}</h2>
    <p class="h">Trips are rush-hour estimates. Metro is the walk to the nearest station. Other rows count places in walking range.</p>
    <table>${head}<tbody>${scores}${differ.map(tableRow).join('')}</tbody></table>
    ${strong.length ? `<details class="strong"><summary><span>${several ? 'All strong' : 'Strong'}: ${strong.map(r => r.item.key ? r.item.label.toLowerCase() : 'trip to ' + esc(placeName(r.item.label))).join(', ')}</span></summary>
      <table>${head}<tbody>${strong.map(tableRow).join('')}</tbody></table></details>` : ''}
    ${thin}${results.some(r => r.ola) ? `<p class="h" style="margin-top:8px">Some counts from ${OLA_CREDIT}.</p>` : ''}`;
}

// The bar at the bottom of phones. Above the results it shows the winner; within them it leads back to the form.
let inResults = false;

export function drawBar() {
  const bar = $('jump'), best = app.results?.[0];
  bar.hidden = !st.flats.length;
  if (bar.hidden) return;
  if (inResults) bar.innerHTML = `${icon('up')}<span class="grow">Change flats or needs</span>`;
  else if (document.body.classList.contains('blind')) bar.innerHTML = `<span class="grow">Answer the test questions</span>${icon('down')}`;
  else if (best) bar.innerHTML = `${dot(best.i)}<span class="grow">${esc(best.f.name)} ${best.fails.length ? 'comes closest' : isTie(best, app.results[1]) ? 'is just ahead' : 'fits best'}</span><span class="score">${best.score}</span>${icon('down')}`;
  else bar.innerHTML = `<span class="grow">See results</span>${icon('down')}`;
}

export function connectResults() {
  $('summaries').onclick = e => { const b = e.target.closest('[data-open]'); if (b) openCard(+b.dataset.open); };
  $('jump').onclick = () => $(inResults ? 'form' : 'out').scrollIntoView();
  new IntersectionObserver(([e]) => { inResults = e.isIntersecting; drawBar(); }, { rootMargin: '0px 0px -50% 0px' }).observe($('out'));
}
