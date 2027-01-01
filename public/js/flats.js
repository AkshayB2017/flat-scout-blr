// Each flat's letter and colour, used in the lists, the table and on the map.
import { st } from './state.js';
import { esc } from './helpers.js';
import { letters } from './compare.js';

// A flat keeps its colour when another one is removed.
export function giveColours() {
  const taken = new Set();
  for (const f of st.flats) {
    if (f.colour === undefined || taken.has(f.colour)) f.colour = undefined;
    else taken.add(f.colour);
  }
  for (const f of st.flats) {
    if (f.colour !== undefined) continue;
    f.colour = [0, 1, 2, 3].find(c => !taken.has(c));
    taken.add(f.colour);
  }
}

export const dot = (i, extra = '') => `<span class="dot dot${st.flats[i].colour} ${extra}" aria-hidden="true">${esc(letters(st.flats.map(f => f.name))[i])}</span>`;
