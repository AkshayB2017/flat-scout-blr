// On your computer, reads the Ola key from .env. Hosting sets it directly. Needs a restart to see an edit.
const fs = require('fs'), path = require('path');

if (process.env.OLA_MAPS_API_KEY === undefined) {
  try {
    const env = fs.readFileSync(path.join(__dirname, '../.env'), 'utf8');
    process.env.OLA_MAPS_API_KEY = (env.match(/^\s*OLA_MAPS_API_KEY\s*=\s*["']?([^"'\s#]*)/m) || [])[1] || '';
  } catch {} // no .env: the app runs without Ola
}
