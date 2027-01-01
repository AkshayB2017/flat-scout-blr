// Checks the files the page loads, the stored distances, and that the road server is asked only for what is missing.
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const S = require('../public/scoring.js'), { pack } = require('../scripts/build-page-data.js');
const at = (...p) => path.join(__dirname, '..', ...p), read = f => fs.readFileSync(at(f), 'utf8');
const text = read('data/blr.json'), data = JSON.parse(text), places = JSON.parse(read('public/places.json')), names = JSON.parse(read('public/names.json'));
const key = p => p.lat.toFixed(5) + ',' + p.lon.toFixed(5), point = a => ({ lat: a[0], lon: a[1] });
const area = name => point(data.areas.find(x => x[2] === name));
const ends = [...data.areas, ...data.offices].map(point), row = f => JSON.parse(read(`public/roads/${key(f)}.json`));
const HSR = area('HSR Layout'), BELLANDUR = area('Bellanduru'), JAYANAGAR = area('Jayanagar'), PIN = { lat: 12.9, lon: 77.6 }, PIN2 = { lat: 12.95, lon: 77.7 };
const load = source => import('data:text/javascript,' + encodeURIComponent(source));

let asked = [], broken = false, fake, app, P, R;
const URL_ = 'http://127.0.0.1:5198', get = async (from, to) => { const r = await fetch(`${URL_}/api/roads?from=${from.length}&pts=` + [...from, ...to].map(key).join(';')); return { status: r.status, body: await r.json() }; };
test.before(async () => {
  fake = http.createServer((q, s) => {
    asked.push(q.url);
    if (broken) { s.writeHead(500); return s.end(); }
    const u = new URL(q.url, 'http://x'), n = k => u.searchParams.get(k).split(';').length;
    s.end(JSON.stringify({ distances: Array.from({ length: n('sources') }, () => Array(n('destinations')).fill(5000)) }));
  }).listen(0, '127.0.0.1');
  await new Promise(r => fake.once('listening', r));
  app = spawn(process.execPath, [at('server.js')], { env: { ...process.env, PORT: 5198, OSRM_BASE: 'http://127.0.0.1:' + fake.address().port, OLA_MAPS_API_KEY: '' } });
  await new Promise((ok, no) => { app.stdout.once('data', ok); app.once('exit', no); });
  P = await load(read('public/js/places.js'));
  // The page's road lookup, with its calls pointed at the test server.
  globalThis.window = { Scoring: S };
  globalThis.testKey = key;
  globalThis.testStored = k => fetch(`${URL_}/roads/${k}.json`).then(r => r.ok ? r.json() : null);
  globalThis.testAsk = async (f, p) => { const r = await get(f, p); return r.status === 200 ? r.body : null; };
  R = await load(read('public/js/roads.js').replace(/^import .*location.*$/m, 'const id = testKey;').replace(/^import .*api.*$/m, 'const storedRoads = testStored, roadDistances = testAsk;'));
});
test.after(() => { app.kill(); fake.close(); });

test('the page files are up to date and unpack to the same places', () => {
  assert.deepEqual(pack(text), { places, names }, 'run scripts/build-page-data.js');
  const page = P.unpack(places), plain = list => list.map(p => [p[0], p[1], p[2]].join('|')).sort();
  for (const c in data.cats) assert.deepEqual(plain(page.cats[c].map(p => [p[0], p[1], ''])), plain(data.cats[c].map(p => [p[0], p[1], ''])), c);
  P.addNames(page, names);
  for (const c in data.cats) if (!['bank', 'rail'].includes(c)) assert.deepEqual(plain(page.cats[c]), plain(data.cats[c]), c);
  assert.throws(() => P.addNames(P.unpack(places), { version: 'old', cats: {} }));
});

test('every area scores the same from the page files, before names load', () => {
  const page = P.unpack(places), prefs = { walk: 15, mode: 'car', weights: Object.fromEntries(Object.keys(S.CATS).map(k => [k, 2])), places: [{ ...BELLANDUR, label: 'Work', kind: 'work', max: 45 }] };
  const plain = r => [r.score, r.mapped, r.fails, r.parts.map(p => [p.score, p.within]), r.trips.map(t => t.metro?.board.name)];
  for (let i = 0; i < data.areas.length; i += 10) { const f = point(data.areas[i]); assert.deepEqual(plain(S.scoreFlat(page, f, prefs)), plain(S.scoreFlat(data, f, prefs)), data.areas[i][2]); }
});

test('every area has stored distances, complete and plausible', () => {
  const odd = [];
  for (const a of data.areas.map(point)) {
    const r = row(a);
    assert.equal(r.version, places.version, 'run scripts/build-roads.js');
    assert.equal(r.metres.length, ends.length);
    r.metres.forEach((m, j) => { if (m === null) return; const d = S.km(a.lat, a.lon, ends[j].lat, ends[j].lon); if (m / 1000 < d * 0.8 - 0.5 || m / 1000 > d * 4 + 8) odd.push(key(a) + ' > ' + key(ends[j]) + ' ' + m); });
  }
  assert.deepEqual(odd.slice(0, 5), []);
});

test('the example needs no road or Ola place search', async () => {
  const ex = (await load(read('public/js/config.js'))).example(), known = new Set(ends.map(key));
  for (const f of ex.flats) { assert.ok(S.mapped(data, f) >= S.THIN, f.name); assert.ok(fs.existsSync(at(`public/roads/${key(f)}.json`)), f.name); }
  for (const p of ex.places) assert.ok(known.has(key(p)), p.label);
  const km = await R.roadKm(places, ex.flats, ex.places);
  assert.ok(km.flat().every(x => x > 0));
  assert.equal(asked.length, 0);
});

test('the example asks Ola for no travel times, but the same suburbs chosen by a visitor do', async () => {
  const config = await load(read('public/js/config.js')), calls = [];
  globalThis.document = { querySelectorAll: () => [] };
  globalThis.testOla = { st: config.example(), app: { run: 1 }, exampleTrip: config.exampleTrip, id: key, olaTrips: async (f, p) => { calls.push([f.length, p.length]); return { minutes: f.map(() => p.map(() => 20)) }; } };
  const ola = await load(read('public/js/ola.js').replace(/^import .*$/gm, '').replace('const { CATS', 'const { st, app, exampleTrip, id, olaTrips } = globalThis.testOla;\nconst { CATS'));
  const { st } = globalThis.testOla;
  await ola.showTimes(1);
  st.flats.pop(); // removing an example leaves the others as examples
  await ola.showTimes(1);
  assert.deepEqual(calls, []);
  st.flats.push({ name: 'Mine', ...PIN });
  await ola.showTimes(1);
  assert.deepEqual(calls, [[1, 2]]); // only the new flat
  st.flats = [{ name: 'HSR Layout', ...HSR }];
  st.places = [{ label: 'Work: Bellandur', ...BELLANDUR }];
  await ola.showTimes(1);
  assert.deepEqual(calls, [[1, 2], [1, 1]]);
});

test('only unknown distances are asked for, once', async () => {
  const stored = (f, p) => row(f).metres[ends.findIndex(e => key(e) === key(p))] / 1000;
  assert.deepEqual(await R.roadKm(places, [HSR], [BELLANDUR, JAYANAGAR]), [[stored(HSR, BELLANDUR), stored(HSR, JAYANAGAR)]]);
  assert.equal(stored(HSR, BELLANDUR), 5.719);
  assert.equal(asked.length, 0);
  assert.deepEqual(await R.roadKm(places, [HSR, PIN], [BELLANDUR]), [[stored(HSR, BELLANDUR)], [5]]);
  assert.equal(asked.length, 1);
  assert.ok(asked[0].includes('77.6,12.9;') && !asked[0].includes(String(HSR.lon)));
  await R.roadKm(places, [PIN, HSR], [BELLANDUR]);
  assert.equal(asked.length, 1);
});

test('if the road server fails, stored distances still work', async () => {
  broken = true;
  const [[a], [b]] = await R.roadKm(places, [HSR, PIN2], [BELLANDUR]);
  assert.ok(a > 0);
  assert.equal(b, null);
  assert.equal((await get([PIN2], [BELLANDUR])).status, 502);
});

test('returning visitors are not sent unchanged files again', async () => {
  const first = await fetch(URL_ + '/places.json'), tag = first.headers.get('etag');
  for (const t of [tag, 'W/' + tag]) { const again = await fetch(URL_ + '/places.json', { headers: { 'If-None-Match': t } }); assert.equal(again.status, 304); assert.equal((await again.text()).length, 0); }
  assert.equal((await fetch(URL_ + '/places.json', { headers: { 'If-None-Match': '"old"' } })).status, 200);
});
