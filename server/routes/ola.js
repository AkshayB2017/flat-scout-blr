// GET /api/ola/... : Ola Maps travel times and places. Apart from status, app.js refuses these when no key is set.
const { olaKey } = require('../config');
const { fail } = require('../errors');
const { spendOla } = require('../limits');
const { readPoints, readLocation } = require('../params');
const { OLA_CATS } = require('../../public/scoring'); // the one list of categories Ola may fill in
const ola = require('../services/ola');

// Nearest-first is full of mislabelled entries for these, so ask for popular ones.
const POPULAR = ['food', 'cafe', 'nightlife', 'shopping', 'gym', 'health', 'school'];

// Keeps the first place of each name, ignoring capitals.
function uniqueNames(places) {
  const seen = new Set();
  return places.filter(p => {
    const key = p.name.toLowerCase();
    return !seen.has(key) && seen.add(key);
  });
}

const status = () => ({ on: !!olaKey() });

// Minutes from each flat to each place, with current traffic.
function trips(params) {
  const { from, points } = readPoints(params), origins = points.slice(0, from), destinations = points.slice(from);
  spendOla('trips', origins.length * destinations.length);
  return ola.travelMinutes(origins, destinations);
}

// Places used in the score where OpenStreetMap has too few. Returns the categories that worked.
async function area(params) {
  const { lat, lon } = readLocation(params), cats = [...new Set((params.get('cats') || '').split(','))];
  if (!cats.every(c => OLA_CATS.includes(c))) throw fail(400, 'Bad request');
  spendOla('places', cats.length);
  const found = {};
  let error;
  await Promise.all(cats.map(async cat => {
    try {
      const places = await ola.placesNear(cat, lat, lon, { radius: cat === 'nightlife' ? 2500 : 1500, limit: 50, rankBy: 'distance' });
      found[cat] = uniqueNames(places.filter(p => p.m !== null));
    } catch (e) { error = e; }
  }));
  if (error && !Object.keys(found).length) throw error;
  return found;
}

// The short list behind the "Show nearby places" button.
async function nearby(params) {
  const cat = params.get('cat') || '', { lat, lon } = readLocation(params);
  if (!ola.hasCategory(cat)) throw fail(400, 'Bad request');
  spendOla('places', 1);
  const places = await ola.placesNear(cat, lat, lon, { radius: 1500, limit: 12, rankBy: POPULAR.includes(cat) ? 'popular' : 'distance' });
  return uniqueNames(places).slice(0, 5);
}

module.exports = { status, trips, area, nearby };
