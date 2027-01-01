// Usage limits. Counters are in memory, so they restart when the server restarts.
const { REQUESTS_PER_MINUTE, OLA_PER_DAY, TRUST_PROXY } = require('./config');
const { fail } = require('./errors');

let minute = 0, hits = new Map();
let day = '', used = {};

// Counts one API call for this visitor.
function countVisitor(req) {
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) { minute = now; hits = new Map(); }
  const forwarded = TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const ip = forwarded || req.socket.remoteAddress, count = (hits.get(ip) || 0) + 1;
  hits.set(ip, count);
  if (count > REQUESTS_PER_MINUTE) throw fail(429, 'Too many requests. Wait a minute and try again.');
}

// Reserves n Ola calls of one kind ('trips', 'places' or 'search') before they are made.
function spendOla(kind, n) {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used = {}; }
  if ((used[kind] || 0) + n > OLA_PER_DAY) throw fail(429, "Today's Ola Maps limit is used up. The app's own estimates still work.");
  used[kind] = (used[kind] || 0) + n;
}

module.exports = { countVisitor, spendOla };
