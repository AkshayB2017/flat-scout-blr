# NeighbourhoodAnalyzer

Compare flats by what they are really near: metro, buses, food, groceries, parks, hospitals, work and friends. Say how you live, add up to 4 flats, and see a score for each with the reasons behind it.

This is an early trial. Travel times are estimates and the scoring weights are starting guesses.

## Run it

Needs [Node.js](https://nodejs.org) 20 or newer. There is nothing to install or build.

```
npm start
```

Then open http://localhost:5178. It runs on your own computer only.

| Command | What it does |
|---|---|
| `npm test` | Runs the checks. Run `npm install` once first to include the Cloudflare ones |
| `npm run cloudflare` | Runs the Cloudflare version on your computer, after `npm install`. On Windows, keep the project in a folder with a short path |
| `npm run feedback` | Summarises user test files in `feedback/` |
| `npm run data` | Rebuilds the places file from downloaded map data |

## Ola Maps (optional)

Adds travel times with current traffic and popular places nearby. Copy `.env.example` to `.env` and put your key there, then restart the app. `.env` is ignored by git, so never commit a key. Without one, the app runs on OpenStreetMap alone.

## Refresh the map data

In a bash shell, run `scripts/fetch.sh <group> https://overpass-api.de/api/interpreter` for each of `transit`, `food`, `shops`, `services`, `offices` and `areas`, one at a time. Then run `npm run data`, which also asks the public road server for distances between suburbs and work sites.

## Where things are

Front end, in `public/`. Refresh the page to see an edit.

| To change | Edit |
|---|---|
| Page layout and fixed text, link preview | `index.html` |
| About, privacy, contact and "not found" pages | `about.html`, `privacy.html`, `contact.html`, `404.html` |
| Icon and link picture | `icon.svg`, `icon-180.png`, `preview.png` (made from `scripts/preview-image.html`) |
| Colours, spacing, fonts | `styles.css` |
| Score rules, travel assumptions, when Ola's places are used | `scoring.js` |
| Presets, example flats, limits on flats and places | `js/config.js` |
| Questionnaire and search boxes | `js/form.js` |
| Verdict, flat summaries, comparison table, phone bar | `js/results.js` |
| Full details of each flat | `js/cards.js` |
| What the table highlights, strengths and weaknesses, pin letters | `js/compare.js` |
| Icons, and the Undo message | `js/icons.js`, `js/toast.js` |
| Each flat's letter and colour | `js/flats.js` |
| Map | `js/map.js` |
| Ola times and places in the details | `js/ola.js` |
| Test sessions and the feedback file | `js/testing.js` |
| Calls to the server | `js/api.js` |
| Stored road distances, and unpacking the place files | `js/roads.js`, `js/places.js` |
| What happens on each change, and in what order | `js/main.js` |
| Saved choices | `js/state.js` |

Back end, in `server/`. Restart with `npm start` to see an edit. `server.js` only starts it.

| To change | Edit |
|---|---|
| Limits, service addresses, allowed sites | `config.js`. Copy any change to allowed sites into `public/_headers` |
| Add or rename an address such as `/api/roads` | `api.js` |
| How each host runs it | `app.js` and `static.js` (Render and your computer), `cloudflare.mjs` (Cloudflare) |
| What an address checks and returns | `routes/` |
| How an outside service is called | `services/` |

To swap a provider, change its file in `services/` and keep what it returns the same.

Everything else:

- `data/blr.json`: Bengaluru places, areas and work sites. The page loads smaller copies, `public/places.json` and `public/names.json`
- `public/roads/`: road distances from each listed area to every listed area and work site, used before asking the road server
- `data/roads.json`: the part of those distances that came from the OSRM route server
- `scripts/`: rebuild the data, in this order: `fetch.sh`, `build-data.js`, `build-roads.js`
- `test/`: checks
- [PLAN.md](PLAN.md): feasibility, costs and MVP plan
- [TESTING.md](TESTING.md): how to run a user test

## Put it online

`render.yaml` sets up a free [Render](https://render.com) web service:

1. Sign in to Render and choose **New > Blueprint**.
2. Connect this repository.
3. Paste your Ola key when asked for `OLA_MAPS_API_KEY`, or leave it blank to run without Ola.

The free service sleeps after 15 minutes without visitors, and the next visit takes about a minute to wake it.

### Cloudflare instead

The same app also runs on Cloudflare's free Workers plan, which does not sleep. It is ready but not in use yet. `wrangler.jsonc` has the settings. To move:

1. Create a free Cloudflare account, then run `npm install` and `npx wrangler login`.
2. Run `npx wrangler deploy`. It prints the new web address.
3. Run `npx wrangler secret put OLA_MAPS_API_KEY` and paste your key when asked.
4. Put the new address in the link preview lines of `public/index.html`, change Render to Cloudflare in `public/privacy.html`, and deploy again.
5. Check that address search works there. OpenStreetMap's free search may treat requests from a large shared host differently.

Both hosts use the same Ola allowance but count it separately, so turn Render off soon after moving.

### Limits

Built-in limits, changed with environment variables: 60 API calls a minute per visitor (`RATE_PER_MIN`), and 3,000 Ola travel-time pairs and 3,000 Ola place searches a day for everyone together (`OLA_PER_DAY`). On Render the counters restart when the server does, so check usage in the Ola console too.

**Small audiences only.** Address search, routing and map tiles use free public servers meant for light, non-commercial use. Replace them before promoting the site or charging for it.

## Licence

The code is free to copy, change and reuse under the [MIT licence](LICENSE). The place and road data is not covered by it: see below.

## Data

Places and road data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/). If you share a changed copy of the data, credit them and keep the same licence.
