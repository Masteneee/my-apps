// app.js: the page. Reads the two dropdowns, shows the indoor route, and
// loads the weather. All the thinking happens in logic.js.

const graph = buildGraph(PLACES, WALK_LINKS, METRO_LINES);
const walkGraph = buildGraph(PLACES, WALK_LINKS, []);   // the same map without the métro (see chooseRoute)
const fromSelect = document.getElementById('from');
const toSelect = document.getElementById('to');

// Montreal downtown, for the forecast. No API key needed.
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast' +
  '?latitude=45.5017&longitude=-73.5673' +
  '&hourly=apparent_temperature,precipitation,snowfall' +
  '&timezone=America%2FToronto&forecast_days=2';

// localStorage can be missing or blocked (private mode), so every use is
// wrapped in try/catch: the page must still work without it.
function loadPicks() {
  try {
    return JSON.parse(localStorage.getItem('go-under-picks')) || {};
  } catch (error) {
    return {};
  }
}
function savePicks() {
  try {
    localStorage.setItem('go-under-picks', JSON.stringify({ from: fromSelect.value, to: toSelect.value }));
  } catch (error) {
    // Not saved; nothing else to do.
  }
}

// Fill both dropdowns, sorted by name the French way (É next to E).
function fillSelects() {
  const sorted = PLACES.slice().sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  for (const select of [fromSelect, toSelect]) {
    for (const place of sorted) {
      const option = document.createElement('option');
      option.value = place.id;
      option.textContent = place.name;
      select.appendChild(option);
    }
  }
  // Only reuse saved picks that still exist in the data.
  const picks = loadPicks();
  fromSelect.value = Object.hasOwn(graph, picks.from) ? picks.from : 'mcgill';
  toSelect.value = Object.hasOwn(graph, picks.to) ? picks.to : 'gare-centrale';
}

// The summary line is the live region; freshMessage (logic.js) makes the same
// sentence twice in a row still be read (swap, then swap back).
function setSummary(summary, text) {
  summary.textContent = freshMessage(summary.textContent, text);
}

function showRoute() {
  const summary = document.getElementById('summary');
  const list = document.getElementById('route');
  list.replaceChildren();   // empty the old route

  const steps = chooseRoute(graph, walkGraph, fromSelect.value, toSelect.value);
  if (steps === null) {
    setSummary(summary, 'No indoor route found between these two. Dress warm.');
    return;
  }
  if (steps.length === 0) {
    setSummary(summary, "That's the same place. Pick a different To.");
    return;
  }
  const lines = describeRoute(steps, PLACES);
  setSummary(summary, routeSummary(lines));
  for (const line of lines) {
    const item = document.createElement('li');
    // "green line" -> class "green-line", so style.css can colour it.
    // replace() with a string only changes the FIRST space; line names have one.
    item.className = line.how.replace(' ', '-');
    item.textContent = line.text;   // textContent, never innerHTML: data stays text
    list.appendChild(item);
  }
}

// AbortSignal.timeout() is new (Safari 16+). On an older iPhone it doesn't
// exist, so calling it would throw and the forecast would ALWAYS fail. Then we
// build the same thing by hand: a controller we abort after ms milliseconds.
function timeoutSignal(ms) {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

// When the forecast was last loaded. The verdict covers "the next 3 hours", so
// a tab left open since the morning would show an old answer.
let weatherLoadedAt = 0;
let weatherLoading = false;    // true while we wait for the forecast
let retryWhenDone = false;     // you came back during that wait

async function showWeather() {
  weatherLoadedAt = Date.now();
  weatherLoading = true;
  const box = document.getElementById('weather');
  const title = document.createElement('p');
  title.className = 'weather-title';
  let verdict;
  try {
    // Give up after 10 seconds instead of showing "Checking…" forever.
    const response = await fetch(FORECAST_URL, { signal: timeoutSignal(10000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    verdict = weatherVerdict(data.hourly, currentHourKey(new Date()));
  } catch (error) {
    verdict = { goUnder: null, reasons: ["Couldn't load the forecast. The routes still work."] };
    // 0 means "never loaded", so coming back to the tab tries again right away
    // instead of after 30 minutes (you may have had no signal in the métro).
    weatherLoadedAt = 0;
  }

  // Three states, three classes: true -> 'under', false -> 'outside', null
  // (unknown) -> 'unknown'. style.css colours the sign's top bar from these.
  box.className = 'weather ' + (verdict.goUnder === true ? 'under' : verdict.goUnder === false ? 'outside' : 'unknown');
  if (verdict.goUnder === true) title.textContent = 'Go under.';
  else if (verdict.goUnder === false) title.textContent = 'Fine outside for the next 3 hours.';
  else title.textContent = 'Weather unknown.';

  // replaceChildren removes the old title and old reasons in one go and puts
  // the new title in; the new reasons are added just below. Without it, a
  // second load (coming back to the tab) would pile new reasons under old ones.
  box.replaceChildren(title);
  for (const reason of verdict.reasons) {
    const p = document.createElement('p');
    p.textContent = reason;
    box.appendChild(p);
  }

  weatherLoading = false;
  const retry = retryWhenDone && weatherLoadedAt === 0;   // 0 = this load failed
  retryWhenDone = false;
  if (retry) showWeather();
}

// Loads the forecast again if it is over 30 minutes old or the last load failed.
// If a load is still running, we don't start a second one: we note that you
// came back, and showWeather tries once more if that load ends up failing.
function refreshWeather() {
  if (weatherLoading) retryWhenDone = true;
  else if (Date.now() - weatherLoadedAt > 30 * 60 * 1000) showWeather();
}

fillSelects();
showRoute();
showWeather();

// 'visibilitychange' fires when you switch tabs or lock the phone. We only
// refresh on coming BACK. 'online' fires when the signal returns.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshWeather();
});
window.addEventListener('online', refreshWeather);

fromSelect.addEventListener('change', () => { savePicks(); showRoute(); });
toSelect.addEventListener('change', () => { savePicks(); showRoute(); });
document.getElementById('swap').addEventListener('click', () => {
  const from = fromSelect.value;
  fromSelect.value = toSelect.value;
  toSelect.value = from;
  savePicks();
  showRoute();
});
