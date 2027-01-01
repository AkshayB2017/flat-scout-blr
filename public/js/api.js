// Every call from the page to our server.
import { id } from './location.js';

const OLA_SILENT = 'Ola Maps did not answer.';
const routePoints = (flats, places) => `from=${flats.length}&pts=` + [...flats, ...places].map(id).join(';');
const at = f => `lat=${f.lat.toFixed(5)}&lon=${f.lon.toFixed(5)}`;

export const placesData = () => fetch('places.json').then(r => r.json());
export const placeNames = () => fetch('names.json').then(r => r.json());
// The comma is written as %2C because Cloudflare redirects the plain form.
export const storedRoads = area => fetch(`roads/${encodeURIComponent(area)}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
export const olaStatus = () => fetch('/api/ola/status').then(r => r.json()).catch(() => ({}));

// Throws an error with a message to show if the search fails.
export async function searchAddress(text) {
  const r = await fetch('/api/geocode?q=' + encodeURIComponent(text)), found = await r.json();
  if (!r.ok) throw Error(found.error);
  return found;
}

// Road km from each flat to each place, or null if routing is unavailable.
export async function roadDistances(flats, places) {
  try {
    const r = await fetch('/api/roads?' + routePoints(flats, places));
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

// Ola's places for the score, by category. Categories that failed are missing.
export const olaArea = (flat, cats) => fetch(`/api/ola/area?${at(flat)}&cats=${cats}`).then(r => r.ok ? r.json() : {}).catch(() => ({}));

// {minutes} or {error}
export async function olaTrips(flats, places) {
  try {
    const r = await fetch('/api/ola/trips?' + routePoints(flats, places)), body = await r.json();
    return r.ok ? { minutes: body } : { error: body.error };
  } catch { return { error: OLA_SILENT }; }
}

// {list} or {error}
export async function olaNearby(flat, cat) {
  try {
    const r = await fetch(`/api/ola/nearby?cat=${cat}&${at(flat)}`), body = await r.json();
    return r.ok ? { list: body } : { error: body.error };
  } catch { return { error: OLA_SILENT }; }
}
