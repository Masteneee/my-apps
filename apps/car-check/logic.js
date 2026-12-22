// logic.js: pure functions only (no page, no localStorage).
// Everything about money is in cents (integers) so 0.1 + 0.2 never bites us.
// The same file runs in the browser (functions become globals) and in Node
// for tests (exported at the bottom).

// --- Quebec numbers (checked Dec 22, 2026; change them here if they move) ---
// QST (TVQ) is 9.975% and GST (TPS) is 5%.
const QST_RATE = 0.09975;
const GST_RATE = 0.05;

// Montreal-area (CMM) registration for a car under 3000 kg in 2026 was about
// $396.42 (Narcity breakdown of SAAQ fees). SAAQ gives a $50 rebate on
// renewals from Sept 1 2026 to Aug 31 2027, so the default is $346.42.
const DEFAULT_REGISTRATION_CENTS = 34642;

// RDPRM search (does the car still have a loan on it?): Hardbacon says two
// searches (by serial number + by owner) cost $15 together.
const RDPRM_CENTS = 1500;

// --- Reading what the user typed ---

// A typed amount must look like one of these, after spaces and $ are removed:
//   12500   12500.50   12500,50        (plain, with 1 or 2 decimals)
//   12,500  1,250,000  12,500.50       (commas every 3 digits)
// Anything else ("90,10500", "12.500", "1e5", "0x10") is refused instead of
// guessed: a wrong guess could turn 5 prices into one huge one.
const AMOUNT_PATTERN = /^(\d+|\d{1,3}(?:,\d{3})+)(?:[.,](\d{1,2}))?$/;

// Biggest amount we accept: $1,000,000. Anything bigger is surely a typo.
const MAX_CENTS = 100000000;

// Tidies a typed number so Number() can read it, or returns '' if it doesn't
// look like an amount. In French the comma is the decimal point ("8,5"), in
// English it separates thousands ("12,500"). A "CAD" copied with the price is
// dropped. "km" is not: in a pasted ad, "145 000 km" must never be a price.
function cleanNumber(text) {
  const compact = String(text).replace(/[\s$]/g, '').replace(/cad$/i, '');
  const match = compact.match(AMOUNT_PATTERN);
  if (!match) return '';
  const whole = match[1].replace(/,/g, '');
  return match[2] ? whole + '.' + match[2] : whole;
}

// Turns "$12,500", "12 500", "12500.50", "12 500,50" into cents. Returns null
// if it isn't a number we can read with confidence.
function toCents(text) {
  if (text === null || text === undefined) return null;
  const clean = cleanNumber(text);
  if (clean === '') return null;
  const value = Number(clean);
  if (!Number.isFinite(value) || value < 0) return null;
  const cents = Math.round(value * 100);
  return cents > MAX_CENTS ? null : cents;
}

// Whole numbers like km or a year: "145 000", "145,000", "145000 kms",
// "145 000 km". Returns 0 when it can't be read, so callers can tell.
function toWholeNumber(text) {
  const compact = String(text || '')
    .replace(/\s/g, '')
    .replace(/(km|kms|kilom[eè]tres?)$/i, '');
  if (!/^(\d+|\d{1,3}(?:[,.]\d{3})+)$/.test(compact)) return 0;
  return Number(compact.replace(/[,.]/g, ''));
}

// Gas price per litre. Pump prices have 3 decimals ("1,659"), so here a comma
// is always the decimal point. Pump signs also show cents ("165,9"): any
// value over $20 a litre is read as cents.
function gasPriceToCents(text) {
  const value = Number(String(text).replace(/[\s$]/g, '').replace(',', '.'));
  if (!Number.isFinite(value) || value <= 0) return null;
  const dollars = value > 20 ? value / 100 : value;
  return Math.round(dollars * 1000) / 10; // tenths of a cent, kept for 1.659
}

// Cuts a pasted list of comparable prices into pieces: one per line, or
// separated by ; or tabs. A comma also separates two prices when a $, a space
// or 4+ digits are next to it ("9000, 10500", "$9,000,$10,500", "9000,10500"),
// but not in "12,500" or "9500,50". Spaces never separate: "12 500" is one price.
function splitPriceList(text) {
  return String(text || '')
    .split(/[\n;\t]+|\$\s*,|,\s+|,(?=\d{4}|\$)/)
    .filter((piece) => piece.trim() !== '');
}

// The same list as cents, without the pieces that aren't a price.
function parsePriceList(text) {
  return splitPriceList(text)
    .map(toCents)
    .filter((cents) => cents !== null && cents > 0);
}

// --- Reading a pasted ad (stage 2) ---

// A number as ads write it: 11500, 11 500, 11,500, 11.500 (thousands), with
// optional cents (11 500,00 or 11,500.00). \u00a0 and \u202f are the
// no-break spaces that French sites put inside numbers.
const AD_NUMBER = '(\\d{1,3}(?:[ ,.\\u00a0\\u202f]\\d{3})+|\\d+)(?:[.,]\\d{2})?(?!\\d)';

// Turns the whole-number part of a match ("11 500", "11,500") into a number.
function adNumber(text) {
  return Number(String(text).replace(/[ ,.\u00a0\u202f]/g, ''));
}

// Pulls the year, km and price out of an ad's text (Marketplace, Kijiji,
// AutoTrader, French or English). Each one is null when not found: we'd
// rather leave a field empty than fill it with a wrong guess.
function parseAd(text, currentYear) {
  const ad = String(text || '');
  const result = { title: null, year: null, km: null, priceCents: null };

  // Price: a number with a $ before ("$11,500", "CA$11,500") or after
  // ("11 500 $"), or right after the word Prix / Price.
  const pricePatterns = [
    new RegExp('\\$\\s*' + AD_NUMBER, 'g'),
    new RegExp(AD_NUMBER + '\\s*\\$', 'g'),
    new RegExp('(?:prix|price|asking)\\s*:?\\s*' + AD_NUMBER, 'gi'),
  ];
  // Every match of every pattern is tried, in order, until one is a real
  // price: $1 and $1,234 are placeholder prices on Marketplace.
  for (const pattern of pricePatterns) {
    for (const m of ad.matchAll(pattern)) {
      const dollars = adNumber(m[1]);
      if (dollars >= 500 && dollars <= 1000000 && dollars !== 1234) {
        result.priceCents = dollars * 100;
        break;
      }
    }
    if (result.priceCents) break;
  }

  // Km: a number followed by km / kms / kilomètres, "145k km" included.
  const km = ad.match(new RegExp(AD_NUMBER + '\\s*(k)?\\s*(?:km|kms|kilom[eè]tres?|kilometers?)\\b', 'i'));
  if (km) result.km = adNumber(km[1]) * (km[2] ? 1000 : 1);
  else {
    const label = ad.match(new RegExp('(?:kilom[ée]trage|mileage|odometer)\\s*:?\\s*' + AD_NUMBER, 'i'));
    if (label) result.km = adNumber(label[1]);
  }

  // Year: the first 4-digit number from 1980 to next year that isn't part
  // of a price or km (a year never has a space or comma inside it).
  const years = ad.match(/(?<![\d$,.])(19[89]\d|20\d\d)(?![\d,.]|\s*(?:\$|km))/g) || [];
  const year = years.map(Number).find((y) => y >= 1980 && y <= currentYear + 1);
  if (year) result.year = year;

  // Title: the first line that mentions the year, else the first line.
  const lines = ad.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const titleLine = (year && lines.find((l) => l.includes(String(year)))) || lines[0];
  if (titleLine) result.title = titleLine.slice(0, 60);
  return result;
}

// --- Market comparison ---

// The median is the middle value once sorted. We use it instead of the
// average because one silly listing ($1 or $99,999) would drag the average
// far away, but barely moves the median.
function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

// How far below (+) or above (-) the median the asking price is, in percent.
// +20 means "20% cheaper than the middle of the market".
function percentBelowMedian(priceCents, medianCents) {
  if (!medianCents) return null;
  return ((medianCents - priceCents) / medianCents) * 100;
}

// Turns that percent into a verdict. The cut-offs are our own rule of
// thumb, not an official scale: 15 to 30% under the market is an aubaine,
// more than that is suspicious. Same rule as the car picks proposal.
function verdict(percentBelow, comparableCount) {
  if (percentBelow === null) return { key: 'none', label: 'Ajoute des prix comparables' };
  let result;
  // 30%+ under is too good: often a rebuilt or accident title, or a scam.
  if (percentBelow >= 30) result = { key: 'check', label: 'À vérifier (trop bas)' };
  else if (percentBelow >= 15) result = { key: 'steal', label: 'Aubaine' };
  else if (percentBelow >= 5) result = { key: 'good', label: 'Bon prix' };
  else if (percentBelow > -5) result = { key: 'fair', label: 'Prix du marché' };
  else result = { key: 'high', label: 'Cher pour le marché' };
  // With 1 or 2 comparables the median means little, so we say so.
  result.weak = comparableCount < 5;
  return result;
}

// --- Taxes when you buy in Quebec ---

// Private seller: no GST. The buyer pays QST to the SAAQ at the transfer, on
// the HIGHER of the price paid and the car's "valeur estimative" (Revenu
// Québec: average wholesale value minus $500).
// Dealer: GST + QST on the price.
function purchaseTax(priceCents, sellerType, referenceValueCents) {
  if (sellerType === 'dealer') {
    const gst = Math.round(priceCents * GST_RATE);
    const qst = Math.round(priceCents * QST_RATE);
    return { gst, qst, base: priceCents, total: gst + qst };
  }
  const base = Math.max(priceCents, referenceValueCents || 0);
  const qst = Math.round(base * QST_RATE);
  return { gst: 0, qst, base, total: qst };
}

// --- Running costs ---

// Gas for a year: km ÷ 100 × litres per 100 km × price per litre.
function yearlyGasCents(kmPerYear, litresPer100, pricePerLitreCents) {
  if (!kmPerYear || !litresPer100 || !pricePerLitreCents) return 0;
  return Math.round((kmPerYear / 100) * litresPer100 * pricePerLitreCents);
}

// Everything that repeats each year once you own the car.
function yearlyRunningCents(costs) {
  return (
    (costs.insuranceCents || 0) +
    (costs.registrationCents || 0) +
    yearlyGasCents(costs.kmPerYear, costs.litresPer100, costs.gasPriceCents) +
    (costs.maintenanceCents || 0)
  );
}

// What leaves your account on the day you buy.
function dayOneCents(priceCents, tax, extras) {
  return priceCents + tax.total + (extras.rdprmCents || 0) + (extras.inspectionCents || 0);
}

// --- Sanity checks on the car itself ---

// Average km per year since the model year. A 2016 car seen in 2026 has
// been on the road about 10 years (we count at least 1 to avoid ÷ 0).
function kmPerYearOfCar(km, modelYear, currentYear) {
  if (!km || !modelYear) return null;
  const age = Math.max(1, currentYear - modelYear);
  return Math.round(km / age);
}

// Warnings worth a second look. maxKm is his own rule (180,000 km).
// The 25,000 km/year and 5,000 km/year lines are rough rules of thumb.
function flags(car, currentYear, maxKm) {
  const list = [];
  if (car.km && maxKm && car.km > maxKm) list.push('Plus de ' + formatKm(maxKm) + ' (ta limite)');
  const perYear = kmPerYearOfCar(car.km, car.year, currentYear);
  if (perYear !== null && perYear > 25000) list.push('Beaucoup de km par année (' + formatKm(perYear) + '/an)');
  if (perYear !== null && perYear < 5000 && currentYear - car.year >= 3) list.push('Très peu de km : demande pourquoi (garage, accident, compteur?)');
  return list;
}

// The valeur estimative is close to wholesale, so it only beats the asking
// price when the car is priced under the market. That's when to warn.
function taxFlag(car, percentBelow) {
  if (car.sellerType !== 'private' || car.referenceValueCents) return [];
  if (percentBelow === null || percentBelow < 5) return [];
  return ['Prix sous le marché : la SAAQ peut calculer la TVQ sur la valeur estimative, plus haute que le prix'];
}

// --- Putting it together ---

// Comparable prices more than 3 times higher or lower than the asking price
// are almost surely typos or a different car, so they don't count.
function keepNearPrice(comps, priceCents) {
  if (!priceCents) return comps;
  return comps.filter((c) => c <= priceCents * 3 && c >= priceCents / 3);
}

function analyse(car, costs, currentYear, maxKm) {
  const comps = keepNearPrice(parsePriceList(car.comparablesText), car.priceCents);
  const med = median(comps);
  const below = med ? percentBelowMedian(car.priceCents, med) : null;
  const tax = purchaseTax(car.priceCents, car.sellerType, car.referenceValueCents);
  const dayOne = dayOneCents(car.priceCents, tax, {
    rdprmCents: car.sellerType === 'private' ? RDPRM_CENTS : 0,
    inspectionCents: costs.inspectionCents,
  });
  const yearly = yearlyRunningCents(costs);
  return {
    comparableCount: comps.length,
    ignoredCount: splitPriceList(car.comparablesText).length - comps.length,
    medianCents: med,
    percentBelow: below,
    verdict: verdict(below, comps.length),
    tax,
    dayOneCents: dayOne,
    yearlyCents: yearly,
    monthlyCents: Math.round(yearly / 12),
    firstYearCents: dayOne + yearly,
    flags: taxFlag(car, below).concat(flags(car, currentYear, maxKm)),
  };
}

// --- Display helpers (still pure: they only build text) ---

function formatMoney(cents) {
  if (cents === null || cents === undefined) return '—';
  const dollars = Math.round(cents / 100);
  // fr-CA writes "12 500 $". Both spaces are no-break spaces (\u00a0 before
  // the $), so a line never ends with the number and starts with a lonely "$".
  return dollars.toLocaleString('fr-CA') + '\u00a0$';
}

function formatKm(km) {
  return Math.round(km).toLocaleString('fr-CA') + '\u00a0km'; // same: "km" stays with its number
}

// A saved car must have these fields, or we ignore it when loading.
function isValidSavedCar(item) {
  return (
    item !== null &&
    typeof item === 'object' &&
    typeof item.id === 'string' &&
    typeof item.title === 'string' &&
    Number.isInteger(item.priceCents)
  );
}

// A saved car keeps what was typed (item.input), so its costs are worked out
// again with today's costs: a car saved before you entered insurance would
// otherwise look cheaper than the others. Older saves without input stay as
// they were.
function refreshSaved(item, costs, currentYear, maxKm) {
  if (!item.input || !Number.isInteger(item.input.priceCents)) return item;
  const r = analyse(item.input, costs, currentYear, maxKm);
  return {
    ...item,
    verdictKey: r.verdict.key,
    verdictLabel: r.verdict.label,
    firstYearCents: r.firstYearCents,
    monthlyCents: r.monthlyCents,
  };
}

// Shortlist order: cheapest first year at the top.
function sortShortlist(items) {
  return [...items].sort((a, b) => a.firstYearCents - b.firstYearCents);
}

if (typeof module !== 'undefined') {
  module.exports = {
    DEFAULT_REGISTRATION_CENTS,
    RDPRM_CENTS,
    cleanNumber,
    toCents,
    toWholeNumber,
    keepNearPrice,
    MAX_CENTS,
    gasPriceToCents,
    splitPriceList,
    parsePriceList,
    median,
    percentBelowMedian,
    verdict,
    purchaseTax,
    yearlyGasCents,
    yearlyRunningCents,
    dayOneCents,
    kmPerYearOfCar,
    flags,
    taxFlag,
    analyse,
    formatMoney,
    formatKm,
    isValidSavedCar,
    sortShortlist,
    refreshSaved,
    parseAd,
  };
}
