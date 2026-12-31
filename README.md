# Flat scout Bengaluru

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
| `npm test` | Runs the checks |
| `npm run feedback` | Summarises user test files in `feedback/` |
| `npm run data` | Rebuilds the places file from downloaded map data |

## Ola Maps (optional)

Adds travel times with current traffic and popular places nearby. Copy `.env.example` to `.env` and put your key there. `.env` is ignored by git, so never commit a key. Without one, the app runs on OpenStreetMap alone.

## Refresh the map data

In a bash shell, run `scripts/fetch.sh <group> https://overpass-api.de/api/interpreter` for each of `transit`, `food`, `shops`, `services` and `areas`, one at a time. Then run `npm run data`.

## Where things are

- `server.js`: local server, address search, routing and Ola calls
- `public/`: the page and the scoring (`scoring.js`)
- `data/blr.json`: Bengaluru places snapshot, copied to `public/`
- `test/`: checks
- [PLAN.md](PLAN.md): feasibility, costs and MVP plan
- [TESTING.md](TESTING.md): how to run a user test

## Put it online

`render.yaml` sets up a free [Render](https://render.com) web service:

1. Sign in to Render and choose **New > Blueprint**.
2. Connect this repository.
3. Paste your Ola key when asked for `OLA_MAPS_API_KEY`, or leave it blank to run without Ola.

The free service sleeps after 15 minutes without visitors, and the next visit takes about a minute to wake it.

Built-in limits, changed with environment variables: 60 API calls a minute per visitor (`RATE_PER_MIN`), and 3,000 Ola travel-time pairs and 3,000 Ola place searches a day for everyone together (`OLA_PER_DAY`). The counters restart when the server does, so check usage in the Ola console too.

**Small audiences only.** Address search, routing and map tiles use free public servers meant for light, non-commercial use. Replace them before promoting the site or charging for it.

## Data

Places data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License (ODbL).
