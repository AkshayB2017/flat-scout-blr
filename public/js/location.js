// Coordinates and place names.
import { app } from './state.js';
const { km } = window.Scoring;

// A flat or place as "lat,lon", used to recognise it again.
export const id = p => p.lat.toFixed(5) + ',' + p.lon.toFixed(5);

// The area this trial covers.
export const inTrialArea = (lat, lon) => lat > 12.82 && lat < 13.16 && lon > 77.45 && lon < 77.8;

// Finds coordinates in a Google Maps link or in text such as "12.97, 77.64".
export function coords(text) {
  const m = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)
    || text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/)
    || text.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
  return m && { lat: +m[1], lon: +m[2] };
}

// Names a dropped pin after the closest area within 3 km.
export function nearName(p) {
  let best = null, closest = 3;
  for (const [lat, lon, name] of app.data?.areas || []) {
    const d = km(p.lat, p.lon, lat, lon);
    if (d < closest) { closest = d; best = name; }
  }
  return best ? 'Pin near ' + best : 'Pin ' + p.lat.toFixed(4) + ', ' + p.lon.toFixed(4);
}
