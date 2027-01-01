// Handles every request: picks the route, sends the reply, and turns errors into messages.
const { SECURITY_HEADERS, olaKey } = require('./config');
const { fail } = require('./errors');
const { countVisitor } = require('./limits');
const serveStatic = require('./static');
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

function sendJson(res, code, data) {
  res.writeHead(code, { ...SECURITY_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function parseAddress(req) {
  try {
    const url = new URL('http://x' + req.url);
    return { url, pathname: decodeURIComponent(url.pathname) };
  } catch { throw fail(400, 'Bad address'); }
}

module.exports = async function handle(req, res) {
  try {
    const { url, pathname } = parseAddress(req);
    if (req.method !== 'GET' && req.method !== 'HEAD') throw fail(405, 'Not allowed');
    if (pathname === '/healthz') return sendJson(res, 200, { ok: true });
    if (pathname.startsWith('/api/')) countVisitor(req);
    if (url.pathname.startsWith('/api/ola/') && url.pathname !== '/api/ola/status' && !olaKey()) throw fail(404, 'No Ola key is set.');
    const route = ROUTES.get(url.pathname);
    if (route) return sendJson(res, 200, await route(url.searchParams));
    serveStatic(req, res, pathname);
  } catch (e) {
    if (res.headersSent) return res.destroy();
    sendJson(res, e.shown ? e.code : 502, { error: e.shown || 'The map service did not answer. Try again in a moment.' });
  }
};
