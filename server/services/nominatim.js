// OpenStreetMap address search.
const { NOMINATIM_URL } = require('../config');
const publicGet = require('./publicGet');

exports.search = async text => {
  const places = await publicGet(NOMINATIM_URL + '/search?format=json&limit=5&countrycodes=in&bounded=1&viewbox=77.40,13.20,77.85,12.78&q=' + encodeURIComponent(text));
  return places.map(p => {
    const parts = p.display_name.split(',');
    return { lat: +p.lat, lon: +p.lon, name: p.name || parts[0], detail: parts.slice(1, 4).join(',').trim(), from: 'OpenStreetMap' };
  });
};
