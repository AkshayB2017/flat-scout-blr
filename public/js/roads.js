// Road distances. Trips from a listed area to a listed area or work site are stored as files with the page,
// one file per starting area. Our server is asked only for the rest.
import { id } from './location.js';
import { storedRoads, roadDistances } from './api.js';
const { missing } = window.Scoring;
const rows = new Map(); // starting area -> its stored distances, in metres
let listed;             // position -> its place in every row

// Road km from each flat to each place, or null where it is not available.
export async function roadKm(data, flats, places) {
  if (!listed) {
    listed = new Map();
    [...data.areas, ...data.offices].forEach(([lat, lon], i) => { const k = id({ lat, lon }); if (!listed.has(k)) listed.set(k, i); });
  }
  await Promise.all(flats.map(async f => {
    if (rows.has(id(f)) || !(listed.get(id(f)) < data.areas.length)) return;
    const stored = await storedRoads(id(f));
    if (stored?.version === data.version) rows.set(id(f), stored.metres);
  }));
  const known = (f, p) => rows.get(id(f))?.[listed.get(id(p))];
  const need = missing(flats, places, (f, p) => known(f, p) != null);
  const asked = need.flats.length ? await roadDistances(need.flats, need.places) : null;
  return flats.map(f => places.map(p => known(f, p) != null ? known(f, p) / 1000 : asked?.[need.flats.indexOf(f)]?.[need.places.indexOf(p)] ?? null));
}
