// Checks the distances and example stored with the app, and that the road server is asked only for what is missing.
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const S = require('../public/scoring.js'), data = require('../data/blr.json'), roads = require('../data/roads.json');
const key = p => p.lat.toFixed(5) + ',' + p.lon.toFixed(5);
const area = name => { const a = data.areas.find(x => x[2] === name); return { lat: a[0], lon: a[1] }; };
const stored = (a, b) => roads.metres[roads.from.indexOf(key(a))][roads.to.indexOf(key(b))] / 1000;
const HSR = area('HSR Layout'), BELLANDUR = area('Bellanduru'), JAYANAGAR = area('Jayanagar'), PIN = { lat: 12.9, lon: 77.6 }, PIN2 = { lat: 12.95, lon: 77.7 };

let asked = [], broken = false, fake, app;
const get = async (from, to) => { const r = await fetch(`http://127.0.0.1:5198/api/roads?from=${from.length}&pts=` + [...from, ...to].map(key).join(';')); return { status: r.status, body: await r.json() }; };
test.before(async () => {
  fake = http.createServer((q, s) => {
    asked.push(q.url);
    if (broken) { s.writeHead(500); return s.end(); }
    const u = new URL(q.url, 'http://x'), n = k => u.searchParams.get(k).split(';').length;
    s.end(JSON.stringify({ distances: Array.from({ length: n('sources') }, () => Array(n('destinations')).fill(5000)) }));
  }).listen(0, '127.0.0.1');
  await new Promise(r => fake.once('listening', r));
  app = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: 5198, OSRM_BASE: 'http://127.0.0.1:' + fake.address().port, OLA_MAPS_API_KEY: '' } });
  await new Promise((ok, no) => { app.stdout.once('data', ok); app.once('exit', no); });
});
test.after(() => { app.kill(); fake.close(); });

test('stored distances are complete and plausible', () => {
  assert.equal(roads.metres.length, roads.from.length);
  const points = k => { const [lat, lon] = k.split(',').map(Number); return [lat, lon]; };
  roads.metres.forEach((row, i) => {
    assert.equal(row.length, roads.to.length);
    row.forEach((m, j) => { const straight = S.km(...points(roads.from[i]), ...points(roads.to[j])); assert.ok(m / 1000 > straight * 0.8 - 0.5 && m / 1000 < straight * 4 + 8, roads.from[i] + ' > ' + roads.to[j] + ' ' + m); });
  });
  for (const o of data.offices.filter(o => o[0] > 12.82 && o[0] < 13.16 && o[1] > 77.45 && o[1] < 77.8)) assert.ok(roads.to.includes(key({ lat: o[0], lon: o[1] })), o[2]);
});

test('the example needs no road or Ola place search', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../public/js/config.js'), 'utf8');
  const ex = (await import('data:text/javascript,' + encodeURIComponent(source))).example();
  for (const f of ex.flats) { assert.ok(S.mapped(data, f) >= S.THIN, f.name); for (const p of ex.places) assert.ok(stored(f, p) > 0, f.name + ' ' + p.label); }
});

test('only unknown distances are asked for, once', async () => {
  assert.deepEqual((await get([HSR], [BELLANDUR, JAYANAGAR])).body, [[stored(HSR, BELLANDUR), stored(HSR, JAYANAGAR)]]);
  assert.equal(asked.length, 0);
  assert.deepEqual((await get([HSR, PIN], [BELLANDUR])).body, [[stored(HSR, BELLANDUR)], [5]]);
  assert.equal(asked.length, 1);
  assert.ok(asked[0].includes('77.6,12.9;') && !asked[0].includes(String(HSR.lon)));
  await get([PIN, HSR], [BELLANDUR]);
  assert.equal(asked.length, 1);
});

test('if the road server fails, stored distances still work', async () => {
  broken = true;
  assert.deepEqual((await get([HSR, PIN2], [BELLANDUR])).body, [[stored(HSR, BELLANDUR)], [null]]);
  assert.equal((await get([PIN2], [BELLANDUR])).status, 502);
});
