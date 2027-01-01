// Stores road distances from every suburb to every suburb and work site, so common trips need no outside call.
// Run after build-data.js. Writes data/roads.json. Makes a few requests to the public OSRM server, spaced out.
const fs = require('fs'), path = require('path');
const DATA = path.join(__dirname, '../data/');
const { areas, offices } = JSON.parse(fs.readFileSync(DATA + 'blr.json'));
const BLOCK = 50; // the server accepts up to 100 points a request

const inTrialArea = p => p[0] > 12.82 && p[0] < 13.16 && p[1] > 77.45 && p[1] < 77.8;
const suburbs = areas.filter(a => a[3] === 'suburb' && inTrialArea(a));
const key = p => p[0].toFixed(5) + ',' + p[1].toFixed(5);
const from = suburbs, to = [...suburbs, ...offices.filter(inTrialArea)];
const blocks = list => Array.from({ length: Math.ceil(list.length / BLOCK) }, (_, i) => i * BLOCK);

(async () => {
  const metres = from.map(() => Array(to.length).fill(null));
  for (const a of blocks(from)) for (const b of blocks(to)) {
    const rows = from.slice(a, a + BLOCK), cols = to.slice(b, b + BLOCK), index = [...rows, ...cols].map((_, i) => i);
    const url = 'https://router.project-osrm.org/table/v1/driving/' + [...rows, ...cols].map(p => p[1] + ',' + p[0]).join(';')
      + `?sources=${index.slice(0, rows.length).join(';')}&destinations=${index.slice(rows.length).join(';')}&annotations=distance`;
    const res = await fetch(url, { headers: { 'User-Agent': 'flat-scout-prototype/0.1' }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw Error('OSRM answered ' + res.status);
    (await res.json()).distances.forEach((row, i) => row.forEach((d, k) => { metres[a + i][b + k] = d == null ? null : Math.round(d); }));
    await new Promise(r => setTimeout(r, 1500));
  }
  fs.writeFileSync(DATA + 'roads.json', JSON.stringify({ asOf: new Date().toISOString().slice(0, 10), from: from.map(key), to: to.map(key), metres }));
  console.log(from.length, 'suburbs to', to.length, 'places,', metres.flat().filter(d => d === null).length, 'without a route');
})().catch(e => { console.error(e.message); process.exit(1); });
