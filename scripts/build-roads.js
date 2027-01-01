// Stores road distances from every area to every area and work site, as one small file per starting area in public/roads/.
// Run after build-data.js. Needs the road map (fetch.sh roads, fetch.sh service). Takes about ten minutes and 3 GB of memory.
// data/roads.json holds distances from the OSRM route server for the main suburbs. Where it has a distance, that one is used.
const fs = require('fs'), path = require('path'), { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const at = (...p) => path.join(__dirname, '..', ...p), OUT = at('public/roads'), WORKERS = 2;
const { version } = JSON.parse(fs.readFileSync(at('public/places.json')));
const { areas, offices } = JSON.parse(fs.readFileSync(at('data/blr.json')));
const key = p => p[0].toFixed(5) + ',' + p[1].toFixed(5), ends = [...areas, ...offices];

if (isMainThread) {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT);
  let none = 0, left = WORKERS;
  for (let n = 0; n < WORKERS; n++) new Worker(__filename, { workerData: n, resourceLimits: { maxOldGenerationSizeMb: 4096 } })
    .on('message', m => { none += m; if (!--left) console.log(areas.length, 'areas to', ends.length, 'places,', none, 'without a route'); })
    .on('error', e => { console.error(e); process.exit(1); });
} else {
  const graph = require('./road-graph').load(), spots = ends.map(graph.snap), known = JSON.parse(fs.readFileSync(at('data/roads.json')));
  const row = new Map(known.from.map((k, i) => [k, i])), column = new Map(known.to.map((k, i) => [k, i]));
  let none = 0;
  for (let i = workerData; i < areas.length; i += WORKERS) {
    const own = known.metres[row.get(key(areas[i]))];
    const metres = graph.from(spots[i], spots).map((m, k) => own?.[column.get(key(ends[k]))] ?? m);
    none += metres.filter(m => m === null).length;
    fs.writeFileSync(path.join(OUT, key(areas[i]) + '.json'), JSON.stringify({ version, metres }));
  }
  parentPort.postMessage(none);
}
