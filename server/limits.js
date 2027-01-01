// Usage limits. Counters are in memory, so on Node they restart when the server restarts. Cloudflare also keeps the day's Ola count.
const { REQUESTS_PER_MINUTE, OLA_PER_DAY } = require('./config');
const { fail } = require('./errors');

let minute = 0, hits = new Map();
let day = '', used = {}, keep = () => {};

// Starts from a saved Ola count, and calls save(count) after every change.
function keepUsage(saved, save) {
  if (saved) ({ day, used } = saved);
  keep = save;
}

// One home or phone has a whole block of IPv6 addresses, so count the block. IPv4 addresses are unchanged.
const block = address => address.includes('.') ? address : address.split(':').slice(0, 4).join(':');

// Counts one API call for this visitor.
function countVisitor(address) {
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) { minute = now; hits = new Map(); }
  const who = block(String(address)), count = (hits.get(who) || 0) + 1;
  hits.set(who, count);
  if (count > REQUESTS_PER_MINUTE) throw fail(429, 'Too many requests. Wait a minute and try again.');
}

// Reserves n Ola calls of one kind ('trips', 'places' or 'search') before they are made.
function spendOla(kind, n) {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; used = {}; }
  if ((used[kind] || 0) + n > OLA_PER_DAY) throw fail(429, "Today's Ola Maps limit is used up. The app's own estimates still work.");
  used[kind] = (used[kind] || 0) + n;
  keep({ day, used });
}

module.exports = { countVisitor, spendOla, keepUsage };
