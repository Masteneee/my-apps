# Go under

Pick two places in downtown Montreal and see the indoor route between them
(walking inside, riding the métro or the REM), plus whether the next 3 hours are cold,
rainy or snowy enough to stay underground.

## Run it
Open `index.html` in a browser. No install, no server, no API key.
The forecast comes from Open-Meteo, so that part needs internet; the routes
work without it. Your last From and To are remembered in this browser.

The places and indoor links are in `data/reso.js`, each with the Wikipedia page
it comes from. The weather thresholds (-15 °C feels-like, 0.5 mm rain,
0.2 cm snow) are at the top of the weather part of `logic.js`. A walk is suggested before
a ride when it's at most 2 steps longer (`WALK_EXTRA_STEPS`, same file).

## Test it
`node tests.js` (from inside `apps/go-under`) checks the route search, the real
map data and the weather verdict in `logic.js`, clock changes included, plus
random "fuzz" maps and forecasts (odd place ids, broken hours).
