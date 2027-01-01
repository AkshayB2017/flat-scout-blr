# NeighbourhoodAnalyzer: feasibility and MVP plan (Bengaluru)

Checked 1 January 2027.

## Recommendation

It is feasible, and the MVP does not need Google to start. Use OpenStreetMap (OSM) for "what is nearby", and add Google only where OSM is weak: ratings, opening hours and live traffic. A working trial on OSM data is in this folder.

## 1. Can Google Maps do this?

Yes. Google has separate, cheaper [India pricing](https://developers.google.com/maps/billing-and-pricing/pricing-india) for customers with billing and primary usage in India.

| Need | Google API | Free per month | Then, per 1,000 |
|---|---|---|---|
| Places nearby | Nearby Search Pro | 35,000 | $9.60 |
| With ratings and hours | Nearby Search Enterprise | 7,000 | $10.50 |
| Commute, basic | Route Matrix Essentials | 70,000 | $1.50 |
| Commute, traffic-aware | Route Matrix Pro | 35,000 | $3.00 |
| Address suggestions | Autocomplete Requests | 70,000 | $0.85 |
| Map display | Dynamic Maps | 70,000 | $2.10 |

**What that means per flat.** One report needs about 8 nearby searches, one per category. The free tier covers roughly 4,300 flat reports a month, or 875 with ratings. After that, a report costs about $0.08.

**Limits that shape the design** ([service terms](https://cloud.google.com/maps-platform/terms/maps-service-terms))

- Places content cannot be used with a non-Google map, so Google results cannot go on the current OSM map.
- Places coordinates can be cached for 30 days at most. You cannot build your own permanent places database from Google.
- The Places Aggregate API (area counts) bars uses that lead to scoring an individual in relation to housing. Scoring flats is different from scoring people, but avoid this API until someone qualified has read the clause.
- Nearby Search returns at most 20 places per call, so "how many restaurants are near me" is capped.

## 2. Alternatives

| Option | Good for | Weak at | Cost |
|---|---|---|---|
| **OpenStreetMap** | Metro, bus stops, food, shops, parks. Can be stored | Ratings, hours, newer outskirts | Free, with attribution and share-alike terms on the data |
| **[Ola Maps](https://maps.olakrutrim.com/pricing/details)** | Indian addresses, nearby search, travel time | Data quality not tested here | 100,000 calls per API a month free, then about ₹0.64 per nearby search |
| **Mappls (MapmyIndia)** | Indian addresses | No public per-call price found | Ask sales |
| **BMTC and Metro timetables** ([bus](https://github.com/Vonter/bmtc-gtfs), [metro](https://github.com/Vonter/bmrcl-gtfs)) | Bus frequency, which matters more than bus stops | Unofficial; the bus feed's author warns timings are unreliable | Free |

**Ola Maps is the best next addition, starting with commute times.** What its documents say:

- **Travel times:** the [Distance Matrix API](https://maps.olakrutrim.com/docs/routing-apis/distance-matrix-api) gives near real-time estimates with traffic, billed per flat-and-place pair: 100,000 a month free, then ₹0.199 each. They describe traffic *now*, and I found no documented way to ask for 9 am, so a comparison run at night would look too good.
- **Mixing with other data:** the [terms](https://maps.olakrutrim.com/legal-docs/terms-conditions.pdf) (section 6) allow Ola content alongside other sources if each is clearly labelled. This is looser than Google.
- **No benchmarking:** the same section bars using Ola for "benchmarking of third-party data sets". Do not run Ola against OSM without Ola's written consent.
- **AI limits:** it also bars use with machine learning or AI systems. The current fixed-formula scoring is not that, but a learned model or AI summary of Ola results could be.
- **Storage:** I found no rule allowing results to be cached. Treat them as live-only until Ola confirms.
- **Coverage may overlap:** its attribution rules credit OpenStreetMap, so its places may partly be the same data. Extra coverage in outer areas is unproven.

### How the two are combined

OpenStreetMap does the scoring where it has at least 150 places within 1 km. Below that, which is 71 of 97 suburbs, Ola Maps supplies food, cafes, groceries, bars, buses, health and schools for the score too. Metro, shopping, gyms and parks stay on OpenStreetMap because Ola's lists for them include unopened stations or mislabelled entries. Ola lists more places, so scores in those areas may run high next to others.

Everywhere, Ola Maps also adds a traffic-aware time under each trip and, on request, a separate list of nearby places. Both are labelled "Ola Maps", are fetched live, and do not change the score. Feedback files leave out Ola's place counts and travel times.

The score stays on the fixed peak-hour estimate on purpose: Ola reports traffic at that moment, so the same flat would otherwise score differently at 9 am and 9 pm.

To switch it on, copy `.env.example` to `.env` and put the key there, then refresh the page. Without a key, the app works on OpenStreetMap alone. It was checked with real Ola answers on 1 January 2027. Bus stops, groceries and parks are listed nearest first, the rest by popularity. Metro is left out because Ola lists stations that are not open yet, such as HSR Layout on the Blue Line. Some entries are mislabelled, so treat the list as leads.

## 3. What the Bengaluru trial showed

A snapshot of about 22,600 places, 87 of them metro stations. Counts within 1 km (straight line) of each area's centre:

| Area | Eating out | Cafes | Groceries | Nearest metro |
|---|---|---|---|---|
| Indiranagar | 208 | 59 | 81 | 0.2 km |
| Koramangala | 180 | 47 | 38 | 2.1 km |
| HSR Layout | 109 | 42 | 28 | 1.3 km |
| Jayanagar | 85 | 38 | 35 | 0.3 km |
| Electronic City | 49 | 6 | 10 | 1.2 km |
| Yelahanka | 36 | 10 | 12 | 10.0 km |
| Whitefield | 28 | 4 | 9 | 1.8 km |
| Hebbal | 9 | 0 | 4 | 5.2 km |

- **Central areas are well covered.** The newest Pink Line stations are already in the data.
- **Outer areas look under-mapped.** Hebbal and Whitefield probably have more than this. The app warns when few places are mapped instead of quietly scoring the area low.
- **Live OSM queries are too slow:** 20 to 54 seconds, with some servers failing. The trial uses a stored snapshot, so nearby results are immediate.
- **Commute time is the weakest number.** Road distance is real. Peak time is distance multiplied by an assumed pace (3.4 min/km by car, 2.6 by two-wheeler). Each trip links to live Google traffic to check it.

## 4. What to ask users

Ask only what changes the result. The trial asks these, in this order:

1. **Flats being considered** (up to 4): area name, Google Maps link or a map click.
2. **Where they go often:** work or college, then friends and family, each with a longest acceptable trip.
3. **How they usually travel.**
4. **Closest lifestyle match:** going out often, metro commuter, family with kids, or work from home. This fills in every weight in one tap.
5. **Adjustments:** each category is Skip, Nice, Matters or Must. "Must" flags any flat that misses it.
6. **Longest comfortable walk.**

After the results, ask **"Would you live here?"** and **"What did the score miss?"**. Comparing those answers with the scores shows which weights are wrong.

Do not ask for age, income, religion or exact home addresses. Friends' locations are other people's data, so ask for an area only and keep it on the device. Get advice on India's data protection law (DPDP Act) before storing any of this on a server.

## 5. How scoring works

- **Category:** half for how close the nearest one is, half for how many are within walking range. Metro uses distance only.
- **Trips:** full marks well under the person's limit, falling as the trip gets longer.
- **Overall:** weighted average out of 100. Flats that miss a Must, or exceed the work limit by more than 15%, rank below those that do not.

The weights are my starting guesses. User feedback should replace them.

## 6. MVP plan

| Stage | Build | Move on when |
|---|---|---|
| **0. Trial (done)** | Questionnaire, comparison, map, scoring, feedback on the device | It runs on Bengaluru data |
| **1. Test with people** ([guide](TESTING.md)) | Sit with 8 to 10 people hunting for flats, using areas they know well | At least 7 agree with the top pick, or can say why not |
| **2. Fix the data** | Check Ola's travel times (built, needs a key) against real trips, or use Google if they fall short. Extra places in Hebbal, Whitefield and Yelahanka. Bus frequency | Commutes are within about 20% of real trips |
| **3. Launch small** | Hosted site, shareable comparison link, consented feedback storage, monthly data refresh | People return with a second set of flats |
| **4. Decide what is next** | Rent and listings, safety, water supply, flooding, noise, or a second city | Stage 1 and 3 feedback picks it |

**Before promoting it widely:** replace the public OSM search, routing and map-tile servers with paid or self-hosted ones. They are for light, non-commercial use, which covers a small trial only.

**Leave out of the MVP:** listings scraping, accounts, payments, a mobile app and other cities.

## 7. Main risks

| Risk | Response |
|---|---|
| Sparse data makes good areas look bad | Warning is in place; add a second, separately labelled source in stage 2 |
| Wrong commute times lose trust | Label as estimates, link to live traffic, add traffic data in stage 2 |
| People just use Google Maps | Win on comparing flats side by side against personal needs |
| What decides a flat is not on a map (water, noise, owner) | Ask about it in stage 1 before building more map features |
| Google costs or terms change | Keep OSM as the base and Google as an optional layer |

## Run the trial

`npm start`, then open http://localhost:5178. `npm test` runs the scoring checks. To refresh the data, run `scripts/fetch.sh` for each group (transit, food, shops, services, areas), then `npm run data`.
