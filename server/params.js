// Reads and checks values from the request address.
const { inBengaluru } = require('./config');
const { fail } = require('./errors');

// ?from=2&pts=lat,lon;lat,lon;... : the first `from` points are flats, the rest are places to travel to.
function readPoints(params) {
  const points = (params.get('pts') || '').split(';').map(p => p.split(',').map(Number)), from = +params.get('from');
  const valid = points.length >= 2 && points.length <= 12 && from > 0 && from < points.length
    && points.every(p => p.length === 2 && inBengaluru(p[0], p[1]));
  if (!valid) throw fail(400, 'Bad points');
  return { from, points };
}

// ?lat=..&lon=..
function readLocation(params) {
  const lat = +params.get('lat'), lon = +params.get('lon');
  if (!inBengaluru(lat, lon)) throw fail(400, 'Bad request');
  return { lat, lon };
}

module.exports = { readPoints, readLocation };
