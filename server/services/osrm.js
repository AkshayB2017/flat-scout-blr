// Road distances from the public OSRM routing server.
const { OSRM_URL } = require('../config');
const publicGet = require('./publicGet');

// points are [lat, lon]; the first `from` are starting points. Returns km, or null where there is no route.
exports.distances = async (points, from) => {
  const coords = points.map(([lat, lon]) => lon + ',' + lat).join(';'), index = [...points.keys()];
  const data = await publicGet(`${OSRM_URL}/table/v1/driving/${coords}?sources=${index.slice(0, from).join(';')}&destinations=${index.slice(from).join(';')}&annotations=distance`);
  return data.distances.map(row => row.map(metres => metres == null ? null : metres / 1000));
};
