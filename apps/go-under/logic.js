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

// A métro stop and a walk both count as one step, so the shortest route often
// takes a ride. But a ride costs a ticket and a wait, and walking is free. So a
// route that is all on foot goes first when it's at most this many steps longer:
const WALK_EXTRA_STEPS = 2;

// Returns { first, other }: the route to suggest, and the other way to go (or
// null when there isn't one). walkGraph is the same map without any trains.
// Examples: McGill to Gare Centrale is 3 steps on foot or 1 by REM, so the walk
// goes first. McGill to Place-des-Arts is 13 on foot or 1 by métro: ride first.
function chooseRoutes(graph, walkGraph, fromId, toId) {
  const shortest = findRoute(graph, fromId, toId);
  const walk = findRoute(walkGraph, fromId, toId);
  if (walk === null) return { first: shortest, other: null };
  const extraSteps = walk.length - shortest.length;
  if (extraSteps === 0) return { first: walk, other: null };
  if (extraSteps <= WALK_EXTRA_STEPS) return { first: walk, other: shortest };
  return { first: shortest, other: walk };
}

// --- 3. Turning steps into sentences ------------------------------------------
// Back-to-back rides on the same line become one sentence ("3 stops").
// Returns one object per line:
//   how    'walk' or the line's name
//   from   the name of the place the line starts at
//   to     the name of the place it ends at
//   label  how you get from one to the other, in a few words ('walk inside')
//   text   the same as one full sentence ('Walk inside from A to B.')
// The page draws from / label / to as a line map (each place written once);
// `text` is the whole thing in one sentence, which the tests read.
function describeRoute(steps, places) {
  const nameOf = Object.create(null); // no hidden parent, so any id works (see buildGraph)
  for (const place of places) nameOf[place.id] = place.name;

  const lines = [];
  let i = 0;
  while (i < steps.length) {
    const step = steps[i];
    if (step.how === 'walk') {
      lines.push({
        how: 'walk',
        from: nameOf[step.from],
        to: nameOf[step.to],
        label: 'walk inside',
        text: 'Walk inside from ' + nameOf[step.from] + ' to ' + nameOf[step.to] + '.',
      });
      i += 1;
      continue;
    }
    // A métro ride: keep going while the next step is the same line.
    let stops = 1;
    while (i + stops < steps.length && steps[i + stops].how === step.how) {
      stops += 1;
    }
    const lastStep = steps[i + stops - 1];
    const stopCount = stops + (stops === 1 ? ' stop' : ' stops');
    lines.push({
      how: step.how,
      from: nameOf[step.from],
      to: nameOf[lastStep.to],
      label: step.how + ', ' + stopCount,
      text: 'Take the ' + step.how + ' from ' + nameOf[step.from] + ' to ' +
        nameOf[lastStep.to] + ', ' + stopCount + '.',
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
// Returns { goUnder: true/false, note: '...', reasons: [...] }, or goUnder: null
// (and no note) when the forecast has nothing for the hours we care about.
//   note     one short line for under the sign's title. It always says how far
//            ahead we looked: the app knows nothing about later than that.
//   reasons  one sentence per cause (cold, snow, rain), only when goUnder is true.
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

  // slice(11, 16) cuts "18:00" out of "2026-12-11T18:00" (characters 11 to 15).
  function clock(i) {
    return hourly.time[i].slice(11, 16);
  }
  // Is the hour that starts at position i a snowy one? (Stored one later, see above.)
  function isSnowy(i) {
    const snow = value(hourly.snowfall, i + 1);
    return snow !== null && snow >= SNOW_CM_PER_HOUR;
  }

  // The sign shows ONE line per cause (cold, snow, rain), not one per hour:
  // before, a cold snowy evening filled it with 6 lines. So the loop only
  // remembers, for each cause, the first and last hour that crossed its
  // threshold (positions in the lists, -1 = never), plus the coldest value.
  // The counts say how many hours crossed it: fewer than "first to last" means
  // there is a better hour in the middle (see `when` below).
  let coldFirst = -1, coldLast = -1, coldCount = 0, coldest = 0;
  let snowFirst = -1, snowLast = -1, snowCount = 0;
  let rainFirst = -1, rainLast = -1, rainCount = 0;
  // What we really got to read, so the note never claims more than that.
  let hoursRead = 0;        // hours looked at: 3, or fewer at the end of the forecast
  let sawFeels = false;     // at least one feels-like temperature
  let sawFalling = false;   // at least one rain or snow number
  // Counts real numbers we read. If it stays 0, the forecast was empty, and
  // "no reasons" would wrongly mean "fine outside".
  let numbersSeen = 0;
  // Math.min stops us at the end of the forecast if fewer than 3 hours are left.
  const end = Math.min(start + HOURS_AHEAD, hourly.time.length);
  for (let i = start; i < end; i++) {
    // A broken hour (not text) ends the forecast there, like the end of the
    // list does. Before, .slice() on it threw and we lost the whole verdict.
    if (typeof hourly.time[i] !== 'string') break;
    hoursRead += 1;
    const feels = value(hourly.apparent_temperature, i);
    if (feels !== null) {
      numbersSeen += 1;
      sawFeels = true;
      if (feels <= COLD_FEELS_LIKE_C) {
        if (coldFirst === -1 || feels < coldest) coldest = feels;
        if (coldFirst === -1) coldFirst = i;
        coldLast = i;
        coldCount += 1;
      }
    }
    // What falls during this hour is stored at the next hour (see above).
    if (i + 1 >= hourly.time.length || typeof hourly.time[i + 1] !== 'string') continue;
    const rain = value(hourly.precipitation, i + 1);
    if (value(hourly.snowfall, i + 1) !== null || rain !== null) {
      numbersSeen += 1;
      sawFalling = true;
    }
    if (isSnowy(i)) {
      if (snowFirst === -1) snowFirst = i;
      snowLast = i;
      snowCount += 1;
    } else if (rain !== null && rain >= RAIN_MM_PER_HOUR) {
      // Open-Meteo counts melted snow as precipitation too, so only call it
      // rain when it isn't already reported as snow.
      if (rainFirst === -1) rainFirst = i;
      rainLast = i;
      rainCount += 1;
    }
  }
  if (numbersSeen === 0) {
    return { goUnder: null, reasons: ['The forecast is empty for the next 3 hours.'] };
  }

  // Adds up what falls from the hour at position `first` to the one at `last`.
  // Every hour in between counts, even a light one under the threshold, so the
  // total is true for the times the sentence gives. `skipSnowy` leaves out the
  // snowy hours (for the rain total: their melted snow is not rain).
  // `> 0` also drops a broken value (NaN), which would turn the sum into NaN.
  // Adding decimals gives things like 2.7000000000000006, so round to 2 places.
  function total(list, first, last, skipSnowy) {
    let sum = 0;
    for (let i = first; i <= last; i++) {
      if (skipSnowy && isSnowy(i)) continue;
      const fell = value(list, i + 1);
      if (fell > 0) sum += fell;
    }
    return Math.round(sum * 100) / 100;
  }

  // The two times of a sentence. `count` is how many hours crossed the
  // threshold between positions `first` and `last`. If that's all of them:
  // "from 18:00 to 21:00." If an hour in the middle stayed under it, "from...
  // to" would promise bad weather the whole way, so: "between 18:00 and 21:00."
  function when(first, last, count, endTime) {
    const noGap = count === last - first + 1;
    return (noGap ? ' from ' : ' between ') + clock(first) + (noGap ? ' to ' : ' and ') + endTime + '.';
  }

  // Each line remembers where it starts (`at`), so the sign can list what hits first.
  const found = [];
  if (coldFirst !== -1) {
    found.push({
      at: coldFirst,
      // One cold hour: say when. Several: the coldest, and from when to when.
      text: coldFirst === coldLast
        ? 'Feels like ' + Math.round(coldest) + ' °C at ' + clock(coldFirst) + '.'
        : 'Feels as cold as ' + Math.round(coldest) + ' °C' + when(coldFirst, coldLast, coldCount, clock(coldLast)),
    });
  }
  if (snowFirst !== -1) {
    found.push({
      at: snowFirst,
      text: 'Snow, ' + total(hourly.snowfall, snowFirst, snowLast, false) + ' cm' + when(snowFirst, snowLast, snowCount, clock(snowLast + 1)),
    });
  }
  if (rainFirst !== -1) {
    found.push({
      at: rainFirst,
      text: 'Rain, ' + total(hourly.precipitation, rainFirst, rainLast, true) + ' mm' + when(rainFirst, rainLast, rainCount, clock(rainLast + 1)),
    });
  }
  // Earliest first. sort() keeps the order above for two that start together.
  found.sort((a, b) => a.at - b.at);
  const reasons = found.map((line) => line.text);

  // How far we looked. Near the end of the forecast that can be under 3 hours.
  const ahead = hoursRead === 1 ? 'the next hour' : 'the next ' + hoursRead + ' hours';
  if (reasons.length > 0) {
    return { goUnder: true, note: 'In ' + ahead + ':', reasons: reasons };
  }
  // "Fine" must stay true: a light rain under the threshold is still rain, so
  // it's "little or no", not "no". And each half is only said when we had its
  // numbers: with no rain or snow data, the note doesn't mention them at all.
  const fine = [];
  if (sawFeels) fine.push('no deep cold');
  if (sawFalling) fine.push('little or no rain or snow');
  const sentence = fine.join(', ') + ' in ' + ahead + '.';
  // The sentence starts with a small letter ("no..." or "little..."): make it a capital.
  return { goUnder: false, note: sentence[0].toUpperCase() + sentence.slice(1), reasons: [] };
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

// "1 step" or "3 steps".
function stepCount(lines) {
  return lines.length + (lines.length === 1 ? ' step' : ' steps');
}

// Is the whole route on foot? every() is true when all the lines pass the test.
function isWalk(lines) {
  return lines.every((line) => line.how === 'walk');
}

// The one line said aloud when the route changes. The full list stays on
// screen and is NOT read out each time (before, every step was read on every
// change of From or To); a screen reader can walk the list when it wants to.
function routeSummary(lines) {
  return stepCount(lines) + ', all inside' + (isWalk(lines) ? ', on foot.' : '.');
}

// The button that opens the other route, e.g. "Or ride: 1 step".
function otherLabel(lines) {
  return (isWalk(lines) ? 'Or walk it all: ' : 'Or ride: ') + stepCount(lines);
}

if (typeof module !== 'undefined') {
  module.exports = { buildGraph, findRoute, chooseRoutes, describeRoute, currentHourKey, weatherVerdict, freshMessage, routeSummary, otherLabel };
}
