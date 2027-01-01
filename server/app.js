// The Node server: sends /api/ addresses to api.js and everything else to the files in public/.
const { SECURITY_HEADERS, TRUST_PROXY } = require('./config');
const { fail } = require('./errors');
const { answer, failure } = require('./api');
const serveStatic = require('./static');

function sendJson(res, { code, data }) {
  res.writeHead(code, { ...SECURITY_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function parseAddress(req) {
  try {
    const url = new URL('http://x' + req.url);
    return { url, pathname: decodeURIComponent(url.pathname) };
  } catch { throw fail(400, 'Bad address'); }
}

function visitor(req) {
  const forwarded = TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket.remoteAddress;
}

module.exports = async function handle(req, res) {
  try {
    const { url, pathname } = parseAddress(req);
    if (req.method !== 'GET' && req.method !== 'HEAD') throw fail(405, 'Not allowed');
    if (pathname === '/healthz') return sendJson(res, { code: 200, data: { ok: true } });
    if (pathname.startsWith('/api/')) return sendJson(res, await answer(url, visitor(req)));
    serveStatic(req, res, pathname);
  } catch (e) {
    if (res.headersSent) return res.destroy();
    sendJson(res, failure(e));
  }
};
