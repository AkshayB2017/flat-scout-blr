// Every back-end setting in one place.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

// The Ola key stays on this server: it is never sent to the page or logged.
// It comes from the environment (hosting) or the .env file (your computer), and is optional.
function olaKey() {
  if (process.env.OLA_MAPS_API_KEY !== undefined) return process.env.OLA_MAPS_API_KEY.trim();
  try {
    const env = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
    return (env.match(/^\s*OLA_MAPS_API_KEY\s*=\s*["']?([^"'\s#]*)/m) || [])[1] || '';
  } catch { return ''; }
}

module.exports = {
  PORT: process.env.PORT || 5178,
  HOST: process.env.HOST || '127.0.0.1', // this computer only, unless hosting sets 0.0.0.0
  ROADS_FILE: path.join(ROOT, 'data/roads.json'), // made by scripts/build-roads.js
  PUBLIC_DIR: path.join(ROOT, 'public'),
  USER_AGENT: 'flat-scout-prototype/0.1',

  // Limits. Per visitor: API calls a minute. Per day, everyone together: Ola travel-time pairs, place searches
  // and address searches, set so a full month stays under Ola's 100,000 free calls for each.
  REQUESTS_PER_MINUTE: +process.env.RATE_PER_MIN || 60,
  OLA_PER_DAY: +process.env.OLA_PER_DAY || 3000,
  TRUST_PROXY: !!process.env.TRUST_PROXY,

  // Outside services. Tests point some of these at a stand-in.
  NOMINATIM_URL: process.env.NOMINATIM_BASE || 'https://nominatim.openstreetmap.org',
  OSRM_URL: process.env.OSRM_BASE || 'https://router.project-osrm.org',
  OLA_URL: process.env.OLA_BASE || 'https://api.olamaps.io',
  olaKey,

  // Requests outside this box are refused.
  inBengaluru: (lat, lon) => lat > 12.7 && lat < 13.3 && lon > 77.3 && lon < 77.95,

  SECURITY_HEADERS: {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    // To load anything from a new site, add that site here.
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://unpkg.com",
      "style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com",
      'font-src https://fonts.gstatic.com',
      "img-src 'self' data: https://unpkg.com https://tile.openstreetmap.org",
      "connect-src 'self'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'none'",
    ].join('; '),
  },
};
