// tests.js: checks the pure functions in logic.js. Run it with: node tests.js
const assert = require('assert');
const logic = require('./logic.js');
const { PLACES, WALK_LINKS, METRO_LINES } = require('./data/reso.js');

let passed = 0;
let failed = 0;

// A tiny test runner: if the function throws, the test failed.
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failed += 1;
    console.log('FAIL: ' + name);
    console.log('   ' + error.message.split('\n').join('\n   '));
  }
}

// A small made-up map: A - B - C by walking, C - D by métro, E alone.
const TINY_PLACES = [
  { id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' },
  { id: 'd', name: 'D' }, { id: 'e', name: 'E' },
];
const TINY_WALKS = [{ a: 'a', b: 'b' }, { a: 'b', b: 'c' }];
const TINY_LINES = [{ name: 'green line', stations: ['c', 'd'] }];
const tiny = logic.buildGraph(TINY_PLACES, TINY_WALKS, TINY_LINES);

test('links work both ways', () => {
  assert.deepStrictEqual(logic.findRoute(tiny, 'c', 'a').map((s) => s.to), ['b', 'a']);
});

test('a route mixes walking and the métro', () => {
  const steps = logic.findRoute(tiny, 'a', 'd');
  assert.deepStrictEqual(steps.map((s) => s.how), ['walk', 'walk', 'green line']);
});

test('no indoor route gives null, same place gives []', () => {
  assert.strictEqual(logic.findRoute(tiny, 'a', 'e'), null);
  assert.deepStrictEqual(logic.findRoute(tiny, 'b', 'b'), []);
  assert.strictEqual(logic.findRoute(tiny, 'a', 'nowhere'), null);
});

test('a typo in a link stops buildGraph', () => {
  assert.throws(() => logic.buildGraph(TINY_PLACES, [{ a: 'a', b: 'zz' }], []), /Unknown place/);
});

test('the shortest route wins', () => {
  // Add a shortcut a - c: now a to d is 2 steps, not 3.
  const g = logic.buildGraph(TINY_PLACES, TINY_WALKS.concat([{ a: 'a', b: 'c' }]), TINY_LINES);
  assert.strictEqual(logic.findRoute(g, 'a', 'd').length, 2);
});

test('back-to-back rides on one line become one sentence', () => {
  const steps = [
    { from: 'a', to: 'b', how: 'walk' },
    { from: 'b', to: 'c', how: 'green line' },
    { from: 'c', to: 'd', how: 'green line' },
  ];
  assert.deepStrictEqual(logic.describeRoute(steps, TINY_PLACES).map((l) => l.text), [
    'Walk inside from A to B.',
    'Take the green line from B to D, 2 stops.',
  ]);
  assert.deepStrictEqual(logic.describeRoute([steps[1]], TINY_PLACES), [{
    how: 'green line',
    from: 'B',
    to: 'C',
    label: 'green line, 1 stop',
    text: 'Take the green line from B to C, 1 stop.',
  }]);
});

test('design pass 3: each line also gives its two places and a short label (for the line map)', () => {
  const steps = [
    { from: 'a', to: 'b', how: 'walk' },
    { from: 'b', to: 'c', how: 'green line' },
    { from: 'c', to: 'd', how: 'green line' },
  ];
  const lines = logic.describeRoute(steps, TINY_PLACES);
  assert.deepStrictEqual(lines.map((l) => [l.from, l.label, l.to]), [
    ['A', 'walk inside', 'B'],
    ['B', 'green line, 2 stops', 'D'],
  ]);
  // The page writes each line's `from`, then the last line's `to`: together
  // that must be every stop once, in order, with no gap between two lines.
  for (let i = 1; i < lines.length; i += 1) assert.strictEqual(lines[i].from, lines[i - 1].to);
});

// --- The real downtown data ---
const real = logic.buildGraph(PLACES, WALK_LINKS, METRO_LINES);

test('real data: every place id is unique and every link has a source', () => {
  const ids = PLACES.map((p) => p.id);
  assert.strictEqual(new Set(ids).size, ids.length);
  for (const link of WALK_LINKS) {
    assert.ok(link.source.startsWith('https://'), 'no source for ' + link.a + ' / ' + link.b);
  }
});

test('real data: every place can reach every other place indoors', () => {
  for (const place of PLACES) {
    assert.ok(logic.findRoute(real, 'atwater', place.id) !== null, 'cut off: ' + place.id);
  }
});

test('real data: Centre Eaton to Place Bonaventure stays inside', () => {
  // chooseRoutes is what the page uses: the REM takes 4 steps too, so the free walk wins.
  const walkOnly = logic.buildGraph(PLACES, WALK_LINKS, []);
  const lines = logic.describeRoute(logic.chooseRoutes(real, walkOnly, 'centre-eaton', 'place-bonaventure').first, PLACES).map((l) => l.text);
  assert.deepStrictEqual(lines, [
    'Walk inside from Centre Eaton to Place Ville Marie.',
    'Walk inside from Place Ville Marie to Gare Centrale.',
    'Walk inside from Gare Centrale to Bonaventure (métro).',
    'Walk inside from Bonaventure (métro) to Place Bonaventure.',
  ]);
});

test('real data: a short walk goes first, a long one is only the other way', () => {
  const walkOnly = logic.buildGraph(PLACES, WALK_LINKS, []);
  const pick = (from, to) => logic.chooseRoutes(real, walkOnly, from, to);
  const hows = (steps) => steps.map((s) => s.how);

  // 3 steps on foot, 1 by REM: the free walk first, the REM as the other way.
  assert.deepStrictEqual(hows(pick('mcgill', 'gare-centrale').first), ['walk', 'walk', 'walk']);
  assert.deepStrictEqual(hows(pick('mcgill', 'gare-centrale').other), ['REM']);
  // A long way round on foot, 1 stop by métro: the ride first.
  assert.deepStrictEqual(hows(pick('mcgill', 'place-des-arts').first), ['green line']);
  assert.ok(pick('mcgill', 'place-des-arts').other.every((s) => s.how === 'walk'));
  // Same number of steps: the walk, and nothing else to offer.
  assert.deepStrictEqual(pick('gare-windsor', 'lucien-lallier').first.map((s) => s.to), ['centre-bell', 'lucien-lallier']);
  assert.strictEqual(pick('gare-windsor', 'lucien-lallier').other, null);
  // No way on foot: only the ride. Same place: no steps.
  assert.deepStrictEqual(hows(pick('atwater', 'peel').first), ['green line', 'green line']);
  assert.strictEqual(pick('atwater', 'peel').other, null);
  assert.deepStrictEqual(pick('mcgill', 'mcgill'), { first: [], other: null });

  // Every trip: the first route is never more than 2 steps over the shortest,
  // and when there are two routes exactly one of them is all on foot.
  for (const from of PLACES) {
    for (const to of PLACES) {
      const { first, other } = pick(from.id, to.id);
      const name = from.id + ' to ' + to.id;
      assert.ok(first.length <= logic.findRoute(real, from.id, to.id).length + 2, name);
      if (other !== null) {
        const onFoot = [first, other].filter((steps) => steps.every((s) => s.how === 'walk'));
        assert.strictEqual(onFoot.length, 1, name);
      }
    }
  }
});

test('chooseRoutes: no route at all is null, same place is []', () => {
  const tinyWalk = logic.buildGraph(TINY_PLACES, TINY_WALKS, []);
  assert.deepStrictEqual(logic.chooseRoutes(tiny, tinyWalk, 'a', 'e'), { first: null, other: null });
  assert.deepStrictEqual(logic.chooseRoutes(tiny, tinyWalk, 'b', 'b'), { first: [], other: null });
});

// --- Weather ---
function forecast(feels, rain, snow) {
  return {
    time: ['2026-12-11T17:00', '2026-12-11T18:00', '2026-12-11T19:00', '2026-12-11T20:00', '2026-12-11T21:00'],
    apparent_temperature: feels,
    precipitation: rain,
    snowfall: snow,
  };
}

test('currentHourKey writes the Montreal hour like Open-Meteo', () => {
  // 12:45 UTC on Dec 1 is 07:45 in Montreal (UTC-5 in winter).
  assert.strictEqual(logic.currentHourKey(new Date('2026-12-01T12:45:00Z')), '2026-12-01T07:00');
  // 04:30 UTC is still the day before in Montreal, at 23:00 (not 24:00).
  assert.strictEqual(logic.currentHourKey(new Date('2026-12-02T04:30:00Z')), '2026-12-01T23:00');
});

test('mild and dry: no need to go under', () => {
  const v = logic.weatherVerdict(forecast([2, 2, 2, 2, 2], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(v, { goUnder: false, note: 'No deep cold, little or no rain or snow in the next 3 hours.', reasons: [] });
});

test('cold in the next 3 hours counts, cold after that does not', () => {
  const v = logic.weatherVerdict(forecast([-30, -5, -5, -16, -30], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.strictEqual(v.goUnder, true);
  assert.deepStrictEqual(v.reasons, ['Feels like -16 °C at 20:00.']);
});

test('rain and snow are read one hour later (they fell during the hour before)', () => {
  // The 17:00 value fell from 16:00 to 17:00: already over at 18:00, ignored.
  // The 21:00 value fell from 20:00 to 21:00: inside the 3 hours, counted.
  const v = logic.weatherVerdict(forecast([5, 5, 5, 5, 5], [3, 0, 0, 0, 0.8], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(v.reasons, ['Rain, 0.8 mm from 20:00 to 21:00.']);
});

test('snow is reported as snow, not also as rain', () => {
  const v = logic.weatherVerdict(forecast([-2, -2, -2, -2, -2], [0, 0, 1.4, 0, 0], [0, 0, 1, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(v.reasons, ['Snow, 1 cm from 18:00 to 19:00.']);
});

test('rain at 0.5 mm counts, 0.4 does not', () => {
  const v = logic.weatherVerdict(forecast([5, 5, 5, 5, 5], [0, 0, 0.4, 0.5, 0], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(v.reasons, ['Rain, 0.5 mm from 19:00 to 20:00.']);
});

test('no numbers, no hour or no forecast: unknown, never "fine"', () => {
  const empty = forecast([null, null, null, null, null], [null, null, null, null, null], undefined);
  assert.strictEqual(logic.weatherVerdict(empty, '2026-12-11T18:00').goUnder, null);
  assert.strictEqual(logic.weatherVerdict(null, '2026-12-11T18:00').goUnder, null);
  // An hour the forecast doesn't list (too early or too late) is not "now".
  const full = forecast([-30, -30, -30, -30, -30], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]);
  assert.strictEqual(logic.weatherVerdict(full, '2026-12-10T21:00').goUnder, null);
  assert.strictEqual(logic.weatherVerdict(full, '2026-12-12T09:00').goUnder, null);
});

test('names of built-in object parts are not places', () => {
  assert.strictEqual(logic.findRoute(real, 'constructor', 'mcgill'), null);
});

// --- More edge cases (Dec 2026 bug hunt: no bugs found, these lock it in) ---

test('currentHourKey: midnight, New Year and the two clock changes', () => {
  // 05:10 UTC on Jan 1 is 00:10 in Montreal: written 00, never 24.
  assert.strictEqual(logic.currentHourKey(new Date('2027-01-01T05:10:00Z')), '2027-01-01T00:00');
  // 04:59 UTC on Jan 1 is still Dec 31 in Montreal.
  assert.strictEqual(logic.currentHourKey(new Date('2027-01-01T04:59:00Z')), '2026-12-31T23:00');
  // Mar 8, 2026: 2:00 jumps to 3:00. 07:30 UTC is 03:30 (UTC-4 now).
  assert.strictEqual(logic.currentHourKey(new Date('2026-03-08T06:59:00Z')), '2026-03-08T01:00');
  assert.strictEqual(logic.currentHourKey(new Date('2026-03-08T07:30:00Z')), '2026-03-08T03:00');
  // Nov 1, 2026: 1:00 to 2:00 happens twice. Both are written "01:00".
  assert.strictEqual(logic.currentHourKey(new Date('2026-11-01T05:30:00Z')), '2026-11-01T01:00');
  assert.strictEqual(logic.currentHourKey(new Date('2026-11-01T06:30:00Z')), '2026-11-01T01:00');
  assert.strictEqual(logic.currentHourKey(new Date('2026-11-01T07:30:00Z')), '2026-11-01T02:00');
});

test('thresholds: exactly -15 °C and exactly 0.2 cm of snow count', () => {
  const cold = logic.weatherVerdict(forecast([5, -15, 5, 5, 5], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(cold.reasons, ['Feels like -15 °C at 18:00.']);
  const snow = logic.weatherVerdict(forecast([5, 5, 5, 5, 5], [0, 0, 0.2, 0, 0], [0, 0, 0.2, 0.1, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(snow.reasons, ['Snow, 0.2 cm from 18:00 to 19:00.']);
  const warm = logic.weatherVerdict(forecast([-14.9, -14.9, -14.9, -14.9, -14.9], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.strictEqual(warm.goUnder, false);
});

test('the last hours of the forecast: no "rain after" reading, still a verdict', () => {
  // Now = 21:00, the last hour listed: we know how cold it is, not what falls next.
  const v = logic.weatherVerdict(forecast([5, 5, 5, 5, -20], [0, 0, 0, 0, 9], [0, 0, 0, 0, 0]), '2026-12-11T21:00');
  // Only one hour is left to read, so the note doesn't claim three.
  assert.deepStrictEqual(v, { goUnder: true, note: 'In the next hour:', reasons: ['Feels like -20 °C at 21:00.'] });
  // Lists shorter than "time" (a broken answer) read as missing, not as 0.
  const short = { time: ['2026-12-11T18:00', '2026-12-11T19:00'], apparent_temperature: [], precipitation: [], snowfall: [] };
  assert.strictEqual(logic.weatherVerdict(short, '2026-12-11T18:00').goUnder, null);
});

test('on equal length, the route with fewer trains wins, in both directions', () => {
  const hows = (from, to) => logic.findRoute(real, from, to).map((s) => s.how);
  // It said: walk to Gare Centrale, REM to McGill, then the green line.
  const out = ['walk', 'walk', 'green line', 'green line', 'green line'];
  assert.deepStrictEqual(hows('place-ville-marie', 'atwater'), out);
  assert.deepStrictEqual(hows('atwater', 'place-ville-marie'), out.slice().reverse());
  // Here two trains (REM, green line) tie with one (orange line).
  assert.deepStrictEqual(hows('bonaventure', 'complexe-desjardins'), ['orange line', 'orange line', 'walk', 'walk']);
  // Both directions of every trip take the same number of trains.
  const trains = (from, to) => logic.describeRoute(logic.findRoute(real, from, to), PLACES).filter((l) => l.how !== 'walk').length;
  for (const from of PLACES) for (const to of PLACES) assert.strictEqual(trains(from.id, to.id), trains(to.id, from.id), from.id + ' / ' + to.id);
});

test('real data: the REM joins McGill and Gare Centrale in one stop', () => {
  const steps = logic.findRoute(real, 'place-des-arts', 'gare-centrale');
  assert.deepStrictEqual(logic.describeRoute(steps, PLACES).map((l) => l.label), ['green line, 1 stop', 'REM, 1 stop']);
  // Without rides, the same trip still works on foot from McGill.
  const walkOnly = logic.buildGraph(PLACES, WALK_LINKS, []);
  assert.deepStrictEqual(logic.findRoute(walkOnly, 'mcgill', 'gare-centrale').map((s) => s.to),
    ['centre-eaton', 'place-ville-marie', 'gare-centrale']);
});

test('real data: no link is listed twice, and métro lines only use known stations', () => {
  const seen = new Set();
  for (const link of WALK_LINKS) {
    const key = [link.a, link.b].sort().join(' / ');
    assert.ok(!seen.has(key), 'listed twice: ' + key);
    seen.add(key);
  }
  // The REM also stops at a train station (Gare Centrale), so 'train' counts too.
  const stationIds = new Set(PLACES.filter((p) => p.kind !== 'building').map((p) => p.id));
  for (const line of METRO_LINES) {
    for (const station of line.stations) assert.ok(stationIds.has(station), line.name + ' has ' + station);
  }
});

test('describeRoute: no steps gives no lines; a walk between two rides splits them', () => {
  assert.deepStrictEqual(logic.describeRoute([], TINY_PLACES), []);
  const steps = [
    { from: 'a', to: 'b', how: 'green line' },
    { from: 'b', to: 'c', how: 'walk' },
    { from: 'c', to: 'd', how: 'green line' },
  ];
  assert.deepStrictEqual(logic.describeRoute(steps, TINY_PLACES).map((l) => l.how), ['green line', 'walk', 'green line']);
});

// --- Bug hunt 3: time passing (no bugs found; these lock it in) ---

test('the 3 hours can cross midnight: 23:00 reads into the next day', () => {
  // forecast_days=2 in app.js means today AND tomorrow are listed, so at 23:00
  // the next two hours (00:00, 01:00 tomorrow) are there to read.
  const hourly = {
    time: ['2026-12-31T22:00', '2026-12-31T23:00', '2027-01-01T00:00', '2027-01-01T01:00', '2027-01-01T02:00'],
    apparent_temperature: [5, 5, 5, -18, 5],
    precipitation: [0, 0, 0, 0, 0],
    snowfall: [0, 0, 0.6, 0, 0],
  };
  const v = logic.weatherVerdict(hourly, logic.currentHourKey(new Date('2027-01-01T04:30:00Z')));
  assert.deepStrictEqual(v.reasons, ['Snow, 0.6 cm from 23:00 to 00:00.', 'Feels like -18 °C at 01:00.']);
});

test('fall back night: the hour listed twice is read from its first time', () => {
  // Nov 1, 2026: 01:00 to 02:00 happens twice. If the forecast lists "01:00"
  // twice, indexOf finds the first one: at worst one hour a year is read an hour early.
  const hourly = {
    time: ['2026-11-01T00:00', '2026-11-01T01:00', '2026-11-01T01:00', '2026-11-01T02:00'],
    apparent_temperature: [5, -20, 5, 5],
    precipitation: [0, 0, 0, 0],
    snowfall: [0, 0, 0, 0],
  };
  const secondOne = logic.currentHourKey(new Date('2026-11-01T06:30:00Z')); // the second 01:30
  assert.strictEqual(secondOne, '2026-11-01T01:00');
  assert.strictEqual(logic.weatherVerdict(hourly, secondOne).goUnder, true);
});

// ---------- Bug hunt 4: fuzzing (Dec 2026) ----------
// "Fuzzing" = throwing thousands of random or broken inputs at a function to
// see if it crashes. mulberry32 is a tiny "seeded" random generator: the same
// seed always gives the same numbers, so a failure can be repeated exactly.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('bug hunt 4: a place whose id is "__proto__" is a normal place', () => {
  // The smallest map the fuzzer found. In a plain {} object, "__proto__" is a
  // special name: graph["__proto__"] = [] changed the object's hidden parent
  // instead of adding a place, so buildGraph said "Unknown place" for a real one.
  const places = [{ id: '__proto__', name: 'Odd' }, { id: 'b', name: 'B' }];
  const graph = logic.buildGraph(places, [{ a: '__proto__', b: 'b' }], []);
  const steps = logic.findRoute(graph, 'b', '__proto__');
  assert.deepStrictEqual(steps, [{ from: 'b', to: '__proto__', how: 'walk' }]);
  assert.deepStrictEqual(logic.findRoute(graph, '__proto__', '__proto__'), []);
  assert.strictEqual(logic.describeRoute(steps, places)[0].text, 'Walk inside from B to Odd.');
});

test('bug hunt 4 (fuzz): routes with odd ids are always the shortest, both ways', () => {
  const random = mulberry32(2026);
  const odd = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', '', '0', 'a', 'é', '😀'];
  for (let i = 0; i < 500; i += 1) {
    const ids = [...new Set(odd.filter(() => random() < 0.5))];
    if (ids.length < 2) continue;
    const pick = () => ids[Math.floor(random() * ids.length)];
    const places = ids.map((id) => ({ id, name: 'Place ' + id }));
    const walks = Array.from({ length: 4 }, () => ({ a: pick(), b: pick() }));
    const graph = logic.buildGraph(places, walks, []);
    // A slow but obviously right answer to compare with: grow the set of
    // places reachable in 0, 1, 2... steps (a Map has no special names).
    const distance = (from, to) => {
      let reached = new Set([from]);
      for (let steps = 0; steps <= ids.length; steps += 1) {
        if (reached.has(to)) return steps;
        const next = new Set(reached);
        for (const { a, b } of walks) {
          if (reached.has(a)) next.add(b);
          if (reached.has(b)) next.add(a);
        }
        reached = next;
      }
      return null;
    };
    for (const from of ids) {
      for (const to of ids) {
        const steps = logic.findRoute(graph, from, to);
        assert.strictEqual(steps === null ? null : steps.length, distance(from, to), JSON.stringify({ walks, from, to }));
        if (steps && steps.length > 0) {
          assert.ok(steps[0].from === from && steps[steps.length - 1].to === to);
          assert.ok(logic.describeRoute(steps, places).every((line) => !line.text.includes('undefined')));
        }
      }
    }
  }
});

test('bug hunt 4: a forecast with a broken hour in the list gives a verdict, not a crash', () => {
  // The smallest input the fuzzer found: the hour after "now" is 0, not text.
  // hourly.time[1].slice(...) threw, and the page said "Couldn't load the
  // forecast" even though the hour we need was fine. Now a broken hour ends
  // the forecast there, like the end of the list does.
  const hourly = { time: ['2026-12-11T10:00', 0], apparent_temperature: [-20, -20], precipitation: [0, 0], snowfall: [0, 0] };
  assert.deepStrictEqual(logic.weatherVerdict(hourly, '2026-12-11T10:00'), { goUnder: true, note: 'In the next hour:', reasons: ['Feels like -20 °C at 10:00.'] });
});

test('bug hunt 4 (fuzz): weatherVerdict never crashes and never writes NaN or undefined', () => {
  const random = mulberry32(7);
  const odd = [null, undefined, 0, '', 'x', NaN, Infinity, -1e21, [], {}, true];
  const maybe = (good) => (random() < 0.15 ? odd[Math.floor(random() * odd.length)] : good);
  for (let i = 0; i < 3000; i += 1) {
    const n = Math.floor(random() * 6);
    const list = (make) => maybe(Array.from({ length: n }, (_, k) => maybe(make(k))));
    const hourly = maybe({
      time: list((k) => '2026-12-11T' + String(10 + k).padStart(2, '0') + ':00'),
      apparent_temperature: list(() => Math.round(random() * 40 - 30)),
      precipitation: list(() => random() * 2),
      snowfall: list(() => random()),
    });
    const verdict = logic.weatherVerdict(hourly, '2026-12-11T1' + Math.floor(random() * 3) + ':00');
    assert.ok([true, false, null].includes(verdict.goUnder));
    assert.ok(verdict.reasons.every((reason) => typeof reason === 'string' && !/NaN|undefined/.test(reason)), JSON.stringify(verdict));
    // The note: a sentence when there is a verdict, absent when the weather is unknown.
    if (verdict.goUnder === null) assert.strictEqual(verdict.note, undefined);
    else assert.ok(/^(In |No deep cold|Little or no ).*the next (hour|[23] hours)[.:]$/.test(verdict.note), JSON.stringify(verdict));
  }
});

test('accessibility pass 2: freshMessage and routeSummary', () => {
  assert.strictEqual(logic.freshMessage('3 steps, all inside.', '3 steps, all inside.'), '3 steps, all inside.\u00a0');
  assert.strictEqual(logic.freshMessage('a', 'b'), 'b');
  assert.strictEqual(logic.freshMessage('a', ''), '');
  const walk = { how: 'walk' }, ride = { how: 'REM', label: 'REM, 1 stop' };
  assert.strictEqual(logic.routeSummary([walk, ride]), 'All inside, with 1 train.');
  assert.strictEqual(logic.routeSummary([ride, walk, ride]), 'All inside, with 2 trains.');
  assert.strictEqual(logic.routeSummary([walk, walk, walk]), 'All inside, on foot. No ticket.');
  assert.strictEqual(logic.otherLabel([walk, ride]), 'Or take the REM, 1 stop');
  assert.strictEqual(logic.otherLabel([ride, walk, ride]), 'Or take 2 trains');
  assert.strictEqual(logic.otherLabel([walk, walk, walk]), 'Or walk it all, past 2 places');
});

// --- Design pass 3: one line per cause on the sign, not one per hour ---

test('design pass 3: three cold, snowy hours give 2 lines, with the coldest and the snow total', () => {
  // Before: 6 lines (a "feels like" and a "snow" for each hour).
  // Snow from 18:00 to 21:00 is stored at 19:00, 20:00 and 21:00: 0.3 + 0.3 + 0.3.
  const v = logic.weatherVerdict(forecast([0, -19.4, -21.2, -20, 0], [0, 0, 1, 1, 1], [0, 0, 0.3, 0.3, 0.3]), '2026-12-11T18:00');
  assert.deepStrictEqual(v, {
    goUnder: true,
    note: 'In the next 3 hours:',
    reasons: ['Feels as cold as -21 °C from 18:00 to 20:00.', 'Snow, 0.9 cm from 18:00 to 21:00.'],
  });
  // That total needs its rounding: JavaScript's own sum is a hair off.
  assert.strictEqual(0.3 + 0.3 + 0.3, 0.8999999999999999);
});

test('design pass 3: a better hour in the middle turns "from... to" into "between... and"', () => {
  // Cold at 18:00 and 20:00, but only -10 at 19:00: not cold the whole way.
  const cold = logic.weatherVerdict(forecast([0, -18, -10, -22, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(cold.reasons, ['Feels as cold as -22 °C between 18:00 and 20:00.']);
  // Rain in the first and third hour, dry in the second.
  const rain = logic.weatherVerdict(forecast([0, 0, 0, 0, 0], [0, 0, 1, 0, 0.6], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(rain.reasons, ['Rain, 1.6 mm between 18:00 and 21:00.']);
});

test('design pass 3: the "fine" note only says what is true, and only what we had numbers for', () => {
  // 0.4 mm of rain an hour is under the threshold: fine, but not "no rain".
  const drizzle = logic.weatherVerdict(forecast([2, 2, 2, 2, 2], [0, 0.4, 0.4, 0.4, 0.4], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(drizzle, { goUnder: false, note: 'No deep cold, little or no rain or snow in the next 3 hours.', reasons: [] });
  // No rain or snow numbers at all: say nothing about them.
  const tempsOnly = logic.weatherVerdict(forecast([2, 2, 2, 2, 2], undefined, undefined), '2026-12-11T18:00');
  assert.strictEqual(tempsOnly.note, 'No deep cold in the next 3 hours.');
  // No temperatures: say nothing about the cold.
  const fallingOnly = logic.weatherVerdict(forecast(undefined, [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.strictEqual(fallingOnly.note, 'Little or no rain or snow in the next 3 hours.');
  // Two hours left in the forecast (20:00 and 21:00): the note says two.
  const late = logic.weatherVerdict(forecast([2, 2, 2, 2, 2], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]), '2026-12-11T20:00');
  assert.strictEqual(late.note, 'No deep cold, little or no rain or snow in the next 2 hours.');
});

test('design pass 3: the times say when each thing starts and stops, earliest first', () => {
  // Fine at 18:00; rain from 19:00 to 21:00 (0.6 + 0.7); cold only at 20:00.
  const v = logic.weatherVerdict(forecast([0, 0, -5, -16, 0], [0, 0, 0, 0.6, 0.7], [0, 0, 0, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(v.reasons, ['Rain, 1.3 mm from 19:00 to 21:00.', 'Feels like -16 °C at 20:00.']);
});

test('design pass 3: a total covers every hour between its two times, light ones too', () => {
  // Snow: 0.5, then a light 0.1 (under the 0.2 threshold), then 0.3.
  // Between 18:00 and 21:00, 0.9 cm falls, not 0.8. ("between": the middle
  // hour is a light one, see the test above.)
  const snow = logic.weatherVerdict(forecast([0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0.5, 0.1, 0.3]), '2026-12-11T18:00');
  assert.deepStrictEqual(snow.reasons, ['Snow, 0.9 cm between 18:00 and 21:00.']);
  // Snow that fell BEFORE now (the 18:00 value) or after the 3 hours is not added.
  const edges = logic.weatherVerdict(forecast([0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 5, 0.4, 0, 0]), '2026-12-11T18:00');
  assert.deepStrictEqual(edges.reasons, ['Snow, 0.4 cm from 18:00 to 19:00.']);
});

test('design pass 3: rain, then snow, then rain: the snowy hour stays out of the rain total', () => {
  // Precipitation counts melted snow too: the 2 mm at 20:00 IS the 1.5 cm of snow.
  const v = logic.weatherVerdict(forecast([0, 0, 0, 0, 0], [0, 0, 1, 2, 0.8], [0, 0, 0, 1.5, 0]), '2026-12-11T18:00');
  // "between" for the rain: its middle hour was snow, not rain.
  assert.deepStrictEqual(v.reasons, ['Rain, 1.8 mm between 18:00 and 21:00.', 'Snow, 1.5 cm from 19:00 to 20:00.']);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
