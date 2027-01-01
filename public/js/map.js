// The map, with pins for flats (numbers), work (W) and friends (F).
import { $, esc } from './helpers.js';
import { st } from './state.js';
import { nearName } from './location.js';
const L = window.L; // Leaflet, loaded in index.html

let map, layer;
const pin = (text, other) => L.divIcon({ className: '', html: `<div class="pin ${other ? 'o' : ''}">${text}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });

export function startMap(onPick) {
  if (!L) return $('map').textContent = 'The map could not load. Results below still work.';
  map = L.map('map', { scrollWheelZoom: false }).setView([12.96, 77.62], 11);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  layer = L.layerGroup().addTo(map);
  map.on('click', e => {
    const point = { lat: e.latlng.lat, lon: e.latlng.lng };
    onPick({ ...point, name: nearName(point) });
  });
}

export function drawMap() {
  if (!map) return;
  layer.clearLayers();
  const bounds = [];
  for (const p of st.places) {
    bounds.push([p.lat, p.lon]);
    L.marker([p.lat, p.lon], { icon: pin(p.kind === 'work' ? 'W' : 'F', true) }).bindTooltip(esc(p.label)).addTo(layer);
  }
  st.flats.forEach((f, i) => {
    bounds.push([f.lat, f.lon]);
    // The circle is roughly how far you can walk in the chosen time.
    L.circle([f.lat, f.lon], { radius: st.walk / 60 * 4800 / 1.3, color: '#5b1f78', weight: 2, fillOpacity: .08, interactive: false }).addTo(layer);
    L.marker([f.lat, f.lon], { icon: pin(i + 1), zIndexOffset: 500 }).bindTooltip(esc(f.name)).addTo(layer);
  });
  if (bounds.length) map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
}
