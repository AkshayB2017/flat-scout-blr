// Shared by the free public servers (Nominatim and OSRM), which ask for at most 1 request a second.
// Requests wait their turn and answers are remembered until the server restarts.
const { USER_AGENT } = require('../config');
const { fail } = require('../errors');

const cache = new Map();
let last = 0;

module.exports = async function publicGet(url) {
  if (cache.has(url)) return cache.get(url);
  const slot = Math.max(Date.now(), last + 1100);
  if (slot - Date.now() > 8000) throw fail(503, 'The map service is busy. Try again in a moment.');
  last = slot;
  await new Promise(done => setTimeout(done, slot - Date.now()));
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw Error('upstream ' + res.status);
  const data = await res.json();
  if (cache.size > 500) cache.clear();
  cache.set(url, data);
  return data;
};
