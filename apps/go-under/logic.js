// logic.js: the pure functions of Go under. No page, no network, no clock:
// everything comes in as arguments, so tests.js can check it with plain data.

// --- 1. The map as a graph ---------------------------------------------------
// A graph is places (nodes) plus connections (edges). We store it as an
// "adjacency list": for each place id, the list of places you can reach in one
// step, and how (walking inside, or riding the métro one stop).
function buildGraph(places, walkLinks, metroLines) {
  // Object.create(null) makes an object with NO hidden parent. A plain {} has
  // one, and "__proto__" is a special name on it: graph['__proto__'] = []
  // changed that parent instead of adding a place, so a place with that id
  // was lost. With no parent, every id is just a normal key.
  const graph = Object.create(null);
  for (const place of places) {
    graph[place.id] = [];
  }

  function connect(a, b, how) {
    // A typo in data/reso.js should fail loudly, not quietly drop a link.
    if (!Object.hasOwn(graph, a) || !Object.hasOwn(graph, b)) {
      throw new Error('Unknown place in link: ' + a + ' / ' + b);
    }
    graph[a].push({ to: b, how: how });
    graph[b].push({ to: a, how: how });
  }

  for (const link of walkLinks) {
    connect(link.a, link.b, 'walk');
  }
  for (const line of metroLines) {
    // Neighbours in the list are one stop apart.
    for (let i = 0; i + 1 < line.stations.length; i++) {
      connect(line.stations[i], line.stations[i + 1], line.name);
    }
  }
  return graph;
}

// --- 2. Finding a route: breadth-first search ---------------------------------
// Explore every place 1 step away, then every place 2 steps away, and so on.
// The first time we reach the goal, no shorter route exists (we would have
// found it in an earlier round). "cameFrom" remembers how we got to each place,
// so we can walk backwards from the goal to rebuild the route.
// Returns a list of steps [{ from, to, how }], [] if from === to,
// or null if there's no indoor route.
function findRoute(graph, fromId, toId) {
  // Object.hasOwn, not graph[id]: every object also "has" built-in names like
  // "constructor", which aren't places.
  if (!Object.hasOwn(graph, fromId) || !Object.hasOwn(graph, toId)) return null;
  if (fromId === toId) return [];

  const cameFrom = Object.create(null); // place id -> the step that reached it (no hidden parent, see buildGraph)
  cameFrom[fromId] = null;
  const queue = [fromId];       // places to explore, oldest first

  while (queue.length > 0) {
    // shift() takes from the FRONT of the list and push() adds to the BACK, so
    // places are explored in the order they were found. That "first in, first
    // out" order is what makes this breadth-first.
    const current = queue.shift();
    for (const edge of graph[current]) {
      if (Object.hasOwn(cameFrom, edge.to)) continue;   // already reached, by a route as short or shorter
      cameFrom[edge.to] = { from: current, to: edge.to, how: edge.how };
      if (edge.to === toId) {
        // Walk backwards from the goal, then flip the list.
        const steps = [];
        let step = cameFrom[toId];
        // The start place was stored as null, so the loop stops there.
        while (step) {
          steps.push(step);
          step = cameFrom[step.from];
        }
        return steps.reverse();
      }
      queue.push(edge.to);
    }
  }
  return null;
}

// A métro stop and a walk both count as one step, so findRoute can pick a ride
// when walking takes just as many steps. A ride costs a ticket and a wait, so
// on a tie we walk. walkGraph is the same map without the métro lines.
function chooseRoute(graph, walkGraph, fromId, toId) {
  const route = findRoute(graph, fromId, toId);
  const walkRoute = findRoute(walkGraph, fromId, toId);
  if (walkRoute !== null && walkRoute.length <= route.length) return walkRoute;
  return route;
}

// --- 3. Turning steps into sentences ------------------------------------------
// Back-to-back rides on the same line become one sentence ("3 stops").
// Returns [{ how: 'walk' or the line's name, text: 'Walk inside from ...' }].
function describeRoute(steps, places) {
  const nameOf = Object.create(null); // no hidden parent, so any id works (see buildGraph)
  for (const place of places) nameOf[place.id] = place.name;

  const lines = [];
  let i = 0;
  while (i < steps.length) {
    const step = steps[i];
    if (step.how === 'walk') {
      lines.push({ how: 'walk', text: 'Walk inside from ' + nameOf[step.from] + ' to ' + nameOf[step.to] + '.' });
      i += 1;
      continue;
    }
    // A métro ride: keep going while the next step is the same line.
    let stops = 1;
    while (i + stops < steps.length && steps[i + stops].how === step.how) {
      stops += 1;
    }
    const lastStep = steps[i + stops - 1];
    lines.push({
      how: step.how,
      text: 'Take the ' + step.how + ' from ' + nameOf[step.from] + ' to ' +
        nameOf[lastStep.to] + ', ' + stops + (stops === 1 ? ' stop.' : ' stops.'),
    });
    i += stops;
  }
  return lines;
}

// --- 4. Is it a "go under" day? ------------------------------------------------
// Change these to taste. Feels-like is the temperature with wind chill.
const COLD_FEELS_LIKE_C = -15;   // at or below this, go under
const RAIN_MM_PER_HOUR = 0.5;    // at or above this, go under
const SNOW_CM_PER_HOUR = 0.2;    // at or above this, go under
const HOURS_AHEAD = 3;           // look at this hour and the next 2

// The hour we're in, written the way Open-Meteo writes its times
// ("2026-12-11T18:00"). Always in Montreal time, because we ask Open-Meteo for
// Montreal time, even if the phone or laptop is set to another time zone.
// Intl.DateTimeFormat is the browser's built-in date formatter; formatToParts
// hands back the year, month, day and hour as separate pieces.
function currentHourKey(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type).value;
  return get('year') + '-' + get('month') + '-' + get('day') + 'T' + get('hour') + ':00';
}

// hourly = Open-Meteo's "hourly" object: lists of the same length, one value
// per hour: time, apparent_temperature (°C, at that moment), precipitation
// (mm) and snowfall (cm). Careful: rain and snow at a time are what fell in
// the hour BEFORE it, so the hour from 18:00 to 19:00 is stored at 19:00.
// Returns { goUnder: true/false, reasons: [...] }, or goUnder: null when the
// forecast has nothing for the hours we care about.
function weatherVerdict(hourly, hourKey) {
  if (!hourly || !Array.isArray(hourly.time)) {
    return { goUnder: null, reasons: ['No forecast.'] };
  }
  const start = hourly.time.indexOf(hourKey);   // exact match, -1 if missing
  if (start === -1) {
    return { goUnder: null, reasons: ["The forecast doesn't cover this hour."] };
  }

  // Read one value; anything that isn't a number (null, missing list) is null.
  function value(list, i) {
    return list && typeof list[i] === 'number' ? list[i] : null;
  }

  const reasons = [];
  // Counts real numbers we read. If it stays 0, the forecast was empty, and
  // "no reasons" would wrongly mean "fine outside".
  let numbersSeen = 0;
  // Math.min stops us at the end of the forecast if fewer than 3 hours are left.
  const end = Math.min(start + HOURS_AHEAD, hourly.time.length);
  for (let i = start; i < end; i++) {
    // A broken hour (not text) ends the forecast there, like the end of the
    // list does. Before, .slice() on it threw and we lost the whole verdict.
    if (typeof hourly.time[i] !== 'string') break;
    const feels = value(hourly.apparent_temperature, i);
    if (feels !== null) {
      numbersSeen += 1;
      if (feels <= COLD_FEELS_LIKE_C) {
        // slice(11, 16) cuts "18:00" out of "2026-12-11T18:00" (characters 11 to 15).
        reasons.push('Feels like ' + Math.round(feels) + ' °C at ' + hourly.time[i].slice(11, 16) + '.');
      }
    }
    // What falls during this hour is stored at the next hour (see above).
    if (i + 1 >= hourly.time.length || typeof hourly.time[i + 1] !== 'string') continue;
    const between = ' from ' + hourly.time[i].slice(11, 16) + ' to ' + hourly.time[i + 1].slice(11, 16) + '.';
    const snow = value(hourly.snowfall, i + 1);
    const rain = value(hourly.precipitation, i + 1);
    if (snow !== null || rain !== null) numbersSeen += 1;
    if (snow !== null && snow >= SNOW_CM_PER_HOUR) {
      reasons.push('Snow, ' + snow + ' cm' + between);
    } else if (rain !== null && rain >= RAIN_MM_PER_HOUR) {
      // Open-Meteo counts melted snow as precipitation too, so only call it
      // rain when it isn't already reported as snow.
      reasons.push('Rain, ' + rain + ' mm' + between);
    }
  }
  if (numbersSeen === 0) {
    return { goUnder: null, reasons: ['The forecast is empty for the next 3 hours.'] };
  }
  return { goUnder: reasons.length > 0, reasons: reasons };
}

// ---------- Screen readers (accessibility pass 2) ----------

// A screen reader only reads a live region (role="status") when its text
// CHANGES. Swapping From and To gives the same "3 steps, all inside." as
// before, which would be silent: a no-break space at the end makes the text
// new for the browser and the same to the ear.
function freshMessage(previous, next) {
  if (next === '') return '';
  return previous === next ? next + '\u00a0' : next;
}

// The one line said aloud when the route changes. The full list stays on
// screen and is NOT read out each time (before, every step was read on every
// change of From or To); a screen reader can walk the list when it wants to.
function routeSummary(lines) {
  const count = lines.length + (lines.length === 1 ? ' step' : ' steps') + ', all inside.';
  return count;
}

if (typeof module !== 'undefined') {
  module.exports = { buildGraph, findRoute, chooseRoute, describeRoute, currentHourKey, weatherVerdict, freshMessage, routeSummary };
}
