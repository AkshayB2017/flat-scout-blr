// Unpacks the place files made by scripts/build-page-data.js. Positions load first; names load when they are first needed.

// To {asOf, areas, offices, cats: {cat: [[lat, lon, name], ...]}}
export function unpack(packed) {
  const cats = {};
  for (const [cat, [lats, lons, names]] of Object.entries(packed.cats)) {
    const named = names?.split('\n');
    let lat = 0, lon = 0;
    cats[cat] = lats.map((step, i) => [(lat += step) / 1e5, (lon += lons[i]) / 1e5, named ? named[i] : '']);
  }
  return { ...packed, cats, named: false };
}

export function addNames(data, names) {
  if (names.version !== data.version) throw Error('Names are from another version');
  for (const [cat, text] of Object.entries(names.cats)) text.split('\n').forEach((name, i) => { data.cats[cat][i][2] = name; });
  data.named = true;
}
