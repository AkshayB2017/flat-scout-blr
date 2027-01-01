// Serves the files in public/. Edits show on the next refresh, without restarting.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { createHash } = require('crypto');
const { SECURITY_HEADERS } = require('./config');
const { fail } = require('./errors');

const PUBLIC_DIR = path.join(__dirname, '../public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
const isFile = f => fs.existsSync(f) && fs.statSync(f).isFile();
const files = new Map(); // compressed once, and again only when the file changes

function load(file) {
  const changed = fs.statSync(file).mtimeMs, held = files.get(file);
  if (held && held.changed === changed) return held;
  const raw = fs.readFileSync(file), entry = { changed, raw, gzip: zlib.gzipSync(raw, { level: 9 }), tag: `"${createHash('sha256').update(raw).digest('base64url').slice(0, 16)}"` };
  files.set(file, entry);
  return entry;
}

module.exports = function serveStatic(req, res, pathname) {
  let file = path.join(PUBLIC_DIR, pathname === '/' ? 'index.html' : path.normalize(pathname)), code = 200;
  const inside = !pathname.includes('\0') && file.startsWith(PUBLIC_DIR + path.sep); // never leave public/
  if (!inside) throw fail(404, 'Not found');
  if (!path.extname(file)) file += '.html'; // /about is about.html
  if (!isFile(file)) { file = path.join(PUBLIC_DIR, '404.html'); code = 404; }
  const entry = load(file), gzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  // Returning visitors who already hold this version get a short "not changed" instead of the whole file.
  if (code === 200 && (req.headers['if-none-match'] || '').includes(entry.tag)) {
    res.writeHead(304, { ...SECURITY_HEADERS, ETag: entry.tag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' });
    return res.end();
  }
  res.writeHead(code, {
    ...SECURITY_HEADERS,
    ETag: entry.tag,
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
    Vary: 'Accept-Encoding',
    ...(gzip ? { 'Content-Encoding': 'gzip' } : {}),
  });
  res.end(req.method === 'HEAD' ? undefined : gzip ? entry.gzip : entry.raw);
};
