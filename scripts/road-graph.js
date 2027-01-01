// Works out road distances from OpenStreetMap roads: the quickest drive, measured in metres.
// Uses roads.json and service.json in data/raw (see fetch.sh). Speeds and choices follow the OSRM car profile, so results match its routes closely.
const fs = require('fs'), path = require('path');
const SPEED = { motorway: 90, motorway_link: 45, trunk: 85, trunk_link: 40, primary: 65, primary_link: 30, secondary: 55, secondary_link: 25, tertiary: 40, tertiary_link: 20, unclassified: 25, residential: 25, living_street: 10, service: 15 };
const PRIVATE_SLOWDOWN = 10; // makes private roads, such as those inside tech parks, a last resort: used to reach a place, not to cut through
const KX = 111320 * Math.cos(12.97 * Math.PI / 180), KY = 111320, CELL = 300; // flat-earth metres, fine for one city

const read = name => JSON.parse(fs.readFileSync(path.join(__dirname, '../data/raw/', name))).elements;

exports.load = () => {
  const elements = read('roads.json').concat(read('service.json')), at = new Map(), ways = [];
  for (const e of elements) {
    if (e.type === 'node') at.set(e.id, [e.lon * KX, e.lat * KY]);
    else if (e.type === 'way' && SPEED[e.tags.highway] && e.tags.access !== 'no' && e.tags.motor_vehicle !== 'no' && e.tags.motorcar !== 'no') ways.push(e);
  }
  const uses = new Map();
  for (const w of ways) w.nodes.forEach((n, i) => uses.set(n, (uses.get(n) || 0) + (i && i < w.nodes.length - 1 ? 1 : 2)));

  // Each edge is a stretch of road between two junctions.
  const index = new Map(), vertex = n => index.get(n) ?? (index.set(n, index.size), index.size - 1);
  const edges = [], grid = new Map();
  for (const w of ways) {
    const t = w.tags, back = t.oneway === '-1', one = back || ['yes', '1', 'true'].includes(t.oneway) || t.junction === 'roundabout' || (t.highway === 'motorway' && t.oneway !== 'no');
    const nodes = (back ? w.nodes.slice().reverse() : w.nodes).filter(n => at.has(n)), speed = (parseInt(t.maxspeed) || SPEED[t.highway]) / 3.6 / (t.access === 'private' ? PRIVATE_SLOWDOWN : 1);
    let from = nodes[0], len = 0, parts = [];
    for (let i = 1; i < nodes.length; i++) {
      const [ax, ay] = at.get(nodes[i - 1]), [bx, by] = at.get(nodes[i]), d = Math.hypot(bx - ax, by - ay);
      parts.push([ax, ay, bx, by, len, d]); len += d;
      if (uses.get(nodes[i]) < 2) continue;
      const id = edges.push({ u: vertex(from), v: vertex(nodes[i]), len, speed, one }) - 1;
      for (const p of parts) for (let x = Math.floor(Math.min(p[0], p[2]) / CELL); x <= Math.floor(Math.max(p[0], p[2]) / CELL); x++)
        for (let y = Math.floor(Math.min(p[1], p[3]) / CELL); y <= Math.floor(Math.max(p[1], p[3]) / CELL); y++) { const k = x + ',' + y; if (!grid.has(k)) grid.set(k, []); grid.get(k).push([id, ...p]); }
      from = nodes[i]; len = 0; parts = [];
    }
  }

  const V = index.size, links = (flip) => { // compact lists of roads leaving (or, flipped, entering) each junction
    const out = Array.from({ length: V }, () => []);
    edges.forEach((e, i) => { const s = e.len / e.speed; out[flip ? e.v : e.u].push(flip ? e.u : e.v, s, e.len); if (!e.one) out[flip ? e.u : e.v].push(flip ? e.v : e.u, s, e.len); });
    return out;
  };
  const out = links(false);
  // Keep only junctions that can be reached from a main road and lead back to it, so nobody starts on a cut-off lane.
  const hub = edges.find(e => e.speed * 3.6 >= 55 && !e.one)?.u ?? 0, reach = g => { const seen = new Uint8Array(V), q = [hub]; seen[hub] = 1; while (q.length) { const l = g[q.pop()]; for (let i = 0; i < l.length; i += 3) if (!seen[l[i]]) { seen[l[i]] = 1; q.push(l[i]); } } return seen; };
  const a = reach(out), b = reach(links(true)), good = i => a[i] && b[i];

  // The nearest spot on a usable road to a [lat, lon] point.
  function snap([lat, lon]) {
    const px = lon * KX, py = lat * KY, cx = Math.floor(px / CELL), cy = Math.floor(py / CELL);
    let best = null;
    for (let r = 0; r < 12 && !(best && best.away < (r - 1) * CELL); r++)
      for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
        for (const [id, ax, ay, bx, by, start, d] of grid.get(x + ',' + y) || []) {
          const e = edges[id]; if (!good(e.u) || !good(e.v)) continue;
          const f = d ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / (d * d))) : 0;
          const away = Math.hypot(ax + f * (bx - ax) - px, ay + f * (by - ay) - py);
          if (!best || away < best.away) best = { away, id, e, off: start + f * d };
        }
      }
    return best;
  }

  const time = new Float64Array(V), dist = new Float64Array(V), heapN = new Int32Array(V * 6), heapT = new Float64Array(V * 6);
  // Metres from one snapped spot to each of the others.
  function from(s, ends) {
    time.fill(Infinity); let size = 0;
    const push = (n, t, d) => { if (t >= time[n]) return; time[n] = t; dist[n] = d; let i = size++; while (i) { const p = (i - 1) >> 1; if (heapT[p] <= t) break; heapT[i] = heapT[p]; heapN[i] = heapN[p]; i = p; } heapT[i] = t; heapN[i] = n; };
    push(s.e.v, (s.e.len - s.off) / s.e.speed, s.e.len - s.off);
    if (!s.e.one) push(s.e.u, s.off / s.e.speed, s.off);
    while (size) {
      const n = heapN[0], t = heapT[0], lastT = heapT[--size], lastN = heapN[size];
      let i = 0; for (;;) { let c = 2 * i + 1; if (c >= size) break; if (c + 1 < size && heapT[c + 1] < heapT[c]) c++; if (heapT[c] >= lastT) break; heapT[i] = heapT[c]; heapN[i] = heapN[c]; i = c; }
      heapT[i] = lastT; heapN[i] = lastN;
      if (t > time[n]) continue;
      const l = out[n], d = dist[n]; for (let k = 0; k < l.length; k += 3) push(l[k], t + l[k + 1], d + l[k + 2]);
    }
    return ends.map(x => {
      const e = x.e, options = [[time[e.u] + x.off / e.speed, dist[e.u] + x.off]];
      if (!e.one) options.push([time[e.v] + (e.len - x.off) / e.speed, dist[e.v] + e.len - x.off]);
      if (x.id === s.id && (!e.one || x.off >= s.off)) options.push([Math.abs(x.off - s.off) / e.speed, Math.abs(x.off - s.off)]);
      const [t, d] = options.sort((p, q) => p[0] - q[0])[0];
      return t === Infinity ? null : Math.round(d);
    });
  }
  return { snap, from, junctions: V, edges: edges.length };
};
