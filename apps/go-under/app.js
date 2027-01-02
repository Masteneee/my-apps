// app.js: the page. Reads the two dropdowns, shows the indoor route, and
// loads the weather. All the thinking happens in logic.js.

const graph = buildGraph(PLACES, WALK_LINKS, METRO_LINES);
const walkGraph = buildGraph(PLACES, WALK_LINKS, []);   // the same map without the métro (see chooseRoutes)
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
  const otherBox = document.getElementById('other');
  list.replaceChildren();   // empty the old route
  otherBox.hidden = true;   // shown again below, only if there is another way
  otherBox.open = false;    // a new trip starts with the other way folded

  const routes = chooseRoutes(graph, walkGraph, fromSelect.value, toSelect.value);
  const steps = routes.first;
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
  drawRoute(list, lines);

  if (routes.other !== null) {
    const otherLines = describeRoute(routes.other, PLACES);
    document.getElementById('other-label').textContent = otherLabel(otherLines);
    const otherList = document.getElementById('other-route');
    otherList.replaceChildren();
    drawRoute(otherList, otherLines);
    otherBox.hidden = false;
  }
}

// Fills one <ol> with a route. Used for the suggested route and the other one.
function drawRoute(list, lines) {
  // Drawn like a line map: each place is written ONCE, next to its dot, with
  // how you leave it underneath ("walk inside", "green line, 4 stops"). Before,
  // every line was a sentence naming two places, so each name appeared twice.
  // A screen reader reads an item as "McGill (métro), walk inside": the place,
  // then how you get to the next one.
  for (const line of lines) {
    // "green line" -> class "green-line", so style.css can colour it.
    // replace() with a string only changes the FIRST space; line names have one at most ("REM" has none).
    list.appendChild(routeItem(line.how.replace(' ', '-'), line.from, line.label));
  }
  // One last item for where you arrive, in words too ("Gare Centrale, you
  // arrive"), so the end of the route isn't only a filled dot.
  list.appendChild(routeItem('arrive', lines[lines.length - 1].to, 'you arrive'));
}

// One stop of the route: <li class="..."><b>place</b><span>how you leave it</span></li>
function routeItem(className, place, label) {
  const item = document.createElement('li');
  item.className = className;
  const name = document.createElement('b');
  name.textContent = place;   // textContent, never innerHTML: data stays text
  item.appendChild(name);
  const how = document.createElement('span');
  how.textContent = label;
  item.appendChild(how);
  return item;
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
  else if (verdict.goUnder === false) title.textContent = 'Fine outside.';
  else title.textContent = 'Weather unknown.';
  // A sign says one short thing, so the title stays short. The small lines
  // under it start with the verdict's note, which says how far ahead we looked
  // ("In the next 3 hours:"), then the reasons. No note when the weather is unknown.
  const lines = verdict.note ? [verdict.note].concat(verdict.reasons) : verdict.reasons;

  // replaceChildren removes the old title and old reasons in one go and puts
  // the new title in; the new reasons are added just below. Without it, a
  // second load (coming back to the tab) would pile new reasons under old ones.
  box.replaceChildren(title);
  for (const reason of lines) {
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
