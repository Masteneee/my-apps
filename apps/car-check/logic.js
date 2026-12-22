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

// Tidies a typed number so Number() can read it. In French the comma is the
// decimal point ("8,5"), in English it separates thousands ("12,500"). So a
// comma with only 1 or 2 digits after it at the end becomes a point, and any
// other comma is removed. A "CAD" copied with the price is dropped.
// "km" is not: in a pasted ad, "145 000 km" must never count as a price.
function cleanNumber(text) {
  return String(text)
    .replace(/[\s$]/g, '')
    .replace(/cad$/i, '')
    .replace(/,(\d{1,2})$/, '.$1')
    .replace(/,/g, '');
}

// Turns "$12,500", "12 500", "12500.50", "12 500,50" into cents. Returns null
// if it isn't a number.
function toCents(text) {
  if (text === null || text === undefined) return null;
  const clean = cleanNumber(text);
  if (clean === '') return null;
  const value = Number(clean);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100);
}

// Gas price per litre. Pump prices have 3 decimals ("1,659"), so here a comma
// is always the decimal point.
function gasPriceToCents(text) {
  return toCents(String(text).replace(',', '.'));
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
// thumb, not an official scale: 15%+ under the market is a steal.
function verdict(percentBelow, comparableCount) {
  if (percentBelow === null) return { key: 'none', label: 'Ajoute des prix comparables' };
  let result;
  if (percentBelow >= 15) result = { key: 'steal', label: 'Vol (très bon prix)' };
  else if (percentBelow >= 5) result = { key: 'good', label: 'Bon prix' };
  else if (percentBelow > -5) result = { key: 'fair', label: 'Prix du marché' };
  else result = { key: 'high', label: 'Cher pour le marché' };
  // With 1 or 2 comparables the median means little, so we say so.
  result.weak = comparableCount < 5;
  return result;
}

// --- Taxes when you buy in Quebec ---

// Private seller: no GST. The buyer pays QST to the SAAQ at the transfer, on
// the HIGHER of the price paid and the car's reference value (Revenu Québec).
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
  if (car.sellerType === 'private' && !car.referenceValueCents) list.push('Taxe estimée sur le prix : la SAAQ peut la calculer sur une valeur plus haute');
  return list;
}

// --- Putting it together ---

function analyse(car, costs, currentYear, maxKm) {
  const comps = parsePriceList(car.comparablesText);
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
    flags: flags(car, currentYear, maxKm),
  };
}

// --- Display helpers (still pure: they only build text) ---

function formatMoney(cents) {
  if (cents === null || cents === undefined) return '—';
  const dollars = Math.round(cents / 100);
  // fr-CA writes "12 500 $". The space is a narrow no-break space.
  return dollars.toLocaleString('fr-CA') + ' $';
}

function formatKm(km) {
  return Math.round(km).toLocaleString('fr-CA') + ' km';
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
    analyse,
    formatMoney,
    formatKm,
    isValidSavedCar,
    sortShortlist,
  };
}
