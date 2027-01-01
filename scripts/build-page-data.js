// Makes the two small files the page loads from data/blr.json: public/places.json (where everything is) and public/names.json.
// Run by build-data.js. public/js/places.js unpacks them again.
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const at = (...p) => path.join(__dirname, '..', ...p);
const UNNAMED = ['bank', 'rail']; // only counted, never listed by name

exports.pack = text => {
  const data = JSON.parse(text), version = createHash('sha256').update(text).digest('hex').slice(0, 10); // ties the page's files together
  const places = { version, asOf: data.asOf, cats: {}, areas: data.areas, offices: data.offices }, names = { version, cats: {} };
  for (const [cat, list] of Object.entries(data.cats)) {
    const sorted = list.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); // neighbours together, so the steps are small
    const steps = k => sorted.map((p, i) => Math.round(p[k] * 1e5) - (i ? Math.round(sorted[i - 1][k] * 1e5) : 0));
    places.cats[cat] = [steps(0), steps(1)];
    const text = sorted.map(p => p[2]).join('\n');
    if (cat === 'metro') places.cats[cat].push(text); // needed from the start, for metro trips
    else if (!UNNAMED.includes(cat)) names.cats[cat] = text;
  }
  return { places, names };
};

if (require.main === module) {
  const { places, names } = exports.pack(fs.readFileSync(at('data/blr.json'), 'utf8'));
  fs.writeFileSync(at('public/places.json'), JSON.stringify(places));
  fs.writeFileSync(at('public/names.json'), JSON.stringify(names));
}
