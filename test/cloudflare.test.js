// Runs the Cloudflare version on this computer with stand-ins for the map services. Needs "npm install"; skipped without it.
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), WRANGLER = path.join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), skip = !fs.existsSync(WRANGLER) && 'run npm install first';
const KEY = 'test-key-123', PAGE = 'http://127.0.0.1:5197', TRIP = '/api/ola/trips?from=1&pts=12.91,77.63;12.97,77.64';
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudflare-test-')), noKeys = path.join(folder, 'empty.env');
fs.writeFileSync(noKeys, ''); // so the real key in .env is never used here

let fake, base, app, seen = [];
const get = async (address, headers) => { const r = await fetch(PAGE + address, { headers, redirect: 'manual' }), text = await r.text(); return { status: r.status, headers: r.headers, text, json: () => JSON.parse(text) }; };

async function start() {
  const settings = { NOMINATIM_BASE: base, OSRM_BASE: base, OLA_BASE: base, OLA_MAPS_API_KEY: KEY, OLA_PER_DAY: 3, RATE_PER_MIN: 20 };
  app = spawn(process.execPath, [WRANGLER, 'dev', '--ip', '127.0.0.1', '--port', '5197', '--persist-to', folder, '--env-file', noKeys, '--show-interactive-dev-session=false',
    ...Object.entries(settings).flatMap(([k, v]) => ['--var', k + ':' + v])], { cwd: ROOT, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  await new Promise((ok, no) => {
    const read = d => { log += d; if (/Ready on/.test(log)) ok(); };
    app.stdout.on('data', read);
    app.stderr.on('data', read);
    app.once('exit', () => no(Error('Cloudflare did not start: ' + log)));
    setTimeout(() => no(Error('Cloudflare took too long: ' + log)), 30000).unref();
  });
}

async function stop() {
  if (!app || app.exitCode !== null || app.signalCode) return;
  const gone = new Promise(r => app.once('exit', r));
  if (process.platform === 'win32') spawn('taskkill', ['/pid', app.pid, '/t', '/f']); else app.kill();
  await gone;
}

test.before(async () => {
  if (skip) return;
  fake = http.createServer((q, s) => {
    const u = new URL(q.url, 'http://x');
    seen.push({ path: u.pathname, at: Date.now(), agent: q.headers['user-agent'], key: u.searchParams.get('api_key') });
    if (u.pathname === '/search') return s.end(JSON.stringify([{ lat: '12.95', lon: '77.6', name: 'OSM place', display_name: 'OSM place, Area, Bengaluru' }]));
    if (u.pathname.startsWith('/table')) return s.end('{"distances":[[5000]]}');
    s.end('{"rows":[{"elements":[{"status":"OK","duration":1500}]}]}');
  }).listen(0, '127.0.0.1');
  await new Promise(r => fake.once('listening', r));
  base = 'http://127.0.0.1:' + fake.address().port;
  await start();
});
test.after(async () => {
  await stop();
  fake?.closeAllConnections();
  fake?.close();
  fs.rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test('pages and data files are served with the security headers', { skip }, async () => {
  for (const [address, words] of [['/', 'Flats to compare'], ['/privacy', 'Saved in your browser'], ['/places.json', '"version"'], ['/js/main.js', 'scoreFlat']]) {
    const r = await get(address);
    assert.equal(r.status, 200, address);
    assert.ok(r.text.includes(words), address);
    assert.ok(r.headers.get('content-security-policy')?.includes("default-src 'self'"), address);
  }
  assert.equal((await get('/roads/12.91162%2C77.63886.json')).status, 200); // the way js/api.js asks, without a redirect
  const missing = await get('/nothing-here');
  assert.equal(missing.status, 404);
  assert.ok(missing.text.includes('Page not found'));
  for (const secret of ['/.env', '/server/config.js', '/wrangler.jsonc']) assert.equal((await get(secret)).status, 404, secret);
});

test('search and distances work, and wait their turn', { skip }, async () => {
  seen = [];
  const [a, b, c] = await Promise.all([get('/api/geocode?q=one'), get('/api/geocode?q=two'), get('/api/roads?from=1&pts=12.91,77.63;12.97,77.64')]);
  assert.equal(a.json()[0].name, 'OSM place');
  assert.equal(b.status, 200);
  assert.deepEqual(c.json(), [[5]]);
  const times = seen.map(s => s.at).sort();
  assert.equal(times.length, 3);
  for (let i = 1; i < 3; i++) assert.ok(times[i] - times[i - 1] > 900, 'gap ' + (times[i] - times[i - 1]));
  assert.ok(seen.every(s => s.agent === 'NeighbourhoodAnalyzer/1.0' && !s.key));
});

test('the daily Ola count survives a restart, and the key never reaches the page', { skip }, async () => {
  const first = await get(TRIP);
  assert.deepEqual(first.json(), [[25]]);
  assert.equal(seen.at(-1).key, KEY);
  assert.equal((await get(TRIP)).status, 200);
  await stop();
  await start();
  const third = await get(TRIP), fourth = await get(TRIP);
  assert.deepEqual([third.status, fourth.status], [200, 429]);
  assert.ok(![first, third, fourth].some(r => r.text.includes(KEY)));
});

test('a busy visitor is stopped, and a made-up forwarded address does not help', { skip }, async () => {
  const codes = [];
  for (let i = 0; i < 45; i++) codes.push((await get('/api/ola/status', { 'X-Forwarded-For': '9.9.9.' + i })).status); // 45, in case a new minute starts part-way
  assert.ok(codes.includes(429));
  assert.equal((await get('/')).status, 200);
});
