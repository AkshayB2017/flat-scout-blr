// Answers every /api/ address. Used by both servers: app.js (Node) and cloudflare.mjs (Cloudflare).
const { olaKey } = require('./config');
const { fail } = require('./errors');
const { countVisitor } = require('./limits');
const ola = require('./routes/ola');

// Each route gets the address parameters and returns the data to send.
const ROUTES = new Map([
  ['/api/geocode', require('./routes/search')],
  ['/api/roads', require('./routes/roads')],
  ['/api/ola/status', ola.status],
  ['/api/ola/trips', ola.trips],
  ['/api/ola/area', ola.area],
  ['/api/ola/nearby', ola.nearby],
]);

// What to send when something goes wrong, as {code, data}.
const failure = e => ({ code: e.shown ? e.code : 502, data: { error: e.shown || 'The map service did not answer. Try again in a moment.' } });

// visitor is the caller's network address, used only to count calls.
async function answer(url, visitor) {
  try {
    countVisitor(visitor);
    const route = ROUTES.get(url.pathname);
    if (!route) throw fail(404, 'Not found');
    if (url.pathname.startsWith('/api/ola/') && url.pathname !== '/api/ola/status' && !olaKey()) throw fail(404, 'No Ola key is set.');
    return { code: 200, data: await route(url.searchParams) };
  } catch (e) { return failure(e); }
}

module.exports = { answer, failure };
