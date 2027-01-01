// Works out what differs between flats, and each flat's main strength and weakness. No page code, so it is easy to test.
// "Result" below is what scoreFlat in ../scoring.js returns, plus f (the flat).
export const STRONG = 90, WEAK = 40; // scores out of 100 for one need

const NOUNS = { bus: 'bus stops', food: 'places to eat', cafe: 'cafes', grocery: 'grocery shops', shopping: 'shops', nightlife: 'bars and pubs', gym: 'gyms', park: 'parks', health: 'hospitals and pharmacies', school: 'schools' };
const minutes = x => Math.max(1, Math.round(x.min));
const isTrip = x => x.max !== undefined;
export const placeName = label => label.replace(/^(Work|Friend): /, '');

// Ola stops at 50 places, so there may be more.
export const count = p => p.within + (p.ola && p.within >= 45 ? '+' : '');
export const overLimit = t => t.min > t.max && !t.border;

// Trips first, then needs from most to least important. The order is the same for every flat.
export const items = r => [...r.trips, ...r.parts.slice().sort((a, b) => b.weight - a.weight)];

function cell(x) {
  if (isTrip(x)) return { text: x.min + ' min', note: overLimit(x) ? 'over limit' : x.border ? 'borderline' : '', bad: overLimit(x), rank: -x.min };
  if (x.key === 'metro') return { text: x.nearest ? minutes(x.nearest) + ' min' : 'None', note: '', bad: x.score < WEAK, rank: x.nearest ? -x.nearest.min : -Infinity };
  return { text: count(x), note: x.ola ? 'Ola Maps' : '', bad: x.score < WEAK, rank: x.score, count: x.within, ola: x.ola };
}

// One row per need: {item, cells, strong}. strong means every flat does well, so the page can fold it away.
export function rows(results) {
  const all = results.map(items);
  return all[0].map((item, n) => {
    const cells = all.map(list => cell(list[n]));
    const top = Math.max(...cells.map(c => c.rank));
    // Ola lists more places than OpenStreetMap, so never pick a winner by comparing their counts.
    const useCount = cells.every(c => c.count !== undefined && !c.ola);
    const most = Math.max(...cells.filter(c => c.rank === top).map(c => c.count ?? 0));
    for (const c of cells) c.best = !c.bad && c.rank === top && (!useCount || c.count === most);
    if (cells.every(c => c.best)) for (const c of cells) c.best = false; // a tie, or only one flat
    return { item, cells, strong: all.every(list => list[n].score >= STRONG) };
  });
}

function subject(t, trips) {
  const only = trips.filter(x => x.kind === t.kind).length === 1;
  return !only ? placeName(t.label) : t.kind === 'work' ? 'Work' : 'Friend\u2019s place';
}

function phrase(x, trips) {
  if (isTrip(x)) {
    const who = subject(x, trips);
    if (overLimit(x)) return `${who} is ${x.min} min away, over your limit`;
    if (x.border) return `${who} is borderline, ${x.min} min`;
    return x.score >= 80 ? `${who} is close, ${x.min} min` : `${who} is ${x.min} min away`;
  }
  if (x.key === 'metro') return x.within ? `Metro is a ${minutes(x.nearest)} min walk` : 'No metro in walking range';
  if (!x.within) return `No ${NOUNS[x.key]} in walking range`;
  return `${x.score < 80 ? 'Only ' : ''}${count(x)} ${NOUNS[x.key]} nearby`;
}

// The best thing about a flat next to the others, or '' if nothing stands out.
export function strength(r, results) {
  const trips = r.trips;
  if (trips.length > 1 && trips.every(t => t.score >= STRONG)) {
    if (trips.length > 2) return 'All your trips are short';
    const [a, b] = trips.map(t => subject(t, trips));
    return `${a} and ${b.replace('Friend', 'friend')} both close`;
  }
  const mine = items(r), others = results.filter(x => x !== r).map(items);
  const lead = n => others.length ? mine[n].score - others.reduce((sum, o) => sum + o[n].score, 0) / others.length : mine[n].score;
  const best = mine.map((x, n) => ({ x, lead: lead(n) })).filter(c => c.x.score >= 60).sort((a, b) => b.lead - a.lead)[0];
  return best ? phrase(best.x, trips) : '';
}

// The lowest-scoring need, or '' if nothing is weak.
export function weakness(r) {
  const worst = items(r).sort((a, b) => a.score - b.score)[0];
  return worst && worst.score < 80 ? phrase(worst, r.trips) : '';
}

// Letters for the pins and lists: H, I, M, or H1 and H2 when two flats share one.
export function letters(names) {
  const first = names.map(n => (n.replace(/^Pin (near )?/, '').match(/[\p{L}\p{N}]/u)?.[0] || '?').toUpperCase()), used = {};
  return first.map(l => first.filter(x => x === l).length > 1 ? l + (used[l] = (used[l] || 0) + 1) : l);
}
