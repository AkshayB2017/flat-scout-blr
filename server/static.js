// Serves the files in public/. Edits show on the next refresh, without restarting.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const { PUBLIC_DIR, SECURITY_HEADERS } = require('./config');
const { fail } = require('./errors');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const files = new Map(); // compressed once, and again only when the file changes

function load(file) {
  const changed = fs.statSync(file).mtimeMs, held = files.get(file);
  if (held && held.changed === changed) return held;
  const raw = fs.readFileSync(file), entry = { changed, raw, gzip: zlib.gzipSync(raw) };
  files.set(file, entry);
  return entry;
}

module.exports = function serveStatic(req, res, pathname) {
  const file = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : path.normalize(pathname));
  const inside = !pathname.includes('\0') && file.startsWith(PUBLIC_DIR + path.sep); // never leave public/
  if (!inside || !fs.existsSync(file) || !fs.statSync(file).isFile()) throw fail(404, 'Not found');
  const entry = load(file), gzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
    Vary: 'Accept-Encoding',
    ...(gzip ? { 'Content-Encoding': 'gzip' } : {}),
  });
  res.end(req.method === 'HEAD' ? undefined : gzip ? entry.gzip : entry.raw);
};
