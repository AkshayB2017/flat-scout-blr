// GET /api/geocode?q=... : finds an address or building in Bengaluru.
const { olaKey } = require('../config');
const { fail } = require('../errors');
const { spendOla } = require('../limits');
const nominatim = require('../services/nominatim');
const ola = require('../services/ola');

module.exports = async params => {
  const text = (params.get('q') || '').trim().slice(0, 150);
  if (text.length < 3) throw fail(400, 'Type at least 3 characters');

  let results = [], error = null;
  try { results = await nominatim.search(text); } catch (e) { error = e; }

  // Ola is the backup, for when the free OpenStreetMap search fails or finds nothing.
  if (!results.length && olaKey()) {
    try {
      spendOla('search', 1);
      const found = await ola.search(text);
      if (found) { results = found; error = null; }
    } catch (e) { error = error || e; }
  }
  if (error) throw error;
  return results;
};
