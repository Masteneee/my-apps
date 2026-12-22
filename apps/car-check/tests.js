// tests.js: checks the pure functions in logic.js. Run: node tests.js
const assert = require('assert');
const L = require('./logic.js');

let passed = 0;
let failed = 0;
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

// --- toCents / parsePriceList ---
test('toCents reads common price formats', () => {
  assert.strictEqual(L.toCents('12500'), 1250000);
  assert.strictEqual(L.toCents('$12,500'), 1250000);
  assert.strictEqual(L.toCents('12 500'), 1250000);
  assert.strictEqual(L.toCents('99.99'), 9999);
});
test('a French decimal comma is not a thousands separator', () => {
  assert.strictEqual(L.toCents('1,65'), 165);
  assert.strictEqual(L.toCents('12 500,50 $'), 1250050);
  assert.strictEqual(L.toCents('123,456'), 12345600);
  assert.strictEqual(L.toCents('1,234,567'), null); // over the $1,000,000 cap
  assert.strictEqual(L.cleanNumber('8,5'), '8.5');
  assert.strictEqual(L.cleanNumber('145,000'), '145000');
  assert.strictEqual(L.gasPriceToCents('1,659'), 165.9); // $1.659/L, not $1,659
  assert.strictEqual(L.gasPriceToCents('165,9'), 165.9); // pump sign in cents
  assert.strictEqual(L.gasPriceToCents(''), null);
});
test('toCents refuses junk', () => {
  assert.strictEqual(L.toCents(''), null);
  assert.strictEqual(L.toCents('abc'), null);
  assert.strictEqual(L.toCents('-5'), null);
  assert.strictEqual(L.toCents(undefined), null);
});
test('parsePriceList splits on lines and ; and skips junk and zeros', () => {
  assert.deepStrictEqual(L.parsePriceList('9 000\n$10,500; 11000\n\nabc\n0'), [900000, 1050000, 1100000]);
});

test('parsePriceList splits prices separated by commas on one line', () => {
  assert.deepStrictEqual(L.parsePriceList('9000, 10500, 11000'), [900000, 1050000, 1100000]);
  assert.deepStrictEqual(L.parsePriceList('9000,10500,11000'), [900000, 1050000, 1100000]);
  assert.deepStrictEqual(L.parsePriceList('9 000 $, 10 500 $'), [900000, 1050000]);
  assert.deepStrictEqual(L.parsePriceList('$9,000, $10,500'), [900000, 1050000]);
  assert.deepStrictEqual(L.parsePriceList('$9,000,$10,500'), [900000, 1050000]);
  assert.deepStrictEqual(L.parsePriceList('9 000 $,10 500 $'), [900000, 1050000]);
  assert.deepStrictEqual(L.parsePriceList('9500,50'), [950050]);
});

test('units copied with a number are dropped, unreadable lines are counted', () => {
  assert.strictEqual(L.toCents('9500 CAD'), 950000);
  assert.deepStrictEqual(L.parsePriceList('9 000 $\n145 000 km'), [900000]); // km is not a price
  const car = { priceCents: 900000, sellerType: 'dealer', comparablesText: '9500 CAD\nvendu\n\n10500' };
  const r = L.analyse(car, {}, 2026, 0);
  assert.strictEqual(r.comparableCount, 2);
  assert.strictEqual(r.ignoredCount, 1); // "vendu"; the empty line doesn't count
});

// --- median ---
test('median of odd and even lists', () => {
  assert.strictEqual(L.median([3, 1, 2]), 2);
  assert.strictEqual(L.median([4, 1, 3, 2]), 3); // (2 + 3) / 2 = 2.5 rounds to 3
  assert.strictEqual(L.median([]), null);
});
test('median ignores one crazy listing', () => {
  assert.strictEqual(L.median([1000000, 1100000, 1200000, 99999900]), 1150000);
});

// --- verdict ---
test('percentBelowMedian sign: cheaper is positive', () => {
  assert.strictEqual(L.percentBelowMedian(800000, 1000000), 20);
  assert.strictEqual(L.percentBelowMedian(1100000, 1000000), -10);
});
test('verdict thresholds', () => {
  assert.strictEqual(L.verdict(15, 6).key, 'steal');
  assert.strictEqual(L.verdict(29.9, 6).key, 'steal');
  assert.strictEqual(L.verdict(30, 6).key, 'check');
  assert.strictEqual(L.verdict(14.9, 6).key, 'good');
  assert.strictEqual(L.verdict(5, 6).key, 'good');
  assert.strictEqual(L.verdict(0, 6).key, 'fair');
  assert.strictEqual(L.verdict(-5, 6).key, 'high');
  assert.strictEqual(L.verdict(null, 0).key, 'none');
});
test('verdict is marked weak with fewer than 5 comparables', () => {
  assert.strictEqual(L.verdict(20, 4).weak, true);
  assert.strictEqual(L.verdict(20, 5).weak, false);
});

// --- taxes ---
test('private sale: QST only, on the price when no reference value', () => {
  const t = L.purchaseTax(1000000, 'private', null);
  assert.strictEqual(t.gst, 0);
  assert.strictEqual(t.qst, 99750); // 9.975% of $10,000 = $997.50
  assert.strictEqual(t.base, 1000000);
});
test('private sale: QST on the reference value when it is higher', () => {
  const t = L.purchaseTax(800000, 'private', 1000000);
  assert.strictEqual(t.base, 1000000);
  assert.strictEqual(t.qst, 99750);
});
test('private sale: reference value lower than price is ignored', () => {
  assert.strictEqual(L.purchaseTax(1000000, 'private', 500000).base, 1000000);
});
test('dealer sale: GST + QST on the price', () => {
  const t = L.purchaseTax(1000000, 'dealer', 2000000);
  assert.strictEqual(t.gst, 50000);
  assert.strictEqual(t.qst, 99750);
  assert.strictEqual(t.total, 149750);
});

// --- running costs ---
test('yearly gas: 15,000 km at 8 L/100 km and $1.50/L = $1,800', () => {
  assert.strictEqual(L.yearlyGasCents(15000, 8, 150), 180000);
  assert.strictEqual(L.yearlyGasCents(0, 8, 150), 0);
});
test('yearly running cost adds insurance, plates, gas, upkeep', () => {
  const cents = L.yearlyRunningCents({
    insuranceCents: 200000,
    registrationCents: 34642,
    kmPerYear: 15000,
    litresPer100: 8,
    gasPriceCents: 150,
    maintenanceCents: 100000,
  });
  assert.strictEqual(cents, 200000 + 34642 + 180000 + 100000);
});
test('day one adds price, tax and extras', () => {
  const tax = L.purchaseTax(1000000, 'private', null);
  assert.strictEqual(L.dayOneCents(1000000, tax, { rdprmCents: 1500, inspectionCents: 15000 }), 1000000 + 99750 + 1500 + 15000);
});

// --- flags ---
test('kmPerYearOfCar never divides by zero', () => {
  assert.strictEqual(L.kmPerYearOfCar(20000, 2026, 2026), 20000);
  assert.strictEqual(L.kmPerYearOfCar(150000, 2016, 2026), 15000);
});
test('flags: over his km limit and heavy use', () => {
  const list = L.flags({ km: 200000, year: 2020, sellerType: 'dealer' }, 2026, 180000);
  assert.strictEqual(list.length, 2);
});
test('flags: suspiciously low km on an older car', () => {
  const list = L.flags({ km: 20000, year: 2015, sellerType: 'dealer' }, 2026, 180000);
  assert.ok(list[0].includes('peu de km'));
});
test('tax warning only for a private car priced under the market', () => {
  assert.strictEqual(L.taxFlag({ sellerType: 'private' }, 10).length, 1);
  assert.strictEqual(L.taxFlag({ sellerType: 'private' }, 0).length, 0);
  assert.strictEqual(L.taxFlag({ sellerType: 'dealer' }, 20).length, 0);
  assert.strictEqual(L.taxFlag({ sellerType: 'private', referenceValueCents: 500000 }, 20).length, 0);
});

// --- analyse (everything together) ---
test('analyse: a private $8,000 car in a $10,000 market is a steal', () => {
  const r = L.analyse(
    { priceCents: 800000, sellerType: 'private', km: 150000, year: 2014, comparablesText: '9500\n10000\n10500\n11000\n9000' },
    { insuranceCents: 0, registrationCents: 34642, kmPerYear: 15000, litresPer100: 9, gasPriceCents: 150, maintenanceCents: 100000, inspectionCents: 0 },
    2026,
    180000,
  );
  assert.strictEqual(r.medianCents, 1000000);
  assert.strictEqual(r.verdict.key, 'steal');
  assert.strictEqual(r.tax.qst, 79800);
  assert.strictEqual(r.dayOneCents, 800000 + 79800 + L.RDPRM_CENTS);
  assert.strictEqual(r.firstYearCents, r.dayOneCents + r.yearlyCents);
});

// --- display ---
test('formatMoney and formatKm never let a line break before the unit', () => {
  // \s matches every kind of space, so the test doesn't care which no-break
  // space the browser or Node uses between the thousands.
  assert.match(L.formatMoney(1250000), /^12\s500\u00a0\$$/);
  assert.match(L.formatKm(145000), /^145\s000\u00a0km$/);
  assert.strictEqual(L.formatMoney(null), '—');
});

// --- shortlist ---
test('isValidSavedCar rejects broken items', () => {
  assert.strictEqual(L.isValidSavedCar({ id: 'a', title: 'x', priceCents: 100 }), true);
  assert.strictEqual(L.isValidSavedCar({ id: 'a', title: 'x', priceCents: 1.5 }), false);
  assert.strictEqual(L.isValidSavedCar(null), false);
});
test('sortShortlist puts the cheapest first year first', () => {
  const sorted = L.sortShortlist([{ firstYearCents: 3 }, { firstYearCents: 1 }, { firstYearCents: 2 }]);
  assert.deepStrictEqual(sorted.map((c) => c.firstYearCents), [1, 2, 3]);
});

// --- Critique pass, Dec 22: inputs that used to be misread ---
test('French prices on one line are refused, never merged into one price', () => {
  assert.strictEqual(L.toCents('9000,10500'), null);
  assert.strictEqual(L.parsePriceList('9 000,10 500,11 200').length, 0);
  // One per line still works.
  assert.deepStrictEqual(L.parsePriceList('9 000\n10 500'), [900000, 1050000]);
});
test('odd number formats are refused instead of guessed', () => {
  assert.strictEqual(L.toCents('0x10'), null);
  assert.strictEqual(L.toCents('1e5'), null);
  assert.strictEqual(L.toCents('12.500'), null); // $12.50 or $12,500? we don't guess
  assert.strictEqual(L.toCents('10k'), null);
});
test('comparables far from the asking price are dropped', () => {
  assert.deepStrictEqual(L.keepNearPrice([1000000, 99000000, 100000], 1000000), [1000000]);
});
test('km with spaces, commas or "kms" is read', () => {
  assert.strictEqual(L.toWholeNumber('145 000 kms'), 145000);
  assert.strictEqual(L.toWholeNumber('145,000 km'), 145000);
  assert.strictEqual(L.toWholeNumber('145000'), 145000);
  assert.strictEqual(L.toWholeNumber('beaucoup'), 0);
});

test('saved cars are worked out again with today\'s costs', () => {
  const item = { id: 'a', title: 'x', priceCents: 800000, firstYearCents: 1, monthlyCents: 1,
    input: { priceCents: 800000, sellerType: 'private', comparablesText: '10000\n10000\n10000\n10000\n10000' } };
  const costs = { insuranceCents: 240000, registrationCents: 34642 };
  const r = L.refreshSaved(item, costs, 2026, 180000);
  assert.ok(r.firstYearCents > 800000 + 240000);
  assert.strictEqual(r.verdictLabel, 'Aubaine');
  const old = { id: 'b', title: 'y', priceCents: 5, firstYearCents: 7 };
  assert.strictEqual(L.refreshSaved(old, costs, 2026, 180000).firstYearCents, 7);
});

// --- Stage 2: reading a pasted ad ---
test('parseAd reads a Marketplace ad', () => {
  const r = L.parseAd('2013 Acura TL SH-AWD\nCA$11,500\nListed in Laval, QC\nDriven 142,000 km', 2026);
  assert.deepStrictEqual([r.year, r.km, r.priceCents, r.title], [2013, 142000, 1150000, '2013 Acura TL SH-AWD']);
});
test('parseAd reads a French Kijiji ad with cents and no-break spaces', () => {
  const r = L.parseAd('Acura TL 2013 SH-AWD\nPrix : 11\u00a0500,00 $\nKilométrage 142\u202f000 km', 2026);
  assert.deepStrictEqual([r.year, r.km, r.priceCents], [2013, 142000, 1150000]);
});
test('parseAd reads "155k km" and a $ after the number', () => {
  const r = L.parseAd('2011 Civic Si coupe 155k km 7500$ ferme', 2026);
  assert.deepStrictEqual([r.year, r.km, r.priceCents], [2011, 155000, 750000]);
});
test('parseAd skips $1 and $1,234 placeholder prices', () => {
  assert.strictEqual(L.parseAd('2012 G37x\n$1\n$9,800', 2026).priceCents, 980000);
  assert.strictEqual(L.parseAd('2012 G37x\n$1,234\n120 000 km', 2026).priceCents, null);
});
test('parseAd leaves fields empty when it finds nothing', () => {
  const r = L.parseAd('Belle auto, appelez-moi', 2026);
  assert.deepStrictEqual([r.year, r.km, r.priceCents], [null, null, null]);
});
test('parseAd does not take a km or price number as the year', () => {
  assert.strictEqual(L.parseAd('Honda 2,015 km $2015', 2026).year, null);
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
