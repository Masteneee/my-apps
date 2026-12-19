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
    text: 'Take the green line from B to C, 1 stop.',
  }]);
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
  const lines = logic.describeRoute(logic.findRoute(real, 'centre-eaton', 'place-bonaventure'), PLACES).map((l) => l.text);
  assert.deepStrictEqual(lines, [
    'Walk inside from Centre Eaton to Place Ville Marie.',
    'Walk inside from Place Ville Marie to Gare Centrale.',
    'Walk inside from Gare Centrale to Bonaventure (métro).',
    'Walk inside from Bonaventure (métro) to Place Bonaventure.',
  ]);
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
  assert.deepStrictEqual(v, { goUnder: false, reasons: [] });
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
  assert.deepStrictEqual(v, { goUnder: true, reasons: ['Feels like -20 °C at 21:00.'] });
  // Lists shorter than "time" (a broken answer) read as missing, not as 0.
  const short = { time: ['2026-12-11T18:00', '2026-12-11T19:00'], apparent_temperature: [], precipitation: [], snowfall: [] };
  assert.strictEqual(logic.weatherVerdict(short, '2026-12-11T18:00').goUnder, null);
});

test('real data: no link is listed twice, and métro lines only use known stations', () => {
  const seen = new Set();
  for (const link of WALK_LINKS) {
    const key = [link.a, link.b].sort().join(' / ');
    assert.ok(!seen.has(key), 'listed twice: ' + key);
    seen.add(key);
  }
  const metroIds = new Set(PLACES.filter((p) => p.kind === 'metro').map((p) => p.id));
  for (const line of METRO_LINES) {
    for (const station of line.stations) assert.ok(metroIds.has(station), line.name + ' has ' + station);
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

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
