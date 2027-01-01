// The map, with pins for flats (their letters), work (W) and friends (F).
import { $, esc } from './helpers.js';
import { st } from './state.js';
import { nearName } from './location.js';
import { dot } from './flats.js';
const L = window.L; // Leaflet, loaded in index.html

let map, layer, openFlat;
const pin = html => L.divIcon({ className: '', html, iconSize: [32, 32], iconAnchor: [16, 16] });

// onPick: a new flat was tapped on the map. onOpen: a flat's pin was tapped.
export function startMap(onPick, onOpen) {
  openFlat = onOpen;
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
    L.marker([p.lat, p.lon], { icon: pin(`<span class="dot pin other">${p.kind === 'work' ? 'W' : 'F'}</span>`) }).bindTooltip(esc(p.label)).addTo(layer);
  }
  st.flats.forEach((f, i) => {
    bounds.push([f.lat, f.lon]);
    // The circle is roughly how far you can walk in the chosen time.
    L.circle([f.lat, f.lon], { radius: st.walk / 60 * 4800 / 1.3, color: '#5b1f78', weight: 2, fillOpacity: .08, interactive: false }).addTo(layer);
    L.marker([f.lat, f.lon], { icon: pin(dot(i, 'pin')), zIndexOffset: 500, title: f.name }).bindTooltip(esc(f.name)).on('click', () => openFlat(i)).addTo(layer);
  });
  if (bounds.length) map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
}
