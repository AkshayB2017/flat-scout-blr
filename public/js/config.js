// Presets and example flats. Importance levels: 0 skip, 1 nice, 2 matters, 3 must.
// Scoring rules are in ../scoring.js.
export const LEVELS = ['Skip', 'Nice', 'Matters', 'Must'];
export const MAX_FLATS = 4, MAX_PLACES = 6;
export const TRIP_LIMITS = [20, 30, 45, 60, 90]; // minutes offered for each place
export const DEFAULT_LIMIT = { work: 45, friend: 60 };

export const PRESETS = {
  'Going out often': { metro: 2, bus: 1, food: 3, cafe: 2, grocery: 1, shopping: 2, nightlife: 2, gym: 1, park: 0, health: 1, school: 0 },
  'Metro commuter': { metro: 3, bus: 2, food: 2, cafe: 1, grocery: 2, shopping: 1, nightlife: 0, gym: 1, park: 1, health: 1, school: 0 },
  'Family with kids': { metro: 1, bus: 1, food: 1, cafe: 0, grocery: 3, shopping: 1, nightlife: 0, gym: 0, park: 3, health: 3, school: 3 },
  'Work from home': { metro: 1, bus: 0, food: 2, cafe: 3, grocery: 3, shopping: 1, nightlife: 1, gym: 2, park: 2, health: 1, school: 0 },
};

// What a first-time visitor sees.
export const example = () => ({
  example: true,
  flats: [
    { name: 'HSR Layout', lat: 12.9116, lon: 77.6389 },
    { name: 'Indiranagar', lat: 12.9784, lon: 77.6408 },
    { name: 'Whitefield', lat: 12.9698, lon: 77.75 },
  ],
  places: [
    { label: 'Work: Bellandur', lat: 12.9304, lon: 77.6784, max: 45, kind: 'work' },
    { label: 'Friend: Jayanagar', lat: 12.9299, lon: 77.5826, max: 60, kind: 'friend' },
  ],
  mode: 'car',
  walk: 15,
  preset: 'Going out often',
  weights: { ...PRESETS['Going out often'] },
  fb: {},
});
