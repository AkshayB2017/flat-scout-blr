// Checks what the comparison table highlights and how each flat is described.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const S = require('../public/scoring.js'), data = require('../data/blr.json'), roads = require('../data/roads.json');
let C;
test.before(async () => { C = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(path.join(__dirname, '../public/js/compare.js'), 'utf8'))); });

const area = name => { const a = data.areas.find(x => x[2] === name); return { name, lat: a[0], lon: a[1] }; }, key = p => p.lat.toFixed(5) + ',' + p.lon.toFixed(5);
const places = [{ ...area('Bellanduru'), label: 'Work: Bellandur', max: 45, kind: 'work' }, { ...area('Jayanagar'), label: 'Friend: Jayanagar', max: 60, kind: 'friend' }];
const weights = { metro: 2, bus: 1, food: 3, cafe: 2, grocery: 1, shopping: 2, nightlife: 2, gym: 1, park: 0, health: 1, school: 0 };
const score = (names, extra) => names.map((n, i) => { const f = area(n); return { f, i, ...S.scoreFlat(data, f, { walk: 15, mode: 'car', places, weights }, places.map(p => roads.metres[roads.from.indexOf(key(f))][roads.to.indexOf(key(p))] / 1000), extra?.[n]) }; });
const named = (rows, n) => rows.find(r => (r.item.key || r.item.kind) === n);

test('the example shows only what differs, with the right winners', () => {
  const rows = C.rows(score(['HSR Layout', 'Indiranagar', 'Marathahalli']));
  assert.deepEqual(rows.filter(r => !r.strong).map(r => r.item.key || r.item.kind).sort(), ['cafe', 'friend', 'metro', 'work']);
  assert.deepEqual(named(rows, 'work').cells.map(c => c.best), [true, false, true]);
  assert.deepEqual(named(rows, 'metro').cells.map(c => [c.text, c.best, c.bad]), [['22 min', false, false], ['10 min', true, false], ['50 min', false, true]]);
  assert.deepEqual(named(rows, 'cafe').cells.map(c => c.best), [false, true, false]);
  assert.equal(named(rows, 'friend').cells[2].note, 'over limit');
});

test('each flat gets its main strength and weakness', () => {
  const r = score(['HSR Layout', 'Indiranagar', 'Marathahalli']);
  assert.deepEqual(r.map(x => C.strength(x, r)), ['Work and friend’s place both close', 'Metro is a 10 min walk', 'Work is close, 24 min']);
  assert.deepEqual(r.map(C.weakness), ['Metro is a 22 min walk', 'Work is borderline, 46 min', 'No metro in walking range']);
});

test('a need where every flat is weak stays visible, with no winner', () => {
  const row = named(C.rows(score(['Hebbal', 'Hennur'])), 'metro');
  assert.equal(row.strong, false);
  assert.ok(row.cells.every(c => c.bad && !c.best));
});

test('one flat alone is never marked best', () => assert.ok(C.rows(score(['HSR Layout'])).every(r => !r.cells[0].best)));

test('bigger Ola counts do not win against OpenStreetMap counts', () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ name: 'Cafe ' + i, m: 100 }));
  const row = named(C.rows(score(['HSR Layout', 'Hebbal'], { Hebbal: { cafe: many } })), 'cafe');
  assert.equal(row.cells[1].text, '50+');
  assert.equal(row.cells[1].note, 'Ola Maps');
  assert.ok(row.cells.every(c => !c.best));
});

test('pins get letters, numbered when they clash', () => {
  assert.deepEqual(C.letters(['HSR Layout', 'Indiranagar', 'Hebbal', 'Pin near Koramangala']), ['H1', 'I', 'H2', 'K']);
  assert.deepEqual(C.letters(['<b>', '!!', 'ಹೆಬ್ಬಾಳ']), ['B', '?', 'ಹ']);
});
