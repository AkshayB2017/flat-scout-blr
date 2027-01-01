// Road distances. Common trips come from data/roads.json; only the rest are asked of the public OSRM routing server.
const fs = require('fs');
const { OSRM_URL, ROADS_FILE } = require('../config');
const { missing } = require('../../public/scoring');
const publicGet = require('./publicGet');

const key = ([lat, lon]) => lat.toFixed(5) + ',' + lon.toFixed(5);

// Distances stored with the app, from suburbs to suburbs and work sites. Without the file, everything is asked for.
const stored = { metres: [] }, rows = new Map(), columns = new Map();
try {
  Object.assign(stored, JSON.parse(fs.readFileSync(ROADS_FILE, 'utf8')));
  stored.from.forEach((k, i) => rows.set(k, i));
  stored.to.forEach((k, i) => columns.set(k, i));
} catch (e) { console.warn('Stored road distances not loaded: ' + e.message); }

// Distances asked for since the server started, one pair at a time, so adding a flat asks only about that flat.
const asked = new Map();
const MAX_ASKED = 20000;

// km, null where there is no route, or undefined if not known yet.
function known(a, b) {
  const metres = stored.metres[rows.get(key(a))]?.[columns.get(key(b))];
  return metres == null ? asked.get(key(a) + '>' + key(b)) : metres / 1000;
}

async function ask(from, to) {
  const points = [...from, ...to], coords = points.map(([lat, lon]) => lon + ',' + lat).join(';'), index = [...points.keys()];
  const data = await publicGet(`${OSRM_URL}/table/v1/driving/${coords}?sources=${index.slice(0, from.length).join(';')}&destinations=${index.slice(from.length).join(';')}&annotations=distance`);
  if (asked.size > MAX_ASKED) asked.clear();
  data.distances.forEach((row, i) => row.forEach((metres, k) => asked.set(key(from[i]) + '>' + key(to[k]), metres == null ? null : metres / 1000)));
}

// points are [lat, lon]; the first `from` are starting points. Returns km, or null where the distance is not available.
exports.distances = async (points, from) => {
  const starts = points.slice(0, from), ends = points.slice(from);
  const table = () => starts.map(a => ends.map(b => known(a, b)));
  const need = missing(starts, ends, (a, b) => known(a, b) !== undefined);
  if (need.flats.length) {
    try { await ask(need.flats, need.places); } catch (e) {
      // Keep the distances we do have. The page makes its own rough estimate for the others.
      if (table().flat().every(km => km === undefined)) throw e;
    }
  }
  return table().map(row => row.map(km => km ?? null));
};
