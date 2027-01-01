// Ola Maps. Results are not cached or saved here, because its terms do not say that is allowed.
const crypto = require('crypto');
const { OLA_URL, olaKey, inBengaluru } = require('../config');
const { fail } = require('../errors');

// Our category -> Ola's. No metro: Ola lists stations that are not open yet, such as HSR Layout on the Blue Line.
const TYPES = { bus: 'bus_station', food: 'restaurant', cafe: 'cafe', grocery: 'supermarket', shopping: 'shopping_mall', nightlife: 'bar', gym: 'gym', park: 'park', health: 'hospital', school: 'school' };
const unrecognised = () => fail(502, 'Ola Maps sent an answer this app does not recognise.');

async function request(path, query) {
  const res = await fetch(OLA_URL + path + '?' + new URLSearchParams({ ...query, api_key: olaKey() }), {
    headers: { 'X-Request-Id': crypto.randomUUID() },
    signal: AbortSignal.timeout(12000),
  });
  if (res.status === 401 || res.status === 403) throw fail(502, 'Ola rejected the API key.');
  if (res.status === 429) throw fail(502, 'The Ola usage limit was reached.');
  if (!res.ok) throw fail(502, 'Ola Maps returned an error (' + res.status + ').');
  return res.json();
}

// Ola sends numbers as 5, "5" or {value: 5}. Anything else becomes null.
function number(v) {
  const n = typeof v === 'object' && v ? v.value : v;
  return n == null || n === '' || !Number.isFinite(+n) ? null : +n;
}

// Address search. Returns null if the answer is not a list.
async function search(text) {
  const { predictions } = await request('/places/v1/autocomplete', { input: text, location: '12.9716,77.5946', radius: 30000, strictbounds: true });
  if (!Array.isArray(predictions)) return null;
  return predictions.map(p => ({
    lat: number(p.geometry?.location?.lat),
    lon: number(p.geometry?.location?.lng),
    name: p.structured_formatting?.main_text || p.description || '',
    detail: String(p.structured_formatting?.secondary_text || '').split(',').slice(0, 3).join(',').trim(),
    from: 'Ola Maps',
  })).filter(p => p.name && p.lat !== null && p.lon !== null && inBengaluru(p.lat, p.lon)).slice(0, 5);
}

// Minutes for each origin and destination ([lat, lon]), or null where there is no route.
async function travelMinutes(origins, destinations) {
  const join = points => points.map(p => p.join(',')).join('|');
  const { rows } = await request('/routing/v1/distanceMatrix', { origins: join(origins), destinations: join(destinations) });
  if (!Array.isArray(rows) || rows.length !== origins.length) throw unrecognised();
  return rows.map(row => destinations.map((_, i) => {
    const trip = row.elements?.[i], seconds = number(trip?.duration);
    return seconds > 0 && (!trip.status || /^ok$/i.test(trip.status)) ? Math.round(seconds / 60) : null;
  }));
}

// Places of one category as {name, m}, where m is metres away or null.
async function placesNear(cat, lat, lon, { radius, limit, rankBy }) {
  const data = await request('/places/v1/nearbysearch', { layers: 'venue', types: TYPES[cat], location: lat + ',' + lon, radius, limit, rankBy });
  const list = data.predictions || data.results;
  if (!Array.isArray(list)) throw unrecognised();
  return list.map(p => ({ name: p.structured_formatting?.main_text || p.name || p.description || '', m: number(p.distance_meters) }))
    .filter(p => p.name);
}

module.exports = { hasCategory: cat => Object.hasOwn(TYPES, cat), search, travelMinutes, placesNear };
