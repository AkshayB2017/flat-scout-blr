// GET /api/roads : road distance in km from each flat to each place.
const { readPoints } = require('../params');
const osrm = require('../services/osrm');

module.exports = params => {
  const { from, points } = readPoints(params);
  return osrm.distances(points, from);
};
