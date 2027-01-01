// Starts the page, and rescores the flats whenever something changes.
import { $, esc } from './helpers.js';
import { st, app, save, setUpdate } from './state.js';
import { placesData, olaStatus } from './api.js';
import { unpack } from './places.js';
import { roadKm } from './roads.js';
import { drawForm, connectForm, connectSearch, addFlat } from './form.js';
import { startMap, drawMap } from './map.js';
import { showMessage, drawAnswer, drawBar, points, connectResults } from './results.js';
import { drawCards, openCard, connectCards } from './cards.js';
import { giveColours } from './flats.js';
import { hideToast } from './toast.js';
import { placesForScore, showTimes, connectOla } from './ola.js';
import { drawTest, connectTest } from './testing.js';
const { scoreFlat } = window.Scoring;

async function update() {
  app.results = null;
  hideToast();
  giveColours();
  save();
  drawForm();
  drawMap();
  drawTest();
  drawBar();
  const run = ++app.run;
  if (!st.flats.length) return showMessage('Add a flat to see what it is near.');

  let roads = null;
  if (st.places.length) {
    $('verdict').textContent = 'Checking travel distances';
    roads = await roadKm(app.data, st.flats, st.places);
  }
  const olaPlaces = await Promise.all(st.flats.map(placesForScore));
  if (run !== app.run) return; // something changed while we waited, so a newer update is running

  // Flats that meet every need come first, then the highest score.
  const results = st.flats
    .map((f, i) => ({ f, i, ...scoreFlat(app.data, f, st, roads?.[i], olaPlaces[i]) }))
    .sort((a, b) => !!a.fails.length - !!b.fails.length || b.score - a.score);
  if (results[0].score === null) return showMessage('Choose what matters to get a score.');

  app.results = results;
  drawTest();
  drawAnswer(results);
  drawCards(results, points);
  if (app.olaOn && st.places.length) showTimes(run);
}

function drawFooter() {
  const ola = text => app.olaOn ? text : '';
  $('foot').innerHTML = `Places © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, snapshot ${esc(app.data.asOf)}. Walks and peak travel times are estimates, not live data. Your answers stay in this browser, but address searches go to OpenStreetMap${ola(' (or Ola Maps if that fails)')}, and exact addresses go to the public OSRM routing service for distances.${ola(' Flat, work and friend locations go to Ola Maps for live times.')} <a href="/privacy">More on privacy</a>.`;
}

setUpdate(update);
connectForm();
connectCards();
connectResults();
connectOla();
connectTest();
giveColours();
drawForm();
startMap(addFlat, openCard);

Promise.all([placesData(), olaStatus()]).then(([data, status]) => {
  app.data = unpack(data);
  app.olaOn = !!status.on;
  drawFooter();
  connectSearch();
  update();
}).catch(() => { $('verdict').textContent = 'Bengaluru data did not load. Refresh to try again.'; });
