// Test sessions, opened with ?test. The tester's own pick is locked in before any score is shown.
// The feedback file leaves out coordinates and the names of work and friends' places.
import { $, esc } from './helpers.js';
import { st, app, TEST, save, startOver, update } from './state.js';
import { id } from './location.js';
import { drawBar } from './results.js';

const snapshot = () => ({
  weights: { ...st.weights },
  preset: st.preset || 'custom',
  walk: st.walk,
  mode: st.mode,
  flats: app.results.map((r, i) => ({
    name: r.f.name,
    rank: i + 1,
    score: r.score,
    missed: r.fails.length,
    thinData: r.thin,
    trips: r.trips.map(t => ({ kind: t.kind, min: t.min, max: t.max })),
    parts: r.parts.map(p => ({ key: p.key, score: p.score, ...(p.ola ? { source: 'ola' } : { within: p.within }) })),
  })),
});

const options = (values, chosen) => values.map(v => `<option value="${esc(v)}" ${v === (chosen || '') ? 'selected' : ''}>${esc(v) || 'Choose'}</option>`).join('');
const flatOptions = chosen => options(['', ...new Set(st.flats.map(f => f.name))], chosen);

const before = t => `<p class="h">Add 2 to 4 flats, choose what matters nearby, then answer this before seeing any scores.</p>
  <label for="tcode">Tester code, not a name</label><input type="text" id="tcode" data-t="code" value="${esc(t.code || '')}" placeholder="T1">
  <label for="tgut">Which would you pick today?</label><select id="tgut" data-t="gut">${flatOptions(t.gut)}</select>
  <label for="twhy">Why that one?</label><input type="text" id="twhy" data-t="why" value="${esc(t.why || '')}">
  <p class="row"><button class="b" id="treveal">Show scores</button></p>`;

const after = t => `<p class="h">Tester ${esc(t.code)} picked ${esc(t.gut)} before seeing scores. Read the results below, open each flat to say if you would live there, then finish here.</p>
  <label for="tfinal">Which would you pick now?</label><select id="tfinal" data-t="final">${flatOptions(t.final)}</select>
  <label for="tsense">Does the top result make sense to you?</label><select id="tsense" data-t="sense">${options(['', 'Yes', 'Partly', 'No'], t.sense)}</select>
  <label for="tmiss">What would decide it for you that is not shown here?</label><input type="text" id="tmiss" data-t="missing" value="${esc(t.missing || '')}">
  <p class="row"><button class="b" id="tsave">Download feedback</button><button class="b2" id="tnext">Start next tester</button></p>`;

export function drawTest() {
  if (!TEST) return;
  const t = st.t;
  $('test').hidden = false;
  document.body.classList.toggle('blind', !t.first && st.flats.length > 0); // hides the scores
  $('test').innerHTML = '<h2>Test session</h2>' + (t.first ? after(t) : before(t)) + '<p class="err" id="terr" role="alert"></p>';
  drawBar();
  allowReveal();
}

// "Show scores" works only once everything before it is answered.
function allowReveal() {
  const b = $('treveal'), t = st.t;
  if (!b) return;
  const picked = st.flats.length > 1 && st.flats.some(f => f.name === t.gut);
  b.disabled = !(t.code?.trim() && picked && app.results && Object.values(st.weights).some(Boolean));
}

function reveal() {
  if (!app.results) return;
  st.t.first = snapshot();
  st.t.started = new Date().toISOString();
  save();
  drawTest();
}

function download() {
  const t = st.t;
  if (!app.results || !t.final || !t.sense) return $('terr').textContent = 'Answer the two questions above first.';
  const feedback = {
    version: 1,
    code: t.code.trim(),
    started: t.started,
    saved: new Date().toISOString(),
    gutPick: t.gut,
    gutWhy: t.why || '',
    finalPick: t.final,
    topMakesSense: t.sense,
    missing: t.missing || '',
    first: t.first,
    end: snapshot(),
    verdicts: st.flats.map(f => ({ name: f.name, liveHere: st.fb[id(f)]?.v || '', scoreMissed: st.fb[id(f)]?.n || '' })),
  };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(feedback, null, 1)], { type: 'application/json' }));
  a.download = 'feedback-' + (feedback.code.replace(/[^\w-]/g, '') || 'tester') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  t.downloaded = true;
  save();
  $('terr').textContent = '';
}

function nextTester() {
  const t = st.t;
  if (!t.downloaded && !t.skip) {
    t.skip = true;
    return $('terr').textContent = 'This session is not downloaded. Press again to discard it.';
  }
  startOver();
  update();
}

export function connectTest() {
  $('test').oninput = e => {
    const k = e.target.dataset.t;
    if (k) { st.t[k] = e.target.value; save(); allowReveal(); }
  };
  $('test').onclick = e => ({ treveal: reveal, tsave: download, tnext: nextTester })[e.target.id]?.();
}
