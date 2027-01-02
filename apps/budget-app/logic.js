// logic.js: pure functions only.
// "Pure" means: they take inputs and return an output. They never touch the page
// (the DOM) or localStorage. That is what makes them easy to test in tests.js.
//
// All money is in CENTS, as whole numbers (1250 means $12.50).
// Computers store decimals like 0.1 slightly wrong, so 0.1 + 0.2 gives
// 0.30000000000000004. Whole numbers never have that problem.

// ---------- Categories ----------

// Expense categories, in the order the buttons appear on the page.
const EXPENSE_CATEGORIES = ['Food', 'Transport', 'Fun', 'School', 'Bills', 'Other'];

// Income categories: job pay, gifts, anything else.
const INCOME_CATEGORIES = ['Job', 'Gift', 'Other'];

// A small picture for each category, so the list is easy to scan.
const CATEGORY_ICONS = {
  Food: '🍔',
  Transport: '🚌',
  Fun: '🎉',
  School: '📚',
  Bills: '🧾',
  Other: '✨',
  Job: '💼',
  Gift: '🎁',
};

// One calm colour per expense category, for the donut chart, the dots in its
// legend and the Plan bars. Stamp-ink colours that go with the receipt look.
// No red on purpose: spending isn't an emergency.
// Two rules picked them:
// - every slice stands out by at least 3:1 on the light paper AND on the
//   dark paper, so each one is a middle tone;
// - neighbours differ in LIGHTNESS, not only in hue (three darker, three
//   lighter). About 1 person in 12 can't tell some hues apart (red-green
//   colour blindness); a darker slice next to a lighter one still reads.
// These are never saved: backups hold category names, not colours.
const CATEGORY_COLORS = {
  Food: '#b5522a',      // copper (darker)
  Transport: '#247275', // deep teal (darker)
  Fun: '#cf70cc',       // orchid (lighter)
  School: '#ce7f24',    // ochre (lighter)
  Bills: '#3d62cf',     // ink blue (darker)
  Other: '#908b7c',     // warm grey (lighter)
};
const FALLBACK_COLOR = '#908b7c'; // for a category we don't know (shouldn't happen)

// Returns the list of category names for 'expense' or 'income'.
function categoriesFor(type) {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

// ---------- Money ----------

// The biggest amount we accept in one entry: $1,000,000. Anything bigger is
// almost surely a typo (an extra zero or two).
const MAX_AMOUNT_CENTS = 100000000;

// Turns what the person typed into whole cents, or null if it isn't a valid amount.
// Accepts "12", "12.5", "12,50" (Quebec style), "$12", "12 $" and "1 234,56".
// We never use parseFloat(text) * 100 because 0.29 * 100 = 28.999999999999996.
// Instead we split the text into the dollars part and the cents part, as text.
function parseAmountToCents(text) {
  if (typeof text !== 'string') return null;

  // Remove dollar signs and every kind of space (\s also matches the special
  // non-breaking space that French keyboards and copy-paste sometimes insert).
  const cleaned = text.replace(/[$\s]/g, '');

  // Allowed shape: some digits, then optionally ONE "." or "," and 0 to 2 digits.
  // ^ and $ mean "the whole text must match", not just part of it.
  const match = cleaned.match(/^(\d*)(?:[.,](\d{0,2}))?$/);
  if (match === null) return null;

  const dollarsText = match[1];
  const centsText = match[2] || '';
  if (dollarsText === '' && centsText === '') return null; // empty, or only "$" / "."

  // "5" after the separator means 50 cents, not 5 cents, so pad it to 2 digits.
  const cents = Number(dollarsText || '0') * 100 + Number(centsText.padEnd(2, '0'));

  if (cents <= 0 || cents > MAX_AMOUNT_CENTS) return null;
  return cents;
}

// 1250 -> "$12.50", 123456 -> "$1,234.56", -500 -> "-$5.00"
function formatCents(cents) {
  const sign = cents < 0 ? '-' : '';
  const positive = Math.abs(cents);
  const dollars = Math.floor(positive / 100);
  const rest = positive % 100;
  // toLocaleString('en-US') adds the thousands commas: 1234 -> "1,234".
  return sign + '$' + dollars.toLocaleString('en-US') + '.' + String(rest).padStart(2, '0');
}

// 1250 -> "12.50". Used to fill the amount box when editing an entry.
function centsToInputValue(cents) {
  const dollars = Math.floor(cents / 100);
  const rest = cents % 100;
  return dollars + '.' + String(rest).padStart(2, '0');
}

// ---------- Dates ----------
// Dates are stored as text like "2026-11-05" (year-month-day).
// That format sorts correctly as plain text: "2026-11-05" > "2026-10-31".

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// Adds a zero in front of single digits: 5 -> "05".
function twoDigits(number) {
  return String(number).padStart(2, '0');
}

// Today's date as "YYYY-MM-DD" in the person's LOCAL time.
// We don't use new Date().toISOString() because that gives UTC time:
// at 9 pm in Montreal it is already tomorrow in UTC.
function todayISO(now = new Date()) {
  return now.getFullYear() + '-' + twoDigits(now.getMonth() + 1) + '-' + twoDigits(now.getDate());
}

// "2026-11-05" -> "2026-11". Two entries are in the same month if this matches.
function monthKey(isoDate) {
  return isoDate.slice(0, 7);
}

// "2026-11" -> "November 2026"
function monthLabel(key) {
  const year = key.slice(0, 4);
  const monthIndex = Number(key.slice(5, 7)) - 1;
  return MONTH_NAMES[monthIndex] + ' ' + year;
}

// Moves a date by a number of days: addDays("2026-11-01", -1) -> "2026-10-31".
// new Date(year, month, day) fixes overflow for us (day 0 = last day of previous month).
function addDays(isoDate, days) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return todayISO(new Date(year, month - 1, day + days));
}

// "Today", "Yesterday", or a short date like "Nov 3".
function friendlyDate(isoDate, todayIsoDate) {
  if (isoDate === todayIsoDate) return 'Today';
  if (isoDate === addDays(todayIsoDate, -1)) return 'Yesterday';
  const monthIndex = Number(isoDate.slice(5, 7)) - 1;
  const day = Number(isoDate.slice(8, 10));
  return MONTH_NAMES[monthIndex].slice(0, 3) + ' ' + day;
}

// ---------- Entries ----------
// An entry looks like:
// { id: 'k3x9a', type: 'expense', amountCents: 1250, category: 'Food',
//   note: 'Lunch', date: '2026-11-05', createdAt: 1793900000000 }

// Checks that something loaded from storage really looks like an entry,
// so one broken item can't crash the whole page.
function isValidEntry(entry) {
  return (
    typeof entry === 'object' && entry !== null &&
    typeof entry.id === 'string' && entry.id !== '' &&
    (entry.type === 'expense' || entry.type === 'income') &&
    Number.isInteger(entry.amountCents) && entry.amountCents > 0 &&
    // Only names from the category lists. A plain typeof check let saved text
    // like 'constructor' through, and CATEGORY_ICONS['constructor'] is a
    // built-in function, not undefined, so icons, colours and totals broke.
    categoriesFor(entry.type).includes(entry.category) &&
    typeof entry.note === 'string' &&
    typeof entry.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) &&
    typeof entry.createdAt === 'number'
  );
}

// Only the entries whose date is in the given month ("2026-11").
function entriesInMonth(entries, key) {
  return entries.filter((entry) => monthKey(entry.date) === key);
}

// Newest date first. Two entries on the same day: the one added last comes first.
// We copy the array first ([...entries]) because .sort() changes the array it's
// called on, and we don't want to scramble the caller's data by surprise.
function sortNewestFirst(entries) {
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return b.createdAt - a.createdAt;
  });
}

// Returns a NEW list where the entry with this id has the changes applied.
// The id itself can never change.
function updateEntry(entries, id, changes) {
  return entries.map((entry) => (entry.id === id ? { ...entry, ...changes, id: entry.id } : entry));
}

// Returns a NEW list without the entry that has this id.
function deleteEntry(entries, id) {
  return entries.filter((entry) => entry.id !== id);
}

// ---------- Totals ----------

// Money in, money out and what's left, for whatever entries you pass in
// (usually this month's).
function monthTotals(entries) {
  let inCents = 0;
  let outCents = 0;
  for (const entry of entries) {
    if (entry.type === 'income') inCents += entry.amountCents;
    else outCents += entry.amountCents;
  }
  return { inCents, outCents, leftCents: inCents - outCents };
}

// How much went to each expense category, biggest first.
// Returns [{ category: 'Food', cents: 4200, percent: 60 }, ...]
// percent = share of all spending, rounded, shown in the chart legend.
// Categories with nothing spent are left out.
function totalsByCategory(entries) {
  const sums = {};
  let totalOut = 0;
  for (const entry of entries) {
    if (entry.type !== 'expense') continue; // income isn't spending
    sums[entry.category] = (sums[entry.category] || 0) + entry.amountCents;
    totalOut += entry.amountCents;
  }

  const rows = Object.keys(sums).map((category) => ({
    category,
    cents: sums[category],
    percent: Math.round((sums[category] * 100) / totalOut),
  }));

  // Biggest first. On a tie, keep the same order as the category buttons,
  // so the list doesn't jump around randomly.
  rows.sort((a, b) => {
    if (b.cents !== a.cents) return b.cents - a.cents;
    return categoryOrder(a.category) - categoryOrder(b.category);
  });
  return rows;
}

// Position of a category in the button order (unknown ones go last).
function categoryOrder(category) {
  const index = EXPENSE_CATEGORIES.indexOf(category);
  return index === -1 ? EXPENSE_CATEGORIES.length : index;
}

// ---------- Chart ----------

// Turns the rows from totalsByCategory into the three lists a chart needs:
// names, amounts and colours, all in the same order (item 0 of each list
// belongs together). Amounts stay in cents; app.js formats them for tooltips.
function chartSlices(rows) {
  return {
    labels: rows.map((row) => row.category),
    cents: rows.map((row) => row.cents),
    colors: rows.map((row) => CATEGORY_COLORS[row.category] || FALLBACK_COLOR),
  };
}

// A sentence describing the chart, for people using a screen reader
// (a chart is a picture, so it needs words too).
function chartDescription(rows) {
  if (rows.length === 0) return 'Nothing spent yet.';
  const parts = rows.map((row) => row.category + ' ' + formatCents(row.cents) + ' (' + row.percent + '%)');
  return 'Spending by category: ' + parts.join(', ') + '.';
}

// ---------- Data for the hand-drawn SVG charts ----------
// These only prepare the numbers; charts.js turns them into shapes.

// Where each donut slice starts and ends, as fractions of the full circle
// (0 = top, 1 = all the way round). Rows come from totalsByCategory.
// We use exact cents, not the rounded percent, so the slices always add to 1.
function donutArcs(rows) {
  const total = rows.reduce((sum, row) => sum + row.cents, 0);
  if (total === 0) return [];
  let start = 0;
  return rows.map((row) => {
    const end = start + row.cents / total;
    const arc = { category: row.category, cents: row.cents, start, end,
      color: CATEGORY_COLORS[row.category] || FALLBACK_COLOR };
    start = end;
    return arc;
  });
}

// Money in and out for the last `count` months, oldest first, ending at endKey.
// Returns [{ key: '2026-12', label: 'Dec', inCents, outCents }, ...]
function monthlyTrend(entries, endKey, count = 6) {
  const months = [];
  // Counting i DOWN (5, 4 ... 0) and going back i months gives the oldest month
  // first and endKey last, the order a chart reads left to right.
  for (let i = count - 1; i >= 0; i -= 1) {
    const key = shiftMonth(endKey, -i);
    const totals = monthTotals(entriesInMonth(entries, key));
    months.push({
      key,
      label: MONTH_NAMES[Number(key.slice(5, 7)) - 1].slice(0, 3),
      inCents: totals.inCents,
      outCents: totals.outCents,
    });
  }
  return months;
}

// The same months, one row per expense category, biggest total first:
// [{ category, months: [{ label, cents, finished }], averageCents }, ...]
// averageCents = a usual month. It only counts FINISHED months (half of January
// would pull it down) and starts at your first entry (the months before you
// used the app aren't real $0 months). null when there's no such month yet.
function categoryTrend(entries, endKey, todayKey, count = 6) {
  const firstKey = monthRange(entries, todayKey).first;
  const months = monthlyTrend(entries, endKey, count).map(({ key, label }) => ({
    key,
    label,
    finished: key < todayKey,
    spent: Object.fromEntries(totalsByCategory(entriesInMonth(entries, key)).map((row) => [row.category, row.cents])),
  }));
  const counted = months.filter((month) => month.finished && month.key >= firstKey);
  const sum = (list, category) => list.reduce((total, month) => total + (month.spent[category] || 0), 0);

  return EXPENSE_CATEGORIES
    .filter((category) => sum(months, category) > 0)
    .sort((a, b) => sum(months, b) - sum(months, a))
    .map((category) => ({
      category,
      months: months.map(({ label, finished, spent }) => ({ label, cents: spent[category] || 0, finished })),
      averageCents: counted.length === 0 ? null : Math.round(sum(counted, category) / counted.length),
    }));
}

// Spending on each day of a month: [day1Cents, day2Cents, ...], one number per day.
function dailySpending(monthEntries, key) {
  const days = new Array(daysInMonth(key)).fill(0);
  for (const entry of monthEntries) {
    if (entry.type !== 'expense' || monthKey(entry.date) !== key) continue;
    days[Number(entry.date.slice(8, 10)) - 1] += entry.amountCents;
  }
  return days;
}

// Running total: how much had gone out by the end of each day.
// [5, 0, 10] -> [5, 5, 15]. Used for the "pace" line (this month vs last).
function runningTotal(days) {
  let sum = 0;
  return days.map((cents) => (sum += cents));
}

// How strong a day looks on the calendar: 0 (nothing) to 4 (your biggest day).
// Relative to the month's biggest day. Any spending at all shows at least 1,
// so a small day never looks the same as a day with nothing.
function heatLevel(cents, maxCents) {
  if (cents <= 0 || maxCents <= 0) return 0;
  return Math.max(1, Math.ceil((cents / maxCents) * 4));
}

// ---------- Month switcher and comparison ----------

// Moves a month key by some months: shiftMonth("2026-01", -1) -> "2025-12".
// Like addDays, new Date(year, monthIndex, 1) fixes overflow for us
// (month index -1 means December of the year before).
function shiftMonth(key, delta) {
  const year = Number(key.slice(0, 4));
  const monthIndex = Number(key.slice(5, 7)) - 1;
  const date = new Date(year, monthIndex + delta, 1);
  return date.getFullYear() + '-' + twoDigits(date.getMonth() + 1);
}

// The months the switcher can show: from the oldest entry's month to the
// newest one, and always including this month. Month keys compare correctly
// as text ("2026-09" < "2026-11"), so < and > work here.
function monthRange(entries, todayKey) {
  let first = todayKey;
  let last = todayKey; // an entry dated in the future stretches this
  for (const entry of entries) {
    const key = monthKey(entry.date);
    if (key < first) first = key;
    if (key > last) last = key;
  }
  return { first, last };
}

// Keeps a month inside the range (for example after deleting the only entry
// of an old month, that month may no longer be in the range).
function clampMonth(key, range) {
  if (key < range.first) return range.first;
  if (key > range.last) return range.last;
  return key;
}

// What to call the month we compare with: "last month" when looking at this
// month, or "in September" when looking back at October.
function previousMonthName(viewedKey, todayKey) {
  if (viewedKey === todayKey) return 'last month';
  const previousKey = shiftMonth(viewedKey, -1);
  return 'in ' + MONTH_NAMES[Number(previousKey.slice(5, 7)) - 1];
}

// Whole dollars without ".00": 4000 -> "$40", 1250 -> "$12.50".
// Easier to read inside a sentence.
function formatCentsShort(cents) {
  return cents % 100 === 0 ? formatCents(cents).slice(0, -3) : formatCents(cents);
}

// Spending per category in two months, side by side. Expenses only.
// Returns [{ category, cents, previousCents, diffCents }], where diffCents is
// this month minus the other month (below zero = spent less). A category
// shows up if it had spending in EITHER month. Biggest this month first.
function compareCategories(monthEntries, previousEntries) {
  const now = {};
  const before = {};
  for (const entry of monthEntries) {
    if (entry.type === 'expense') now[entry.category] = (now[entry.category] || 0) + entry.amountCents;
  }
  for (const entry of previousEntries) {
    if (entry.type === 'expense') before[entry.category] = (before[entry.category] || 0) + entry.amountCents;
  }

  // Every category that appears in either month, without duplicates.
  // A Set is a list that ignores repeats.
  const categories = new Set([...Object.keys(now), ...Object.keys(before)]);
  const rows = [...categories].map((category) => {
    const cents = now[category] || 0;
    const previousCents = before[category] || 0;
    return { category, cents, previousCents, diffCents: cents - previousCents };
  });

  rows.sort((a, b) => {
    if (b.cents !== a.cents) return b.cents - a.cents;
    if (b.previousCents !== a.previousCents) return b.previousCents - a.previousCents;
    return categoryOrder(a.category) - categoryOrder(b.category);
  });
  return rows;
}

// A fair comparison. On Dec 4 you've only had 4 days to spend, so
// comparing with ALL of November makes December always look small. This
// keeps only the entries from day 1 to `dayNumber` of the other month
// (Nov 1 to 4). If that month is shorter (Mar 31 vs Feb), all of it counts.
function entriesUpToDay(entries, dayNumber) {
  return entries.filter((entry) => Number(entry.date.slice(8, 10)) <= dayNumber);
}

// The comparison title: "vs November 1–4" (this month), "vs November 1"
// on the 1st, or "vs September" when you look back at a whole month.
// otherMonthDays: how many days the other month has. On March 30 we compare
// with ALL of February, so the title says "February 1–28", never "1–30".
function fairCompareTitle(otherMonthName, dayNumber, otherMonthDays = 31) {
  const month = otherMonthName.replace(/^in /, '');
  if (dayNumber === null) return 'vs ' + month;
  const lastDay = Math.min(dayNumber, otherMonthDays);
  return 'vs ' + month + ' 1' + (lastDay > 1 ? '–' + lastDay : '');
}

// A calm sentence for a difference: "$40 less than last month",
// "$12.50 more than in September", "the same as last month".
// Just facts, no judging words like "over" or "too much".
function comparisonText(diffCents, otherMonthName) {
  if (diffCents === 0) return 'the same as ' + otherMonthName;
  const word = diffCents < 0 ? ' less than ' : ' more than ';
  return formatCentsShort(Math.abs(diffCents)) + word + otherMonthName;
}

// ---------- Bills and subscriptions ----------
// A bill looks like:
// { id: 'b1', name: 'Phone', amountCents: 3500, period: 'month' (or 'year'),
//   firstDue: '2026-12-15', createdAt: 1793900000000 }
// firstDue is the date you typed. We never change it: every later due date is
// worked out from it, so a bill due on the 31st comes back on the 31st (or the
// last day of shorter months) instead of sliding to the 28th forever.

const BILL_PERIODS = ['month', 'year'];
const MAX_BILL_NAME_LENGTH = 40; // same as maxlength on the bill name box

// Moves a date by whole months, keeping the day when the month has it:
// addMonths("2027-01-31", 1) -> "2027-02-28", addMonths("2027-01-31", 2) -> "2027-03-31".
function addMonths(isoDate, months) {
  const [year, month, day] = isoDate.split('-').map(Number);
  const total = (month - 1) + months;
  const newYear = year + Math.floor(total / 12);
  const newMonth = ((total % 12) + 12) % 12 + 1;
  const key = newYear + '-' + twoDigits(newMonth);
  return key + '-' + twoDigits(Math.min(day, daysInMonth(key)));
}

// The next due date on or after today. Counting from firstDue each time
// (firstDue + 1 period, + 2 periods...) is what keeps the 31st on the 31st.
function nextDueDate(bill, todayIsoDate) {
  const step = bill.period === 'year' ? 12 : 1;
  let count = 0;
  let due = bill.firstDue;
  // A loop with a limit: even a bill from 100 years ago stops (1,200 months).
  while (due < todayIsoDate && count < 1200) {
    count += 1;
    due = addMonths(bill.firstDue, count * step);
  }
  return due;
}

// What a bill costs in a year: 12 times the amount if it's monthly.
function billYearlyCents(bill) {
  return bill.period === 'year' ? bill.amountCents : bill.amountCents * 12;
}

// The bills, soonest first, with their next due date and how many days away.
function upcomingBills(bills, todayIsoDate) {
  return bills
    .map((bill) => {
      const due = nextDueDate(bill, todayIsoDate);
      const daysAway = Math.round((Date.parse(due + 'T12:00:00Z') - Date.parse(todayIsoDate + 'T12:00:00Z')) / 86400000);
      return { bill, due, daysAway };
    })
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.bill.name.localeCompare(b.bill.name)));
}

// "Today", "Tomorrow", "In 5 days", then a date for anything further than a week.
function dueText(due, daysAway) {
  if (daysAway === 0) return 'Today';
  if (daysAway === 1) return 'Tomorrow';
  if (daysAway <= 7) return 'In ' + daysAway + ' days';
  return formatLongDate(due);
}

// The yearly total as one calm sentence (no judging words).
function billsTotalText(bills) {
  const yearly = bills.reduce((sum, bill) => sum + billYearlyCents(bill), 0);
  if (yearly === 0) return '';
  return 'About ' + formatCentsShort(yearly) + ' a year, or ' + formatCentsShort(Math.round(yearly / 12)) + ' a month.';
}

// Reads the "New bill" form. Returns { ok: true, fields } or { ok: false, field, message }.
// field names the box to fix, so app.js can mark it and put the cursor there.
function validateBillInput(nameText, amountText, period, dateText) {
  const name = nameText.trim();
  if (name === '') return { ok: false, field: 'name', message: 'Give it a name, like "Phone".' };
  const amountCents = parseAmountToCents(amountText);
  if (amountCents === null) return { ok: false, field: 'amount', message: 'Type an amount, like 12.99.' };
  if (!BILL_PERIODS.includes(period)) return { ok: false, field: 'period', message: 'Pick monthly or yearly.' };
  if (!isSensibleDate(dateText)) return { ok: false, field: 'date', message: 'Pick the next date it\'s due.' };
  return { ok: true, fields: { name: name.slice(0, MAX_BILL_NAME_LENGTH), amountCents, period, firstDue: dateText } };
}

// Checks one bill (from localStorage or a backup) and returns a clean copy, or null.
function cleanBill(raw) {
  if (typeof raw !== 'object' || raw === null) return null;
  if (typeof raw.id !== 'string' || raw.id === '' || raw.id.length > MAX_ID_LENGTH) return null;
  if (typeof raw.name !== 'string' || raw.name.trim() === '') return null;
  if (!Number.isInteger(raw.amountCents) || raw.amountCents <= 0 || raw.amountCents > MAX_AMOUNT_CENTS) return null;
  if (!BILL_PERIODS.includes(raw.period) || !isRealDate(raw.firstDue)) return null;
  if (!Number.isFinite(raw.createdAt)) return null;
  return {
    id: raw.id,
    // cutText (not slice) so a cut never keeps half an emoji, and trim() again
    // after the cut so the name never ends with a space (same fix as notes).
    name: cutText(raw.name.trim(), MAX_BILL_NAME_LENGTH).trim(),
    amountCents: raw.amountCents,
    period: raw.period,
    firstDue: raw.firstDue,
    createdAt: raw.createdAt,
  };
}

// Cleans a whole list (bad ones and repeated ids are dropped).
function cleanBills(raw) {
  if (!Array.isArray(raw)) return { bills: [], skipped: 0 };
  const bills = [];
  const seen = new Set();
  let skipped = 0;
  for (const item of raw) {
    const bill = cleanBill(item);
    if (bill === null || seen.has(bill.id)) {
      skipped += 1;
      continue;
    }
    seen.add(bill.id);
    bills.push(bill);
  }
  return { bills, skipped };
}

// ---------- Subscription price watcher ----------
// Subscriptions go up quietly. When the newest payment that matches a bill is
// HIGHER than the bill, we say so, and you can update the bill in one tap.

// "Spotify P2B3 Stockholm" -> " spotify p2b3 stockholm " (no accents, no
// punctuation, spaces around) so we can look for whole words.
function wordsOf(text) {
  return ' ' + String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
}

// True if the entry's note has the bill's name in it as whole words.
// "Phone" matches "Phone bill Fido", not "Headphones".
function paymentMatchesBill(note, billName) {
  const name = wordsOf(billName);
  return name.trim() !== '' && wordsOf(note).includes(name);
}

// True if the payment belongs to this bill and not to one with a longer,
// more exact name: "Phone insurance" is for the "Phone insurance" bill, even
// though the word "Phone" is in there too. The longer name must contain this
// one: an "Internet" bill doesn't take a "Fido internet" payment from "Fido".
function isBillsOwnPayment(note, bill, bills) {
  const name = wordsOf(bill.name);
  return paymentMatchesBill(note, bill.name) && !bills.some((other) =>
    wordsOf(other.name) !== name && wordsOf(other.name).includes(name) && paymentMatchesBill(note, other.name));
}

// How far back a payment can be and still count: a bit more than one period.
const PRICE_LOOKBACK_DAYS = { month: 62, year: 400 };
// A payment over 3 times the bill is probably something else with the same
// word in it (a phone BOUGHT at a store named Phone...), so we ignore it.
const PRICE_MAX_RATIO = 3;

function daysFromTo(fromIso, toIso) {
  // Both dates at noon UTC, so a daylight-saving change (a 23- or 25-hour day)
  // can never push the result across a day line. 86400000 ms = 1 day.
  return Math.round((Date.parse(toIso + 'T12:00:00Z') - Date.parse(fromIso + 'T12:00:00Z')) / 86400000);
}

// [{ bill, entry, oldCents, newCents, yearlyExtraCents }] for each bill whose
// latest matching payment went up. `dismissedIds` = entry ids you waved off.
// A wave-off is saved as "billId:entryId": one payment can match two bills
// ("Fido internet"), and saying no for Fido must not hide Internet's slip.
function dismissKey(bill, entry) {
  return bill.id + ':' + entry.id;
}

function priceIncreases(bills, entries, todayIsoDate, dismissedIds) {
  const dismissed = new Set(dismissedIds || []);
  const found = [];
  for (const bill of bills) {
    const matches = entries
      .filter((e) => e.type === 'expense' && e.date <= todayIsoDate && isBillsOwnPayment(e.note, bill, bills) &&
        // Logged before the bill was added: the price you typed is the newer news
        // (you switched to a cheaper plan and added the bill again).
        e.createdAt >= bill.createdAt &&
        // Two bills with the same name ("Phone" for you and for a parent): a
        // payment of exactly the other one's price is the other one's.
        !bills.some((other) => other.id !== bill.id && wordsOf(other.name) === wordsOf(bill.name) && other.amountCents === e.amountCents))
      // Newest date first; on the same date, the one added last wins.
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
    const latest = matches[0];
    // Just the entry's id is how wave-offs were saved before Jan 2.
    if (!latest || dismissed.has(latest.id) || dismissed.has(dismissKey(bill, latest))) continue;
    if (daysFromTo(latest.date, todayIsoDate) > PRICE_LOOKBACK_DAYS[bill.period]) continue;
    if (latest.amountCents <= bill.amountCents) continue;
    if (latest.amountCents > bill.amountCents * PRICE_MAX_RATIO) continue;
    const extra = latest.amountCents - bill.amountCents;
    found.push({
      bill,
      entry: latest,
      oldCents: bill.amountCents,
      newCents: latest.amountCents,
      // A monthly bill that went up by $2 costs $24 more a year.
      yearlyExtraCents: bill.period === 'year' ? extra : extra * 12,
    });
  }
  return found;
}

// A copy of the bill with the new amount (same id, same due dates).
function billWithAmount(bill, amountCents) {
  return { ...bill, amountCents };
}

// ---------- Calm month recap ----------
// The recap shows during the first week of a month, about the month before.
const RECAP_DAYS = 7;

// True when the recap card should show: this month, first week, last month
// had entries, and you haven't closed this month's recap yet.
function showRecap(todayIsoDate, lastMonthEntries, dismissedKey) {
  const day = Number(todayIsoDate.slice(8, 10));
  const lastKey = shiftMonth(monthKey(todayIsoDate), -1);
  return day <= RECAP_DAYS && lastMonthEntries.length > 0 && dismissedKey !== lastKey;
}

// What to say about last month. Facts first (where the money went), then
// only GOOD things that are true. Nothing about what went badly: the
// numbers are on the page if you want them, the recap doesn't point at them.
// Returns { topCategory: { category, cents } or null, wins: [sentences] }.
function monthRecap(lastEntries, beforeEntries, goals, limits, lastKey) {
  const totals = monthTotals(lastEntries);
  const byCategory = totalsByCategory(lastEntries);
  const topCategory = byCategory.length ? { category: byCategory[0].category, cents: byCategory[0].cents } : null;
  const wins = [];

  if (totals.inCents > 0 && totals.leftCents > 0) {
    wins.push('You kept ' + formatCentsShort(totals.leftCents) + ' of what came in.');
  }
  const beforeOut = monthTotals(beforeEntries).outCents;
  if (beforeOut > 0 && totals.outCents < beforeOut) {
    wins.push('You spent ' + formatCentsShort(beforeOut - totals.outCents) + ' less than the month before.');
  }
  const rows = budgetRows(lastEntries, limits);
  const within = rows.filter((row) => !row.isOver).length;
  if (within > 0) {
    wins.push(within === rows.length
      ? 'You stayed within ' + (rows.length === 1 ? 'your budget.' : 'all ' + rows.length + ' budgets.')
      : 'You stayed within ' + within + ' of ' + rows.length + ' budgets.');
  }
  const saved = goals.reduce((sum, goal) =>
    sum + goal.deposits.filter((d) => monthKey(d.date) === lastKey).reduce((s, d) => s + d.amountCents, 0), 0);
  if (saved > 0) wins.push('You put ' + formatCentsShort(saved) + ' toward your goals.');
  // Always at least one true, kind sentence.
  if (wins.length === 0) {
    wins.push('You logged ' + countEntries(lastEntries.length) + '. Keeping track is the hard part.');
  }
  return { topCategory, wins };
}

// ---------- Bank CSV import ----------
// Your bank's website can download your transactions as a CSV file: plain
// text, one line per transaction, values separated by commas (or ; or tabs).
// You pick which column is the date, the amount and the description, check
// a preview, then import. Lines already in the app are skipped. All of this
// happens in your browser: the file is never sent anywhere.

const MAX_BANK_FILE_BYTES = 1024 * 1024; // 1 MB is years of transactions
const MAX_BANK_ROWS = 5000;

// Turns the file's bytes into text. Most files are UTF-8, but some banks still
// use an older French/English alphabet, Windows-1252, where "é" is one byte
// that means nothing in UTF-8 ("Dépôt" became "D?p?t", so the column names
// weren't recognised). TextDecoder puts U+FFFD, the "unreadable" sign, in place of
// such a byte. But a UTF-8 file cut in the middle of its last letter has one too:
// if another accented letter (À to ÿ) came out right, the file IS UTF-8, so keep it.
function decodeBankText(bytes) {
  const text = new TextDecoder('utf-8').decode(bytes);
  if (!text.includes('\uFFFD') || /[À-ÿ]/.test(text)) return text;
  return new TextDecoder('windows-1252').decode(bytes);
}

// Splits CSV text into rows of cells. Handles "quoted, cells" and "" (a quote
// inside quotes). The separator (, ; or tab) is guessed from the
// first 20 lines. Empty lines are dropped.
function parseCsv(text) {
  // Count separators OUTSIDE quotes only: in "Café, croissant";"-12,50" the
  // commas are text, and the ; is the real separator. /"[^"]*"/g removes
  // every quoted part before counting.
  const lines = text.split(/\r\n|\r|\n/, 20).map((line) => line.replace(/"[^"]*"/g, ''));
  const count = (line, ch) => line.split(ch).length - 1;
  // Some banks write a sentence or two above the table, so one line isn't enough:
  // the separator is the one that cuts the most lines into 3 cells or more.
  const tableLines = (ch) => lines.filter((line) => count(line, ch) >= 2).length;
  // On a tie (or a file with 2 columns), look at how many there are on line 1.
  // Still a tie: ; wins, because a file that uses ; at all does it because its
  // amounts use the comma as the decimal mark (French style: -3,25).
  const separator = [';', ',', '\t'].sort((a, b) => tableLines(b) - tableLines(a) || count(lines[0], b) - count(lines[0], a))[0];

  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    // A quote only opens a quoted cell at the cell's START. In PIZZA 12" EXTRA
    // it's an inch mark: treating it as an opening quote swallowed the next lines.
    } else if (ch === '"' && cell.trim() === '') inQuotes = true;
    else if (ch === separator) { row.push(cell.trim()); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  return rows;
}

// A bank amount as SIGNED cents: "-12.50" -> -1250, "(12.50)" -> -1250,
// "1 234,56 $" -> 123456, "12.5" -> 1250. Not a number -> null.
function parseBankAmount(text) {
  if (typeof text !== 'string') return null;
  let cleaned = text.replace(/[$\s ]|CAD/gi, '');
  let negative = false;
  // Accountants write money going out as "(12.50)" instead of "-12.50".
  // negative = !negative (not just true): "(-12.50)" is two minuses, so plus.
  if (/^\(.*\)$/.test(cleaned)) { negative = true; cleaned = cleaned.slice(1, -1); }
  if (cleaned.startsWith('-')) { negative = !negative; cleaned = cleaned.slice(1); }
  else if (cleaned.endsWith('-')) { negative = !negative; cleaned = cleaned.slice(0, -1); }
  else if (cleaned.startsWith('+')) cleaned = cleaned.slice(1);
  // "1,234.56" (English) or "1234,56" (French): the LAST . or , followed by
  // 1 or 2 digits is the decimal point; any other . or , separates thousands.
  // The "?" in "*?" makes the first part LAZY: it takes as few characters as it
  // can, which leaves the final ",56" or ".5" for the cents group.
  const match = cleaned.match(/^([\d.,]*?)(?:[.,](\d{1,2}))?$/);
  if (!match || !/^[\d.,]*$/.test(match[1])) return null;
  const whole = match[1].replace(/[.,]/g, '');
  if (whole === '' && match[2] === undefined) return null;
  const cents = Number(whole || '0') * 100 + Number((match[2] || '').padEnd(2, '0'));
  if (!Number.isFinite(cents) || cents > MAX_AMOUNT_CENTS) return null;
  return negative ? -cents : cents;
}

// A bank date in the order you picked, as "YYYY-MM-DD", or null.
// Accepts / - . or spaces between the parts, and 2-digit years (26 -> 2026).
function parseBankDate(text, order) {
  if (typeof text !== 'string') return null;
  // "2026-12-05T14:32:00" (date + time): keep only the date before the T.
  const dateOnly = text.trim().replace(/^(\d{4}-\d{1,2}-\d{1,2})T.*$/, '$1');
  // "20261215" (BMO): eight digits with no separators are always year first.
  if (/^(19|20)\d{6}$/.test(dateOnly)) {
    const iso = dateOnly.slice(0, 4) + '-' + dateOnly.slice(4, 6) + '-' + dateOnly.slice(6);
    return isRealDate(iso) ? iso : null;
  }
  const parts = dateOnly.split(/[\/\-. ]+/).slice(0, 3);
  if (parts.length !== 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  // Put the three parts in year, month, day order whatever order the bank used.
  // [y, m, d] = [...] is "destructuring": each name takes one item of the list.
  let [y, m, d] = order === 'ymd' ? parts : order === 'dmy' ? [parts[2], parts[1], parts[0]] : [parts[2], parts[0], parts[1]];
  if (y.length === 2) y = '20' + y;
  const iso = y + '-' + twoDigits(Number(m)) + '-' + twoDigits(Number(d));
  return isRealDate(iso) ? iso : null;
}

// Guesses the date order from a few sample dates. A part bigger than 12 can't
// be a month, which usually settles it. Year first when the first part has 4 digits.
function guessDateOrder(samples) {
  const split = samples.map((s) => String(s).trim().split(/[\/\-. ]+/))
    // Only real-looking dates: a last line like "Total for period" has three parts too.
    .filter((p) => p.length >= 3 && p.slice(0, 3).every((part) => /^\d/.test(part)));
  if (split.length === 0) return 'ymd';
  if (split.every((p) => p[0].length === 4)) return 'ymd';
  if (split.some((p) => Number(p[0]) > 12)) return 'dmy';
  if (split.some((p) => Number(p[1]) > 12)) return 'mdy';
  return 'dmy'; // Quebec banks usually write day/month/year
}

// Drops the sentences some banks write above the table ("Following data is valid
// as of..."): keeps everything from the first row, in the first 20, that has
// column names we know, or a date and an amount. No such row: changes nothing.
function skipBankIntro(rows) {
  const start = rows.slice(0, 20).findIndex((row) => {
    if (guessBankColumns([row]).hasHeader) return true;
    const dateCol = row.findIndex((c) => parseBankDate(c, guessDateOrder([c])) !== null);
    return dateCol >= 0 && row.some((c, i) => i !== dateCol && parseBankAmount(c) !== null);
  });
  return start > 0 ? rows.slice(start) : rows;
}

// Files with no column names and two money columns (out, then in, like TD and
// CIBC): no line has an amount in BOTH of two side-by-side cells, and both
// columns get used. Lines of another length ("Total") are ignored.
// Returns the "out" column's number, or -1.
function findOutInPair(rows, dateCol) {
  const width = rows[0].length;
  const full = rows.filter((row) => row.length === width);
  const filled = (row, i) => parseBankAmount(row[i]) !== null;
  const empty = (row, i) => row[i] === '';
  for (let i = 0; i + 1 < width; i += 1) {
    if (i === dateCol || i + 1 === dateCol) continue;
    const neverBoth = full.every((row) =>
      (filled(row, i) && empty(row, i + 1)) || (empty(row, i) && filled(row, i + 1)) || (empty(row, i) && empty(row, i + 1)));
    if (neverBoth && full.some((row) => filled(row, i)) && full.some((row) => filled(row, i + 1))) return i;
  }
  return -1;
}

// Guesses which column is which from the header (French or English names)
// or, without a header, from what the first line looks like.
// Returns { hasHeader, date, amount, moneyIn, description } (column numbers, or -1).
function guessBankColumns(rows) {
  const first = rows[0] || [];
  const find = (pattern) => first.findIndex((cell) => pattern.test(cell));
  const date = find(/date/i);
  // "Transaction Date" or "Transaction Type" also contain "transaction", so
  // that word is only a last resort, and never the column already used for the date.
  const notDate = (pattern) => first.findIndex((cell, i) => i !== date && pattern.test(cell));
  let description = notDate(/desc|libell|d[ée]tail|payee|b[ée]n[ée]ficiaire/i);
  // Tangerine has both: Name is the store, Memo is often "Rewards earned".
  if (description < 0) description = notDate(/^(name|nom)$/i);
  if (description < 0) description = notDate(/memo/i);
  if (description < 0) description = notDate(/transaction/i);
  const moneyIn = find(/d[ée]p[ôo]t|deposit|credit|cr[ée]dit|entr[ée]e/i);
  let amount = find(/montant|amount|retrait|withdraw|debit|d[ée]bit|sortie|cad/i);
  if (amount === moneyIn) amount = -1;
  if (date >= 0 && (amount >= 0 || moneyIn >= 0)) {
    return { hasHeader: true, date, amount, moneyIn: amount >= 0 ? moneyIn : -1, description };
  }
  // No header: the first cell that reads as a date, the first that reads as an amount, the longest text.
  const dateCol = first.findIndex((c) => parseBankDate(c, guessDateOrder([c])) !== null);
  // An amount column must show cents (45.10 or 45,10) somewhere in the first 30
  // lines: without that rule, an account number like 0123456 was read as $123,456.00.
  // [.,]\d{2} = the cents, \D*$ = then nothing but signs like "$" or ")" to the end.
  const showsCents = (c) => parseBankAmount(c) !== null && /[.,]\d{2}\D*$/.test(c);
  const outCol = rows.length > 0 ? findOutInPair(rows, dateCol) : -1;
  const amountCol = outCol >= 0 ? outCol : first.findIndex((c, i) => i !== dateCol && parseBankAmount(c) !== null &&
    rows.slice(0, 30).some((row) => showsCents(row[i])));
  const inCol = outCol >= 0 ? outCol + 1 : -1;
  let descCol = -1;
  first.forEach((c, i) => {
    // A balance or an account number isn't a description. Look at 30 lines: a
    // store can have a number for a name ("1642") on the first one.
    if (rows.slice(0, 30).every((row) => !row[i] || parseBankAmount(row[i]) !== null)) return;
    if (i !== dateCol && i !== amountCol && i !== inCol && (descCol < 0 || c.length > first[descCol].length)) descCol = i;
  });
  return { hasHeader: false, date: dateCol, amount: amountCol, moneyIn: inCol, description: descCol };
}

// Turns the file's rows into entry fields, using your column choices.
// mapping = { hasHeader, date, amount, moneyIn, description, dateOrder, outIsNegative }
// - One amount column: outIsNegative true means "-12.50" is spending (most banks).
// - Two columns (moneyIn >= 0): `amount` is money out, `moneyIn` is money in.
// Returns { items: [{ type, amountCents, date, note }], skipped, tooMany } where
// skipped counts lines that couldn't be read (no date, no amount, or 0) and
// tooMany the lines past the limit, which are left out.
function bankRowsToItems(rows, mapping) {
  const items = [];
  let skipped = 0;
  const allRows = mapping.hasHeader ? rows.slice(1) : rows;
  const body = allRows.slice(0, MAX_BANK_ROWS);
  for (const row of body) {
    const date = parseBankDate(row[mapping.date] || '', mapping.dateOrder);
    let signed = null;
    if (mapping.moneyIn >= 0) {
      const out = parseBankAmount(row[mapping.amount] || '');
      const inn = parseBankAmount(row[mapping.moneyIn] || '');
      // Two columns: banks write both columns as positive numbers, so the sign
      // comes from WHICH column has a number, not from the number itself.
      if (out) signed = -Math.abs(out);
      else if (inn) signed = Math.abs(inn);
    } else {
      const value = parseBankAmount(row[mapping.amount] || '');
      if (value !== null) signed = mapping.outIsNegative ? value : -value;
    }
    if (date === null || !signed) {
      skipped += 1;
      continue;
    }
    const note = mapping.description >= 0 ? String(row[mapping.description] || '').replace(/\s+/g, ' ').trim() : '';
    // trim() again AFTER the cut: a cut that lands just after a space kept that
    // space, and a backup (which trims notes) then gave back a different note.
    items.push({ type: signed < 0 ? 'expense' : 'income', amountCents: Math.abs(signed), date, note: cutText(note, MAX_NOTE_LENGTH).trim() });
  }
  return { items, skipped, tooMany: allRows.length - body.length };
}

// "Skip lines already imported": a line matches an entry with the same type,
// date, amount and note. We count matches instead of just checking "is it
// there", so two real $3 coffees on the same day both get in the first time,
// and neither is added again when you import the same file twice.
function onlyNewItems(existingEntries, items) {
  const key = (e) => [e.type, e.date, e.amountCents, e.note.trim().toLowerCase()].join('|');
  const have = new Map();
  for (const entry of existingEntries) have.set(key(entry), (have.get(key(entry)) || 0) + 1);
  const fresh = [];
  let alreadyHere = 0;
  for (const item of items) {
    const k = key(item);
    if ((have.get(k) || 0) > 0) {
      have.set(k, have.get(k) - 1);
      alreadyHere += 1;
    } else fresh.push(item);
  }
  return { fresh, alreadyHere };
}

// How many of the "new" lines look like an entry you typed yourself: same type,
// day and amount, but another note ("coffee" by hand, "TIM HORTONS #123" from the bank).
// Trick: count the matches once more with every note emptied. The matches that
// only show up without the notes are the look-alikes.
function lookAlikeCount(existingEntries, items) {
  const withoutNote = (e) => ({ ...e, note: '' });
  const loose = onlyNewItems(existingEntries.map(withoutNote), items.map(withoutNote));
  return loose.alreadyHere - onlyNewItems(existingEntries, items).alreadyHere;
}

// Cuts text to at most `limit` characters without breaking an emoji in two.
// JavaScript counts most emoji as 2 characters (a "surrogate pair": two halves
// that only mean something together). A plain slice() that lands between them
// keeps a lone first half, which shows as a broken box. So if the last kept
// character is a first half (code D800 to DBFF), drop it too.
function cutText(text, limit) {
  const cut = text.slice(0, limit);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

// ---------- Quick add from recent ----------
// Your last few DIFFERENT expenses (same category, note and amount count as
// one), newest first. Tapping one logs it again today: a coffee in one tap.
const RECENT_COUNT = 4;

function recentExpenses(entries, count = RECENT_COUNT) {
  const newestFirst = sortNewestFirst(entries.filter((e) => e.type === 'expense'));
  const seen = new Set();
  const result = [];
  for (const entry of newestFirst) {
    // Gluing the three parts into one text ("Food|coffee|325") lets a Set spot
    // repeats; "|" can't be confused with the parts themselves.
    const key = [entry.category, entry.note.trim().toLowerCase(), entry.amountCents].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ category: entry.category, note: entry.note.trim(), amountCents: entry.amountCents });
    if (result.length === count) break;
  }
  return result;
}

// "Coffee $3.25" (or the category when there's no note).
function recentLabel(recent) {
  return (recent.note || recent.category) + ' ' + formatCentsShort(recent.amountCents);
}

// ---------- Hours of work ----------

// The biggest hourly wage we accept: $1,000 an hour (in cents per hour).
// More is almost surely a typo, like an extra zero.
const MAX_HOURLY_WAGE_CENTS = 100000;

// True if this is a wage we can use: whole cents per hour, above zero.
function isValidHourlyWage(wageCents) {
  return Number.isInteger(wageCents) && wageCents > 0 && wageCents <= MAX_HOURLY_WAGE_CENTS;
}

// How long you'd work to earn this amount, as short text:
// "under 1 min", "12 min", "1 h", "1.5 h", "1,250 h". Empty text if no wage is set.
// Integer math only: amount * 60 / wage gives minutes, amount * 10 / wage
// gives tenths of an hour, then Math.round makes them whole numbers.
function workTimeText(amountCents, wageCents) {
  if (!isValidHourlyWage(wageCents)) return '';
  const minutes = Math.round((amountCents * 60) / wageCents);
  if (minutes < 1) return 'under 1 min';
  if (minutes < 60) return minutes + ' min';

  const tenths = Math.round((amountCents * 10) / wageCents); // 15 means 1.5 h
  const wholeHours = Math.floor(tenths / 10);
  const tenth = tenths % 10;
  return wholeHours.toLocaleString('en-US') + (tenth === 0 ? '' : '.' + tenth) + ' h';
}

// ---------- Export and import ----------
// A backup file is JSON text shaped like:
// { "app": "pocket-budget", "version": 2, "exportedAt": "2026-11-05T14:03:00.000Z",
//   "hourlyWageCents": 1575, "entries": [ ...entries... ], "goals": [ ...goals... ] }
// "app" and "version" let us recognise our own files and refuse anything else.
// Version 1 files (older backups) had no goals. We still read them: a missing
// part is simply treated as empty. That's called "backward compatible".

const BACKUP_APP = 'pocket-budget';
const BACKUP_VERSION = 2; // the version we WRITE
const READABLE_BACKUP_VERSIONS = [1, 2]; // the versions we can READ
const MAX_NOTE_LENGTH = 80; // same as maxlength on the note box
const MAX_ID_LENGTH = 64; // our ids are about 13 characters; this is plenty
const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB: tens of thousands of entries

// The object we turn into the backup file. exportedAt is passed in (instead of
// calling new Date() here) so the function stays pure and easy to test.
// "extras" holds the rest: { goals, budgets, settings, bills }. Leaving it out gives empty parts.
function buildBackup(entries, hourlyWageCents, exportedAt, extras = {}) {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt,
    hourlyWageCents: isValidHourlyWage(hourlyWageCents) ? hourlyWageCents : null,
    entries,
    goals: extras.goals || [],
    budgets: extras.budgets || {},
    settings: cleanSettings(extras.settings),
    bills: extras.bills || [],
  };
}

// "pocket-budget-backup-2026-11-05.json": the date helps find the newest one.
function backupFileName(todayIsoDate) {
  return 'pocket-budget-backup-' + todayIsoDate + '.json';
}

// True for a date that exists on the calendar. "2026-02-30" has the right
// shape but isn't a real day: new Date would quietly turn it into March 2,
// so we check that going through a Date gives back the same text.
function isRealDate(isoDate) {
  if (typeof isoDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  return addDays(isoDate, 0) === isoDate;
}

// For a date typed in a form: a real day, in a sensible year. Typing "27" for
// the year gives the year 0027, and "20277" five digits: both used to be saved
// in a month you could hardly get back to.
function isSensibleDate(isoDate) {
  return isRealDate(isoDate) && isoDate >= '1970-01-01' && isoDate <= '2100-12-31';
}

// Checks one entry from a backup file and returns a CLEAN copy, or null if it
// doesn't look right. A file can come from anywhere, so we're stricter than
// isValidEntry: real date, known category, amount in range, short note.
// We copy only the fields we know, so anything extra in the file is dropped.
function cleanImportedEntry(raw) {
  if (!isValidEntry(raw)) return null; // shape, whole positive cents, type...
  if (raw.amountCents > MAX_AMOUNT_CENTS) return null;
  if (!isRealDate(raw.date)) return null;
  if (!categoriesFor(raw.type).includes(raw.category)) return null;
  if (!Number.isFinite(raw.createdAt)) return null;
  if (raw.id.length > MAX_ID_LENGTH) return null;
  return {
    id: raw.id,
    type: raw.type,
    amountCents: raw.amountCents,
    category: raw.category,
    note: cutText(raw.note.trim(), MAX_NOTE_LENGTH).trim(),
    date: raw.date,
    createdAt: raw.createdAt,
  };
}

// Reads the text of a backup file. Never throws.
// Returns { ok: false, message } when the file can't be used (nothing changes),
// or { ok: true, entries, skippedCount, hourlyWageCents, goals, skippedGoalCount,
// budgets, settings, bills, skippedBillCount } when it can.
// skippedCount = entries in the file that didn't look right (or were repeated).
function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { ok: false, message: 'This file couldn\'t be read as a backup. Pick a .json file made with "Export backup". Nothing was changed.' };
  }

  // typeof [] is also 'object', so arrays need their own check.
  const isObject = typeof data === 'object' && data !== null && !Array.isArray(data);
  if (!isObject || data.app !== BACKUP_APP) {
    return { ok: false, message: 'This file isn\'t a Pocket Budget backup. Nothing was changed.' };
  }
  if (!READABLE_BACKUP_VERSIONS.includes(data.version)) {
    const isNewer = Number.isInteger(data.version) && data.version > BACKUP_VERSION;
    return {
      ok: false,
      message: isNewer
        ? 'This backup was made by a newer version of Pocket Budget. Nothing was changed.'
        : 'This backup\'s version isn\'t one this app knows. Nothing was changed.',
    };
  }
  if (!Array.isArray(data.entries)) {
    return { ok: false, message: 'This backup has no list of entries. Nothing was changed.' };
  }

  const entries = [];
  const seenIds = new Set();
  let skippedCount = 0;
  for (const raw of data.entries) {
    const entry = cleanImportedEntry(raw);
    // Two entries with the same id would confuse edit and delete: keep the first.
    if (entry === null || seenIds.has(entry.id)) {
      skippedCount += 1;
      continue;
    }
    seenIds.add(entry.id);
    entries.push(entry);
  }

  // Goals. A version 1 file has none, so "missing" means "empty list".
  const goals = [];
  const seenGoalIds = new Set();
  let skippedGoalCount = 0;
  const rawGoals = Array.isArray(data.goals) ? data.goals : [];
  for (const raw of rawGoals) {
    const goal = cleanGoal(raw);
    if (goal === null || seenGoalIds.has(goal.id)) {
      skippedGoalCount += 1;
      continue;
    }
    seenGoalIds.add(goal.id);
    goals.push(goal);
  }

  return {
    ok: true,
    entries,
    skippedCount,
    hourlyWageCents: isValidHourlyWage(data.hourlyWageCents) ? data.hourlyWageCents : null,
    goals,
    skippedGoalCount,
    budgets: cleanBudgets(data.budgets), // missing or broken gives {}
    // null means "this file has no settings" (so nothing is restored).
    settings: data.settings === undefined ? null : cleanSettings(data.settings),
    // An older backup has no bills, so missing means none.
    bills: cleanBills(data.bills).bills,
    skippedBillCount: cleanBills(data.bills).skipped,
  };
}

// Adds the backup's entries to the ones already here. Never deletes anything:
// if an entry with the same id is already here, the one here is kept.
// Loading the same backup twice therefore changes nothing the second time.
function mergeEntries(currentEntries, importedEntries) {
  const result = mergeById(currentEntries, importedEntries);
  return { entries: result.items, addedCount: result.addedCount, alreadyHereCount: result.alreadyHereCount };
}

// The same "add, never delete, what's here wins" rule for any list of things
// that have an id (entries, goals, bills).
function mergeById(currentItems, importedItems) {
  const idsHere = new Set(currentItems.map((item) => item.id));
  const newOnes = importedItems.filter((item) => !idsHere.has(item.id));
  return {
    items: [...currentItems, ...newOnes],
    addedCount: newOnes.length,
    alreadyHereCount: importedItems.length - newOnes.length,
  };
}

// "1 entry", "3 entries"
function countEntries(count) {
  return count + (count === 1 ? ' entry' : ' entries');
}

// "1 goal", "3 goals"
function countGoals(count) {
  return count + (count === 1 ? ' goal' : ' goals');
}

// The calm message shown after loading a backup.
// "extras" tells what else came back:
// { goalsAdded, goalsSkipped, budgetsRestored, settingsRestored, billsAdded, billsSkipped }.
function importSummary(addedCount, alreadyHereCount, skippedCount, wageRestored, extras = {}) {
  const parts = [];
  if (addedCount > 0) parts.push('Added ' + countEntries(addedCount) + ' from the backup.');
  else parts.push('No new entries to add.');
  if (alreadyHereCount > 0) {
    parts.push(alreadyHereCount === 1 ? '1 was already here.' : alreadyHereCount + ' were already here.');
  }
  if (skippedCount > 0) {
    parts.push(countEntries(skippedCount) + ' didn\'t look right and ' + (skippedCount === 1 ? 'was' : 'were') + ' left out.');
  }
  if (wageRestored) parts.push('Your hourly wage was restored too.');
  if (extras.goalsAdded > 0) parts.push('Added ' + countGoals(extras.goalsAdded) + '.');
  if (extras.goalsSkipped > 0) {
    parts.push(countGoals(extras.goalsSkipped) + ' didn\'t look right and ' + (extras.goalsSkipped === 1 ? 'was' : 'were') + ' left out.');
  }
  if (extras.budgetsRestored > 0) {
    parts.push('Restored ' + extras.budgetsRestored + (extras.budgetsRestored === 1 ? ' budget.' : ' budgets.'));
  }
  if (extras.settingsRestored) parts.push('Your budget settings were restored too.');
  if (extras.billsAdded > 0) parts.push('Added ' + extras.billsAdded + (extras.billsAdded === 1 ? ' bill.' : ' bills.'));
  if (extras.billsSkipped > 0) {
    parts.push(extras.billsSkipped + (extras.billsSkipped === 1 ? ' bill didn\'t look right and was' : ' bills didn\'t look right and were') + ' left out.');
  }
  return parts.join(' ');
}

// ---------- Savings goals ----------
// A goal looks like:
// { id: 'g1', name: 'New bike', targetCents: 30000, targetDate: '2027-03-31' (or null),
//   deposits: [{ amountCents: 2500, date: '2026-11-05' }], createdAt: 1793900000000 }
// We keep every deposit (not just a running total) so we can tell how much was
// added in a given month. "Safe to spend" and 50/30/20 need that.

const MAX_GOAL_NAME_LENGTH = 40; // same as maxlength on the goal name box

// "2027-03-31" -> "Mar 31, 2027". Goals can be far away, so the year matters here.
function formatLongDate(isoDate) {
  const year = isoDate.slice(0, 4);
  const monthIndex = Number(isoDate.slice(5, 7)) - 1;
  const day = Number(isoDate.slice(8, 10));
  return MONTH_NAMES[monthIndex].slice(0, 3) + ' ' + day + ', ' + year;
}

// Everything put into the goal so far, in cents.
function goalSavedCents(goal) {
  let total = 0;
  for (const deposit of goal.deposits) total += deposit.amountCents;
  return total;
}

// How full the progress bar is, from 0 to 100. Rounded DOWN, so the bar only
// says 100% when the goal is really reached ($299.99 of $300 shows 99%).
function goalPercent(savedCents, targetCents) {
  if (savedCents >= targetCents) return 100;
  return Math.floor((savedCents * 100) / targetCents);
}

// Checks what was typed in the "New goal" form.
// Returns { ok: true, fields: { name, targetCents, targetDate } }
// or { ok: false, field, message } with a calm hint about what to fix
// (field = 'name', 'amount' or 'date': the box app.js marks and focuses).
// todayIsoDate is passed in so the function stays pure (and testable).
function validateGoalInput(nameText, amountText, dateText, todayIsoDate) {
  const name = String(nameText || '').trim().slice(0, MAX_GOAL_NAME_LENGTH);
  if (name === '') return { ok: false, field: 'name', message: 'Give your goal a name, like "New bike".' };

  const targetCents = parseAmountToCents(String(amountText || ''));
  if (targetCents === null) return { ok: false, field: 'amount', message: 'Type the amount you want to save, like 300 or 299,99.' };

  // The date is optional: an empty box means "no date, whenever I get there".
  let targetDate = null;
  if (dateText) {
    if (!isSensibleDate(dateText)) return { ok: false, field: 'date', message: 'That date doesn\'t look right. Pick one, or leave it empty.' };
    // "2026-11-04" < "2026-11-05" works as text because of the YYYY-MM-DD format.
    if (dateText < todayIsoDate) return { ok: false, field: 'date', message: 'Pick today or a later date, or leave it empty.' };
    targetDate = dateText;
  }
  return { ok: true, fields: { name, targetCents, targetDate } };
}

// Returns a NEW list where the goal with this id has one more deposit.
function addDeposit(goals, goalId, amountCents, isoDate) {
  return goals.map((goal) =>
    goal.id === goalId
      ? { ...goal, deposits: [...goal.deposits, { amountCents, date: isoDate }] }
      : goal);
}

// Takes back a deposit added by mistake. Returns a NEW list where the goal has
// one less deposit with this amount and date. We look from the END, so if you
// added $20 twice today, only the newest one goes.
function undoDeposit(goals, goalId, amountCents, isoDate) {
  return goals.map((goal) => {
    if (goal.id !== goalId) return goal;
    // findLastIndex gives -1 when nothing matches (already undone in another tab).
    const index = goal.deposits.findLastIndex((d) => d.amountCents === amountCents && d.date === isoDate);
    return index === -1 ? goal : { ...goal, deposits: goal.deposits.filter((d, i) => i !== index) };
  });
}

// Returns a NEW list without the goal that has this id.
function deleteGoal(goals, goalId) {
  return goals.filter((goal) => goal.id !== goalId);
}

// Checks one goal (from localStorage or from a backup file) and returns a
// CLEAN copy, or null if it doesn't look right. Same idea as cleanImportedEntry:
// copy only the fields we know, so anything extra is dropped.
function cleanGoal(raw) {
  if (typeof raw !== 'object' || raw === null) return null;
  if (typeof raw.id !== 'string' || raw.id === '' || raw.id.length > MAX_ID_LENGTH) return null;
  if (typeof raw.name !== 'string' || raw.name.trim() === '') return null;
  if (!Number.isInteger(raw.targetCents) || raw.targetCents <= 0 || raw.targetCents > MAX_AMOUNT_CENTS) return null;
  if (raw.targetDate !== null && !isRealDate(raw.targetDate)) return null;
  if (!Array.isArray(raw.deposits) || !Number.isFinite(raw.createdAt)) return null;

  const deposits = [];
  for (const deposit of raw.deposits) {
    const isGood = typeof deposit === 'object' && deposit !== null &&
      Number.isInteger(deposit.amountCents) && deposit.amountCents > 0 &&
      deposit.amountCents <= MAX_AMOUNT_CENTS && isRealDate(deposit.date);
    if (!isGood) return null; // a broken deposit would make the total wrong: refuse the goal
    deposits.push({ amountCents: deposit.amountCents, date: deposit.date });
  }

  return {
    id: raw.id,
    // Same as bills: cut without half an emoji, then trim the space a cut can leave.
    name: cutText(raw.name.trim(), MAX_GOAL_NAME_LENGTH).trim(),
    targetCents: raw.targetCents,
    targetDate: raw.targetDate,
    deposits,
    createdAt: raw.createdAt,
    // Older goals have no picture: null means "guess from the name".
    picture: isGoalPicture(raw.picture) ? raw.picture : null,
  };
}

// ---------- Goal pictures ----------
// Each goal can show a small drawing (a suitcase, a laptop...) that fills up
// from the bottom as you save. The drawings are SVG paths on a 24 x 24 grid,
// drawn by hand: no image files, no uploads, nothing to load.

const GOAL_PICTURES = {
  jar: { label: 'Savings jar', path: 'M7 3h10v3l2 3v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9l2-3z' },
  trip: { label: 'Trip', path: 'M4 8h16v12H4z M9 8V4h6v4' },
  laptop: { label: 'Laptop', path: 'M5 5h14v10H5z M2 17h20l-2 3H4z' },
  car: { label: 'Car', path: 'M2 17l2-6 3-4h10l3 4 2 6v3H2z' },
  bike: { label: 'Bike', path: 'M2 17a4 4 0 1 0 8 0a4 4 0 1 0-8 0z M14 17a4 4 0 1 0 8 0a4 4 0 1 0-8 0z M6 17l5-8h6l1 8z' },
  phone: { label: 'Phone', path: 'M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z' },
  game: { label: 'Console', path: 'M6 7h12a4 4 0 0 1 4 4v3a4 4 0 0 1-7 3H9a4 4 0 0 1-7-3v-3a4 4 0 0 1 4-4z' },
  home: { label: 'Home', path: 'M2 11l10-8 10 8v10H2z' },
  gift: { label: 'Gift', path: 'M3 8h18v4H3z M4 12h16v9H4z M12 8c-2-5-7-4-5 0 M12 8c2-5 7-4 5 0' },
};

// Words in a goal's name that point to a picture. Checked in this order,
// on the simplified name (lowercase, no accents), whole words only.
const GOAL_PICTURE_WORDS = [
  ['trip', ['trip', 'travel', 'voyage', 'vacation', 'vacances', 'flight', 'vol', 'holiday']],
  ['laptop', ['laptop', 'computer', 'ordi', 'ordinateur', 'pc', 'macbook']],
  ['car', ['car', 'auto', 'voiture', 'truck']],
  ['bike', ['bike', 'velo', 'bicycle']],
  ['phone', ['phone', 'iphone', 'cell', 'cellulaire', 'telephone']],
  ['game', ['console', 'ps5', 'switch', 'xbox', 'game', 'games', 'jeu']],
  ['home', ['apartment', 'appart', 'appartement', 'house', 'rent', 'loyer', 'moving', 'demenagement']],
  ['gift', ['gift', 'cadeau', 'present', 'birthday', 'christmas', 'noel']],
];

// Picks a picture from the goal's name, or the savings jar if nothing fits.
// guessGoalPicture('Trip to Japan') -> 'trip'
function guessGoalPicture(name) {
  // normalize('NFD') splits "é" into "e" + an accent mark; the regex removes the marks.
  const words = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/);
  for (const [picture, keys] of GOAL_PICTURE_WORDS) {
    if (keys.some((key) => words.includes(key))) return picture;
  }
  return 'jar';
}

// True only for our own picture names ('trip', 'car'...).
// Object.hasOwn instead of GOAL_PICTURES[key]: every object secretly has
// 'constructor', 'toString' and '__proto__', so GOAL_PICTURES['constructor']
// is truthy even though it's not a drawing (it has no path to draw).
function isGoalPicture(key) {
  return typeof key === 'string' && Object.hasOwn(GOAL_PICTURES, key);
}

// The picture to draw: the one you picked, or a guess from the name.
function goalPictureFor(goal) {
  return isGoalPicture(goal.picture) ? goal.picture : guessGoalPicture(goal.name);
}

// Which half-typed "Add money" amounts to put back after the goal list is
// redrawn. typed is { goalId: text }. A value is kept only if its goal still
// exists (a goal deleted in another tab takes its box with it) and the text
// isn't empty. Pure, so tests.js can check it without a browser.
function depositsToKeep(typed, goalIds) {
  const kept = {};
  for (const id of goalIds) {
    if (typeof typed[id] === 'string' && typed[id] !== '') kept[id] = typed[id];
  }
  return kept;
}

// How much of the drawing is filled, on the 24-unit grid, from the bottom.
// Never fully empty once you've saved something, so a first $5 shows.
// Never fully full before 100% either (rounding 98% gives 24), same idea as
// goalPercent rounding down: the picture only looks done when the goal is.
function goalFillHeight(percent) {
  if (percent <= 0) return 0;
  if (percent >= 100) return 24;
  return Math.min(23, Math.max(2, Math.round((24 * percent) / 100)));
}

// ---------- Monthly budget per category ----------
// Budgets are one object: category name -> monthly limit in cents.
// { Food: 20000, Fun: 5000 } means "$200 a month for Food, $50 for Fun".
// A category that isn't in the object simply has no budget.
// The same limits apply to every month (we don't keep a history of changes).

// Returns a CLEAN budgets object from anything (storage or a backup file):
// only real expense categories, only whole cents from 1 to $1,000,000.
function cleanBudgets(raw) {
  const budgets = {};
  const isObject = typeof raw === 'object' && raw !== null && !Array.isArray(raw);
  if (!isObject) return budgets;
  for (const category of EXPENSE_CATEGORIES) {
    const cents = raw[category];
    if (Number.isInteger(cents) && cents > 0 && cents <= MAX_AMOUNT_CENTS) budgets[category] = cents;
  }
  return budgets;
}

// Returns a NEW budgets object with one category set (or removed when cents is null).
function setBudget(budgets, category, cents) {
  const copy = { ...budgets };
  if (cents === null) delete copy[category];
  else copy[category] = cents;
  return copy;
}

// One row per category that has a budget, in the same order as the buttons:
// [{ category, limitCents, spentCents, leftCents, percent, isOver, rolledOverCents }]
// rolledOver says how much of each limit came from last month.
// leftCents can go below zero (spent more than planned); the UI words it calmly.
// percent is how full the bar is: 0 to 100, rounded down, never more than 100.
function budgetRows(monthEntries, limits, rolledOver = {}) {
  const spent = {};
  for (const entry of monthEntries) {
    if (entry.type === 'expense') spent[entry.category] = (spent[entry.category] || 0) + entry.amountCents;
  }
  const rows = [];
  for (const category of EXPENSE_CATEGORIES) {
    const limitCents = limits[category];
    if (!limitCents) continue; // no budget for this category
    const spentCents = spent[category] || 0;
    rows.push({
      category,
      limitCents,
      spentCents,
      leftCents: limitCents - spentCents,
      percent: goalPercent(spentCents, limitCents), // same "round down, cap at 100" rule as goals
      isOver: spentCents > limitCents,
      rolledOverCents: rolledOver[category] || 0,
    });
  }
  return rows;
}

// A calm sentence for one budget row. Facts only, no "warning" or "too much".
function budgetStatusText(row) {
  if (row.spentCents === 0) return formatCentsShort(row.limitCents) + ' to use';
  if (row.leftCents > 0) return formatCentsShort(row.leftCents) + ' left'; // the limit is already on the line above ("$75.50 of $200.00")
  if (row.leftCents === 0) return 'All ' + formatCentsShort(row.limitCents) + ' used';
  return formatCentsShort(-row.leftCents) + ' past the plan';
}

// Import rule for budgets: like the wage, what's here wins. A category from the
// file is only used if this browser has no budget for it yet.
function mergeBudgets(currentBudgets, importedBudgets) {
  const budgets = { ...currentBudgets };
  let restoredCount = 0;
  for (const category of Object.keys(importedBudgets)) {
    if (budgets[category] === undefined) {
      budgets[category] = importedBudgets[category];
      restoredCount += 1;
    }
  }
  return { budgets, restoredCount };
}

// ---------- Safe to spend ----------
// safe to spend per day = (left this month - set aside for goals - bills still to pay)
//                         / days left in the month (today included)

// Number of days in a month: daysInMonth("2028-02") -> 29.
// Day 0 of the NEXT month is the last day of this one (the same overflow trick
// as addDays). monthIndex is 0-based, so "month" (1-based) is already "next".
function daysInMonth(key) {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  return new Date(year, month, 0).getDate();
}

// Days left in the month, TODAY INCLUDED: on Nov 5 that's 26, on Nov 30 it's 1.
// Never 0, so we can always divide by it.
function daysLeftInMonth(todayIsoDate) {
  const day = Number(todayIsoDate.slice(8, 10));
  return daysInMonth(monthKey(todayIsoDate)) - day + 1;
}

// How many months from one month key to another: "2026-11" to "2027-03" is 4.
function monthsBetween(fromKey, toKey) {
  const years = Number(toKey.slice(0, 4)) - Number(fromKey.slice(0, 4));
  const months = Number(toKey.slice(5, 7)) - Number(fromKey.slice(5, 7));
  return years * 12 + months;
}

// Money added to a goal during one month ("2026-11").
function goalAddedInMonth(goal, key) {
  let total = 0;
  for (const deposit of goal.deposits) {
    if (monthKey(deposit.date) === key) total += deposit.amountCents;
  }
  return total;
}

// What a goal with a date needs this month to be reached on time: what was
// still missing at the START of the month, shared equally over the months left
// (this month and the target month both count). Rounded UP to the next cent,
// so the shares add up to at least the target. Using the start of the month
// keeps the plan steady while you add money during the month.
// No date, date passed, or already reached: nothing is planned (0).
// todayIsoDate is optional: with it, a date that passed earlier THIS month
// counts as passed too (without it, only whole months are compared).
function goalMonthlyPlanCents(goal, key, todayIsoDate = '') {
  if (goal.targetDate === null || goal.targetDate < todayIsoDate) return 0;
  const targetKey = monthKey(goal.targetDate);
  if (targetKey < key) return 0; // the date has passed: no pressure, the UI says so calmly

  let savedBefore = 0;
  for (const deposit of goal.deposits) {
    if (monthKey(deposit.date) < key) savedBefore += deposit.amountCents;
  }
  const missingCents = goal.targetCents - savedBefore;
  if (missingCents <= 0) return 0;
  return Math.ceil(missingCents / (monthsBetween(key, targetKey) + 1));
}

// Money for goals that can't be spent this month: for each goal, the plan or
// what you already added, whichever is bigger. Added money is gone from your
// pocket; the rest of the plan is still to be added. Example: plan $50, added
// $20 -> $50 set aside ($20 moved + $30 still to move). Added $80 -> $80.
function goalsSetAsideCents(goals, key, todayIsoDate = '') {
  let total = 0;
  for (const goal of goals) {
    total += Math.max(goalMonthlyPlanCents(goal, key, todayIsoDate), goalAddedInMonth(goal, key));
  }
  return total;
}

// "Remaining bills", from the Bills budget: the part of it not spent yet is
// money already promised to bills.
// No Bills budget, or Bills already spent past it: 0.
function billsStillToPayCents(monthEntries, limits) {
  const limitCents = limits.Bills || 0;
  let spentCents = 0;
  for (const entry of monthEntries) {
    if (entry.type === 'expense' && entry.category === 'Bills') spentCents += entry.amountCents;
  }
  return Math.max(0, limitCents - spentCents);
}

// "Remaining bills", from the Bills LIST: what is still to pay on every bill due
// this month. A bill whose date has passed still counts until a payment is
// logged: until then, its money is still inside "left" (see LEARNING.md).
// Each expense pays at most ONE bill:
// - the bill's name is in the note: the bill goes down by what you paid, so half
//   the rent leaves the other half;
// - no bill's name, but category Bills and exactly a bill's amount: that bill is paid.
function billsDueThisMonthCents(bills, monthEntries, todayIsoDate) {
  const key = monthKey(todayIsoDate);
  // All bills, not only this month's: a payment noted "Phone insurance" (due in
  // January) must find its own bill, or it would be taken for "Phone".
  const rows = bills
    .map((bill) => ({
      bill,
      leftCents: bill.amountCents,
      dueThisMonth: monthKey(nextDueDate(bill, key + '-01')) === key,
    }))
    // Longest name first, so "Phone insurance" isn't taken for "Phone". Same
    // length: the bill due this month first (true - false is 1).
    .sort((a, b) => b.bill.name.length - a.bill.name.length || b.dueThisMonth - a.dueThisMonth);
  const withoutName = [];
  for (const entry of monthEntries) {
    if (entry.type !== 'expense') continue;
    const named = rows.find((row) => paymentMatchesBill(entry.note, row.bill.name));
    if (named) named.leftCents -= entry.amountCents;
    else if (entry.category === 'Bills') withoutName.push(entry);
  }
  const unpaid = rows.filter((row) => row.dueThisMonth);
  // Second, so a payment WITH a name always goes to its own bill first.
  for (const entry of withoutName) {
    const same = unpaid.find((row) => row.leftCents > 0 && row.bill.amountCents === entry.amountCents);
    if (same) same.leftCents = 0;
  }
  // Math.max: paying a bit more than planned doesn't make other bills cheaper.
  return unpaid.reduce((sum, row) => sum + Math.max(0, row.leftCents), 0);
}

// All the numbers behind "safe to spend", for TODAY's month.
// perDayCents is rounded DOWN to a whole cent: $100 over 3 days is $33.33 a
// day, never $33.34 (rounding up would promise 1 cent that isn't there).
// When nothing is available, perDayCents is 0, never negative.
// bills = [] means "an empty list if you don't pass one".
function safeToSpend(monthEntries, goals, limits, todayIsoDate, bills = []) {
  const key = monthKey(todayIsoDate);
  const totals = monthTotals(monthEntries);
  const goalsCents = goalsSetAsideCents(goals, key, todayIsoDate);
  // The Bills budget and the Bills list are two ways to plan the SAME bills, so
  // we keep the bigger one. Adding them would set the rent aside twice.
  const billsCents = Math.max(
    billsStillToPayCents(monthEntries, limits),
    billsDueThisMonthCents(bills, monthEntries, todayIsoDate),
  );
  const availableCents = totals.leftCents - goalsCents - billsCents;
  const daysLeft = daysLeftInMonth(todayIsoDate);
  return {
    inCents: totals.inCents,
    leftCents: totals.leftCents,
    goalsCents,
    billsCents,
    availableCents,
    daysLeft,
    perDayCents: availableCents > 0 ? Math.floor(availableCents / daysLeft) : 0,
  };
}

// The calm sentence under the big number.
function safeToSpendDetail(safe) {
  // Shorter lines. People glance at this, they don't read it.
  if (safe.inCents === 0) return 'Add money in to see this.';
  if (safe.availableCents <= 0) {
    if (safe.goalsCents + safe.billsCents > 0 && safe.leftCents > 0) {
      return 'What\'s left is set aside for goals and bills.';
    }
    return 'Nothing extra for now.';
  }

  const when = safe.daysLeft === 1 ? 'for today' : 'for ' + safe.daysLeft + ' days';
  const minus = [];
  if (safe.goalsCents > 0) minus.push(formatCentsShort(safe.goalsCents) + ' goals');
  if (safe.billsCents > 0) minus.push(formatCentsShort(safe.billsCents) + ' bills');
  const breakdown = minus.length === 0 ? '' : ' · after ' + minus.join(', ');
  return formatCents(safe.availableCents) + ' ' + when + breakdown;
}

// The short line under a goal about this month: "This month's plan: $50.00 ($20.00 added)".
// Empty text when the goal has no date or is reached.
function goalPlanText(goal, key, todayIsoDate = '') {
  if (goal.targetDate === null || goalSavedCents(goal) >= goal.targetCents) return '';
  if (monthKey(goal.targetDate) < key || goal.targetDate < todayIsoDate) return 'Date passed. No rush.';
  const planCents = goalMonthlyPlanCents(goal, key);
  const addedCents = goalAddedInMonth(goal, key);
  return formatCents(planCents) + ' this month' + (addedCents > 0 ? ' (' + formatCents(addedCents) + ' added)' : '');
}

// Which of four states a goal is in, for the small stamp beside it (UI pass,
// Dec 2026). It only READS the existing goal maths above; it changes none of it.
//   'reached'  saved the whole target
//   'empty'    nothing saved yet (not started)
//   'behind'   the date passed, or LAST month's plan wasn't met
//   'on-track' everything else (also every goal without a date: no plan, no pressure)
// Why last month and not this month? On the 1st of every month nobody has
// added money yet, so judging "this month" would call every goal behind.
// A finished month is a fair thing to look at.
// key: this month ("2026-12"). createdKey: the month the goal was made, so a
// goal made last month (only part of a month to save) is never called behind.
function goalStatus(goal, key, createdKey, todayIsoDate = '') {
  const savedCents = goalSavedCents(goal);
  if (savedCents >= goal.targetCents) return 'reached';
  if (savedCents === 0) return 'empty';
  if (goal.targetDate === null) return 'on-track';
  if (monthKey(goal.targetDate) < key || goal.targetDate < todayIsoDate) return 'behind';

  // Already added this month's share: on track whatever happened before.
  const planNow = goalMonthlyPlanCents(goal, key);
  if (goalAddedInMonth(goal, key) >= planNow) return 'on-track';

  // Ahead of the pace set when the goal was made: what's left per month is no
  // bigger than the first monthly share. A month off is fine when you're ahead.
  if (planNow <= goalMonthlyPlanCents(goal, createdKey)) return 'on-track';

  const lastKey = shiftMonth(key, -1);
  if (createdKey >= lastKey) return 'on-track'; // too new to judge a full month
  const lastPlan = goalMonthlyPlanCents(goal, lastKey);
  return goalAddedInMonth(goal, lastKey) >= lastPlan ? 'on-track' : 'behind';
}

// The word printed on each state's stamp. Calm words: "Catching up", not
// "Late" or "Failed" (the app's rule: no guilt language).
const GOAL_STATUS_WORDS = {
  'on-track': 'On track',
  behind: 'Catching up',
  reached: 'Reached',
  empty: 'Not started',
};

// ---------- Budget styles ----------
// Settings are one small object: the budget style and rollover on/off.

const BUDGET_STYLES = ['simple', '503020'];
const DEFAULT_SETTINGS = { budgetStyle: 'simple', rollover: false };

// Returns CLEAN settings from anything: a missing or strange value falls back
// to its default, so the app always has every setting.
function cleanSettings(raw) {
  const isObject = typeof raw === 'object' && raw !== null && !Array.isArray(raw);
  const data = isObject ? raw : {};
  return {
    budgetStyle: BUDGET_STYLES.includes(data.budgetStyle) ? data.budgetStyle : DEFAULT_SETTINGS.budgetStyle,
    rollover: data.rollover === true, // only a real true turns it on
  };
}

// True if two settings objects have the same value for every setting.
function sameSettings(a, b) {
  return Object.keys(DEFAULT_SETTINGS).every((name) => a[name] === b[name]);
}

// Import rule for settings: there's always SOME value here (the defaults), so
// "what's here wins" means: use the file's settings only if the ones here were
// never changed from the defaults. importedSettings is null for files without settings.
function mergeSettings(currentSettings, importedSettings) {
  if (importedSettings === null || !sameSettings(currentSettings, DEFAULT_SETTINGS)) {
    return { settings: currentSettings, restored: false };
  }
  return { settings: importedSettings, restored: !sameSettings(importedSettings, DEFAULT_SETTINGS) };
}

// Which expense categories count as needs and wants. Food is a need: the app
// can't tell groceries from takeout, and eating isn't optional.
// "Savings" isn't a category: it's the money you added to goals that month.
const NEEDS_CATEGORIES = ['Food', 'Transport', 'School', 'Bills'];
const WANTS_CATEGORIES = ['Fun', 'Other'];

// 50% / 30% / 20% of money in, in whole cents. Needs and wants are rounded
// down, and savings gets whatever is left, so the three always add up to
// exactly the money in (no cent lost or invented).
function splitTargets(incomeCents) {
  const needsCents = Math.floor((incomeCents * 50) / 100);
  const wantsCents = Math.floor((incomeCents * 30) / 100);
  return { needsCents, wantsCents, savingsCents: incomeCents - needsCents - wantsCents };
}

// The 50/30/20 picture for one month: for each group, the guide amount
// (from money in) and what really happened.
// Returns { inCents, rows: [{ group, guidePercent, targetCents, actualCents, percent }] }
// percent = how full the bar is (actual vs guide, 0 to 100).
function fiftyThirtyTwenty(monthEntries, goals, key) {
  const totals = monthTotals(monthEntries);
  const targets = splitTargets(totals.inCents);
  let needsCents = 0;
  let wantsCents = 0;
  for (const entry of monthEntries) {
    if (entry.type !== 'expense') continue;
    if (NEEDS_CATEGORIES.includes(entry.category)) needsCents += entry.amountCents;
    else wantsCents += entry.amountCents; // Fun, Other (and anything unknown)
  }
  let savingsCents = 0;
  for (const goal of goals) savingsCents += goalAddedInMonth(goal, key);

  const row = (group, guidePercent, targetCents, actualCents) => ({
    group,
    guidePercent,
    targetCents,
    actualCents,
    percent: targetCents > 0 ? goalPercent(actualCents, targetCents) : 0,
  });
  return {
    inCents: totals.inCents,
    rows: [
      row('Needs', 50, targets.needsCents, needsCents),
      row('Wants', 30, targets.wantsCents, wantsCents),
      row('Savings', 20, targets.savingsCents, savingsCents),
    ],
  };
}

// A calm sentence for one 50/30/20 row. Above the guide is said plainly for
// needs and wants, and cheered for savings (saving more is good news).
function splitRowText(row) {
  const actual = formatCentsShort(row.actualCents);
  const target = formatCentsShort(row.targetCents);
  if (row.actualCents <= row.targetCents) return actual + ' of ' + target;
  if (row.group === 'Savings') return actual + ' of ' + target + ', nice!';
  return actual + ' of ' + target;
}

// ---------- Rollover ----------
// With rollover on, what you didn't spend of a budget last month is added to
// the same budget this month. Example: Fun is $50 a month, you spent $30 in
// October, so November's Fun budget is $50 + $20 = $70.
// Rules (the simplest ones, see LEARNING.md "Decisions"):
// - Only LAST month counts (it doesn't pile up over many months).
// - Spending more than planned never makes next month smaller (no negative rollover).
// - If last month has no entries at all, nothing rolls over: you probably
//   weren't using the app yet, and a whole "free" budget would be misleading.

// Returns { limits, rolledOver }: the limits to use for a month, and how much
// of each came from last month (only categories where something rolled over).
function effectiveLimits(budgets, previousMonthEntries, rolloverOn) {
  const limits = { ...budgets };
  const rolledOver = {};
  if (!rolloverOn || previousMonthEntries.length === 0) return { limits, rolledOver };

  const spentBefore = {};
  for (const entry of previousMonthEntries) {
    // "|| 0" starts a category at 0 the first time we see it (it is undefined before).
    if (entry.type === 'expense') spentBefore[entry.category] = (spentBefore[entry.category] || 0) + entry.amountCents;
  }
  for (const category of Object.keys(budgets)) {
    const unspentCents = Math.max(0, budgets[category] - (spentBefore[category] || 0));
    if (unspentCents > 0) {
      limits[category] = budgets[category] + unspentCents;
      rolledOver[category] = unspentCents;
    }
  }
  return { limits, rolledOver };
}

// "Includes $20 not spent in October", or '' when nothing rolled over.
function rolloverText(rolledOverCents, previousKey) {
  if (!rolledOverCents) return '';
  const monthName = MONTH_NAMES[Number(previousKey.slice(5, 7)) - 1];
  return 'Includes ' + formatCentsShort(rolledOverCents) + ' not spent in ' + monthName;
}

// ---------- Practice investing ----------
// Fake money only. These functions never fetch anything: prices.js gets the
// price, and these do the math, so every rule here is tested in tests.js.

const PRACTICE_START_CENTS = 100000; // $1,000 of pretend money
const QUOTE_MAX_AGE_MS = 5 * 60 * 1000; // reuse a price for 5 minutes (gentle on the free limit)
const MAX_SHARES_PER_TRADE = 100000;

// Prices to practice with when there's no Finnhub key. Round, made-up
// numbers: the app always labels them "sample", never as real prices.
const SAMPLE_PRICES_CENTS = {
  SPY: 50000,
  VTI: 25000,
  QQQ: 45000,
  AAPL: 20000,
  MSFT: 40000,
};

// "spy " -> "SPY". Tickers are 1 to 10 letters, digits, dots or dashes
// (BRK.B, BF-B) and start with a letter. Anything else -> null.
function cleanTicker(text) {
  const ticker = String(text || '').trim().toUpperCase();
  return /^[A-Z][A-Z0-9.-]{0,9}$/.test(ticker) ? ticker : null;
}

// Finnhub keys are a few dozen letters and digits. Checking the shape stops
// a pasted sentence or a space from being saved as a key.
function cleanApiKey(text) {
  const key = String(text || '').trim();
  return /^[A-Za-z0-9_-]{10,80}$/.test(key) ? key : null;
}

// Finnhub's /quote answer looks like { c: 512.34, d: 2.1, dp: 0.41, pc: 510.24, t: 1733300000 }.
// c = current price, dp = change today in %, pc = yesterday's close.
// An unknown ticker comes back as all zeros, so c must be above 0.
function quoteFromFinnhub(data, symbol, nowMs) {
  if (!data || typeof data.c !== 'number' || !(data.c > 0)) return null;
  return {
    symbol,
    priceCents: Math.round(data.c * 100),
    changePercent: typeof data.dp === 'number' ? Math.round(data.dp * 100) / 100 : null,
    at: nowMs,
    sample: false,
  };
}

function sampleQuote(symbol, nowMs) {
  if (!SAMPLE_PRICES_CENTS[symbol]) return null;
  return { symbol, priceCents: SAMPLE_PRICES_CENTS[symbol], changePercent: null, at: nowMs, sample: true };
}

function isFreshQuote(quote, nowMs) {
  return Boolean(quote) && nowMs - quote.at >= 0 && nowMs - quote.at < QUOTE_MAX_AGE_MS;
}

function isValidQuote(quote) {
  return Boolean(
    quote && cleanTicker(quote.symbol) === quote.symbol &&
    Number.isInteger(quote.priceCents) && quote.priceCents > 0 &&
    Number.isFinite(quote.at) && typeof quote.sample === 'boolean'
  );
}

// "+0.41% today", "-1.2% today", or '' when we don't know.
function changeText(changePercent) {
  if (typeof changePercent !== 'number') return '';
  return (changePercent > 0 ? '+' : '') + changePercent + '% today';
}

// deposits: pretend money added from a savings goal. The
// starting amount is always $1,000 plus those deposits, never a saved number.
function newPortfolio() {
  return { cashCents: PRACTICE_START_CENTS, startCents: PRACTICE_START_CENTS, trades: [], deposits: [] };
}

function isValidPracticeDeposit(deposit) {
  return Boolean(
    deposit && typeof deposit.id === 'string' &&
    Number.isInteger(deposit.cents) && deposit.cents > 0 && deposit.cents <= MAX_AMOUNT_CENTS &&
    typeof deposit.label === 'string' && typeof deposit.at === 'string'
  );
}

// Adds pretend money (from a savings goal) to the wallet.
// Returns a NEW portfolio; the "since you started" number counts it as money
// you put in, not as a gain.
function addPracticeMoney(portfolio, deposit) {
  return {
    cashCents: portfolio.cashCents + deposit.cents,
    startCents: portfolio.startCents + deposit.cents,
    trades: portfolio.trades,
    deposits: (portfolio.deposits || []).concat([deposit]),
  };
}

function isValidTrade(trade) {
  return Boolean(
    trade && typeof trade.id === 'string' &&
    (trade.side === 'buy' || trade.side === 'sell') &&
    cleanTicker(trade.symbol) === trade.symbol &&
    Number.isInteger(trade.shares) && trade.shares > 0 && trade.shares <= MAX_SHARES_PER_TRADE &&
    Number.isInteger(trade.priceCents) && trade.priceCents > 0 &&
    typeof trade.at === 'string'
  );
}

// Loading saved data: anything broken gives a fresh $1,000 wallet instead of
// a broken page. Cash is recomputed from the trades, so editing the saved
// number by hand can't create money.
function cleanPortfolio(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.trades)) return newPortfolio();
  let portfolio = newPortfolio();
  // Deposits first (the money had to be there before buying with it).
  const deposits = Array.isArray(raw.deposits) ? raw.deposits.filter(isValidPracticeDeposit) : [];
  deposits.forEach((deposit) => { portfolio = addPracticeMoney(portfolio, deposit); });
  for (const trade of raw.trades) {
    if (!isValidTrade(trade)) continue;
    if (tradeProblem(portfolio, trade.side, trade.symbol, trade.shares, trade.priceCents) !== '') continue;
    portfolio = applyTrade(portfolio, trade);
  }
  return portfolio;
}

// "3" -> 3. Whole shares only, from 1 to 100,000. Anything else -> null.
function parseShares(text) {
  const clean = String(text || '').trim();
  if (!/^\d{1,6}$/.test(clean)) return null;
  const shares = Number(clean);
  return shares >= 1 && shares <= MAX_SHARES_PER_TRADE ? shares : null;
}

// How many shares of each ticker you own, and what you paid for them in
// total. "Average cost": selling some shares removes the same fraction of
// what you paid, so the average price per share stays the same.
function holdingsFrom(trades) {
  const bySymbol = {};
  trades.forEach((trade) => {
    const holding = bySymbol[trade.symbol] || { symbol: trade.symbol, shares: 0, costCents: 0 };
    if (trade.side === 'buy') {
      holding.shares += trade.shares;
      holding.costCents += trade.shares * trade.priceCents;
    } else {
      // Example: 4 shares cost $100. Selling 1 removes 1/4 of the cost ($25), so
      // the 3 left still average $25 each.
      const removed = Math.round(holding.costCents * trade.shares / holding.shares);
      holding.costCents -= removed;
      holding.shares -= trade.shares;
    }
    bySymbol[trade.symbol] = holding;
  });
  return Object.values(bySymbol)
    .filter((holding) => holding.shares > 0)
    .sort((a, b) => (a.symbol < b.symbol ? -1 : 1));
}

function sharesOwned(portfolio, symbol) {
  const holding = holdingsFrom(portfolio.trades).find((h) => h.symbol === symbol);
  return holding ? holding.shares : 0;
}

// '' if the trade is OK, or a short friendly reason.
function tradeProblem(portfolio, side, symbol, shares, priceCents) {
  if (!cleanTicker(symbol)) return 'Look up a ticker first.';
  if (!Number.isInteger(priceCents) || priceCents <= 0) return 'Look up a price first.';
  if (!Number.isInteger(shares) || shares < 1 || shares > MAX_SHARES_PER_TRADE) return 'Type a whole number of shares, like 2.';
  if (side === 'buy') {
    const cost = shares * priceCents;
    if (cost > portfolio.cashCents) {
      const canAfford = Math.floor(portfolio.cashCents / priceCents);
      return 'That costs ' + formatCents(cost) + ' and the wallet has ' + formatCents(portfolio.cashCents) +
        '. You can buy up to ' + canAfford + ' share' + (canAfford === 1 ? '' : 's') + '.';
    }
    return '';
  }
  if (side === 'sell') {
    const owned = sharesOwned(portfolio, symbol);
    if (owned === 0) return 'You don\'t own any ' + symbol + ' yet.';
    if (shares > owned) return 'You only own ' + owned + ' share' + (owned === 1 ? '' : 's') + ' of ' + symbol + '.';
    return '';
  }
  return 'Pick Buy or Sell.';
}

// Returns a NEW portfolio with the trade added and the cash moved.
// Call tradeProblem first: this function trusts the trade.
function applyTrade(portfolio, trade) {
  const amount = trade.shares * trade.priceCents;
  return {
    cashCents: portfolio.cashCents + (trade.side === 'buy' ? -amount : amount),
    startCents: portfolio.startCents,
    trades: portfolio.trades.concat([trade]),
    deposits: portfolio.deposits || [],
  };
}

// One line of the holdings list. Without a price we still know the cost,
// but not the value or the gain, so those are null.
function holdingRow(holding, quote) {
  const priceCents = quote ? quote.priceCents : null;
  const valueCents = priceCents === null ? null : holding.shares * priceCents;
  const gainCents = valueCents === null ? null : valueCents - holding.costCents;
  return {
    symbol: holding.symbol,
    shares: holding.shares,
    avgCostCents: Math.round(holding.costCents / holding.shares),
    costCents: holding.costCents,
    priceCents,
    valueCents,
    gainCents,
    gainPercent: gainCents === null || holding.costCents === 0 ? null : Math.round(gainCents / holding.costCents * 1000) / 10,
    sample: Boolean(quote && quote.sample),
  };
}

// The wallet's big numbers. quotes = { SPY: quote, ... }. A holding with no
// price yet counts at what you paid (so the total doesn't jump to $0), and
// missingPrices says so.
function portfolioTotals(portfolio, quotes) {
  const rows = holdingsFrom(portfolio.trades).map((h) => holdingRow(h, quotes[h.symbol]));
  const investedCents = rows.reduce((sum, row) => sum + (row.valueCents === null ? row.costCents : row.valueCents), 0);
  const totalCents = portfolio.cashCents + investedCents;
  return {
    rows,
    cashCents: portfolio.cashCents,
    investedCents,
    totalCents,
    sinceStartCents: totalCents - portfolio.startCents,
    missingPrices: rows.some((row) => row.priceCents === null),
  };
}

// ---------- What could it become? ----------
// Two example yearly growth rates, NOT predictions: 3% is roughly a
// high-interest savings account, 6% a cautious long-run guess for a broad
// stock fund after inflation.
// Real years jump around (some lose 30% or more), and past results don't
// predict the future. The page says all of that next to the numbers.
const PROJECTION_RATES = [3, 6];
const PROJECTION_YEARS = [1, 5, 10, 20];

// Compound growth: each year grows by the rate, ON TOP of last year's
// growth. $100 at 6%: $106 after 1 year, $134 after 5, $321 after 20.
function projectGrowth(amountCents, ratePercent, years) {
  return Math.round(amountCents * Math.pow(1 + ratePercent / 100, years));
}

// [{ years: 1, values: [cents at 3%, cents at 6%] }, ...]
function projectionRows(amountCents) {
  return PROJECTION_YEARS.map((years) => ({
    years,
    values: PROJECTION_RATES.map((rate) => projectGrowth(amountCents, rate, years)),
  }));
}

// "+$12.50 (+2.5%)" / "-$3.00 (-1%)" / "$0.00".
function gainText(gainCents, gainPercent) {
  if (gainCents === null) return 'no price yet';
  const sign = gainCents > 0 ? '+' : '';
  const percent = gainPercent === null ? '' : ' (' + sign + gainPercent + '%)';
  return (gainCents > 0 ? '+' : '') + formatCents(gainCents) + percent;
}

// ---------- What if you set this month's leftover aside? ----------
// Same idea as "What could it become?", but the money goes in EVERY month instead of once.
// Same two example rates and the same years (PROJECTION_RATES and
// PROJECTION_YEARS above): examples, not predictions.

// What putting the same amount aside at the end of every month adds up to.
// The yearly rate is turned into a monthly one with (1 + r)^(1/12) - 1, not
// r / 12: twelve months at this rate grow exactly as much as one year at r,
// so 6% a year really means 6% a year. A month-by-month loop, so you can
// follow the money: grow what's there, then add this month's amount.
// Bad input (negative, NaN, not a number) gives 0.
function monthlyGrowth(monthlyCents, ratePercent, years) {
  const ok = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  if (!ok(monthlyCents) || !ok(ratePercent) || !ok(years)) return 0;
  const monthlyRate = Math.pow(1 + ratePercent / 100, 1 / 12) - 1;
  let balance = 0; // not rounded yet: rounding every month would add tiny errors
  for (let month = 1; month <= years * 12; month += 1) {
    balance = balance * (1 + monthlyRate) + monthlyCents;
  }
  return Math.round(balance); // round to cents only once, at the end
}

// [{ years: 1, putInCents: plain total with no growth, values: [cents at 3%, cents at 6%] }, ...]
// putInCents is shown next to the values so the growth part is visible.
// Nothing to show (0, negative, NaN) gives an empty list.
function leftoverRows(monthlyCents) {
  if (!(Number.isFinite(monthlyCents) && monthlyCents > 0)) return [];
  return PROJECTION_YEARS.map((years) => ({
    years,
    putInCents: Math.round(monthlyCents * 12 * years),
    values: PROJECTION_RATES.map((rate) => monthlyGrowth(monthlyCents, rate, years)),
  }));
}


// ---------- A page left open ----------
// A phone can keep this tab open for days. The page remembers the day it last
// drew. When the date has changed since, and you were looking at "this month"
// then, follow today into its month (Nov 30 -> Dec 1 shows December). If you
// were looking back at an older month on purpose, stay there.
function followToday(viewedKey, lastDrawnDay, todayIsoDate) {
  return viewedKey === monthKey(lastDrawnDay) ? monthKey(todayIsoDate) : viewedKey;
}

// ---------- Punch card ----------
// Eight small habits, punched like a loyalty card at a café. Nothing is
// saved: each punch is worked out again from your data every time.
// Budgets have no history, so "under budget" uses today's limits.

const STREAK_DAYS = 7;

// Most days in a row with at least one entry. Dates are "YYYY-MM-DD".
function longestEntryStreak(entries) {
  // new Set keeps each date once (three entries on one day count as one day).
  // "YYYY-MM-DD" text sorts in date order, so plain sort() works.
  const days = Array.from(new Set(entries.map((e) => e.date))).sort();
  let best = 0;
  let run = 0;
  let previous = null;
  for (const day of days) {
    // The day right after the previous one: the streak grows. Any gap: start at 1.
    run = previous !== null && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

// The finished months (before this one) that have at least one expense, oldest first.
function finishedMonthsWithSpending(entries, todayIsoDate) {
  const todayKey = monthKey(todayIsoDate);
  const keys = new Set();
  for (const entry of entries) {
    const key = monthKey(entry.date);
    if (entry.type === 'expense' && key < todayKey) keys.add(key);
  }
  return Array.from(keys).sort();
}

function punchCard(data) {
  const { entries, goals, budgets, todayIsoDate } = data;
  const months = finishedMonthsWithSpending(entries, todayIsoDate);
  const spentIn = (key) => monthTotals(entriesInMonth(entries, key).filter((e) => e.type === 'expense')).outCents;

  const hasBudgets = Object.keys(budgets).length > 0;
  const underBudget = hasBudgets && months.some((key) =>
    budgetRows(entriesInMonth(entries, key), budgets).every((row) => !row.isOver));
  const spentLess = months.some((key) => {
    const before = shiftMonth(key, -1);
    // Only compare with a month that has spending too: a month before you used
    // the app would count as $0 and could never be "beaten".
    return months.includes(before) && spentIn(key) < spentIn(before);
  });
  const depositMonths = new Set();
  for (const goal of goals) for (const deposit of goal.deposits) depositMonths.add(monthKey(deposit.date));

  return [
    { id: 'first-entry', label: 'First entry', how: 'Add anything you spent or earned.', done: entries.length >= 1 },
    { id: 'week', label: 'A week in a row', how: 'Add something on ' + STREAK_DAYS + ' days in a row.', done: longestEntryStreak(entries) >= STREAK_DAYS },
    { id: 'goal', label: 'A goal', how: 'Start a savings goal.', done: goals.length >= 1 },
    { id: 'goal-reached', label: 'Goal reached', how: 'Fill a goal all the way.', done: goals.some((g) => goalSavedCents(g) >= g.targetCents) },
    { id: 'under-budget', label: 'Under budget', how: 'Finish a month with every category under its limit.', done: underBudget },
    { id: 'less', label: 'Spent less', how: 'Spend less in a month than the month before.', done: spentLess },
    { id: 'saver', label: 'Three months saving', how: 'Put money in a goal in 3 different months.', done: depositMonths.size >= 3 },
    { id: 'hundred', label: '100 entries', how: 'Keep going: 100 entries in all.', done: entries.length >= 100 },
  ];
}

// The punches earned since you last looked: their ids, in card order.
// seenIds = what was earned last time (saved in the browser).
function newPunches(punches, seenIds) {
  return punches.filter((p) => p.done && !seenIds.includes(p.id)).map((p) => p.id);
}

// ---------- First steps ----------
// "Three things to start" for new people, under the hero card. Each step
// ticks itself from what's saved; the card goes away once all three are done
// (or on Hide).
function firstSteps(counts) {
  return [
    { id: 'entry', label: 'Add your first entry', hint: 'Press + at the bottom. Money in counts too.', done: counts.entryCount >= 1 },
    { id: 'budget', label: 'Set a limit for one category', hint: 'In Plan. Food is a good first one.', done: counts.budgetCount >= 1 },
    { id: 'goal', label: 'Start a savings goal', hint: 'Something you want. It fills up as you put money aside.', done: counts.goalCount >= 1 },
  ];
}

// Show the card while a step is left, unless the person hid it.
function showFirstSteps(steps, hidden) {
  return !hidden && steps.some((step) => !step.done);
}

// ---------- Keyboard and focus (accessibility pass 2) ----------

// After an item leaves a list, which one should the keyboard focus land on?
// The one that slid into its place (the next one), or the one before it if it
// was last, or null if the list is now empty (then the caller focuses the
// list's heading). Without this, focus falls back to the top of the page and a
// keyboard or screen-reader user has to find their place again.
function neighbourAfterRemoval(ids, removedId) {
  const index = ids.indexOf(removedId);
  if (index === -1) return null;
  if (index + 1 < ids.length) return ids[index + 1];
  if (index > 0) return ids[index - 1];
  return null;
}

// A screen reader only speaks a live region (role="status") when its text
// CHANGES. Saving $5 twice in a row would set the same sentence twice and the
// second one would be silent. So when the text is the same, add an invisible
// no-break space at the end: different for the browser, identical to the ear.
function freshMessage(previous, next) {
  if (next === '') return '';
  return previous === next ? next + '\u00a0' : next;
}

// Tabs promise arrow keys: Right/Left move to the next/previous tab (wrapping
// around), Home/End jump to the first/last. Returns the new index, or null for
// any other key so the browser keeps doing its normal thing.
function tabIndexForKey(index, count, key) {
  if (count <= 0) return null;
  if (key === 'ArrowRight') return (index + 1) % count;
  if (key === 'ArrowLeft') return (index - 1 + count) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return null;
}

// ---------- Sharing with Node ----------
// In the browser, the functions above are simply global: app.js can call them
// because logic.js is loaded first. In Node (tests.js), each file is a "module"
// and only shares what it puts on module.exports. The browser has no "module"
// variable, so this check makes the same file work in both places.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    neighbourAfterRemoval,
    freshMessage,
    tabIndexForKey,
    cutText,
    followToday,
    goalStatus,
    GOAL_STATUS_WORDS,
    GOAL_PICTURES,
    guessGoalPicture,
    goalPictureFor,
    goalFillHeight,
    depositsToKeep,
    wordsOf,
    paymentMatchesBill,
    priceIncreases,
    dismissKey,
    billWithAmount,
    firstSteps,
    showFirstSteps,
    longestEntryStreak,
    punchCard,
    newPunches,
    isValidPracticeDeposit,
    addPracticeMoney,
    PROJECTION_RATES,
    PROJECTION_YEARS,
    projectGrowth,
    projectionRows,
    monthlyGrowth,
    leftoverRows,
    PRACTICE_START_CENTS,
    QUOTE_MAX_AGE_MS,
    SAMPLE_PRICES_CENTS,
    cleanTicker,
    cleanApiKey,
    quoteFromFinnhub,
    sampleQuote,
    isFreshQuote,
    isValidQuote,
    changeText,
    newPortfolio,
    isValidTrade,
    cleanPortfolio,
    parseShares,
    holdingsFrom,
    sharesOwned,
    tradeProblem,
    applyTrade,
    holdingRow,
    portfolioTotals,
    gainText,
    EXPENSE_CATEGORIES,
    INCOME_CATEGORIES,
    CATEGORY_ICONS,
    MAX_AMOUNT_CENTS,
    categoriesFor,
    parseAmountToCents,
    formatCents,
    centsToInputValue,
    todayISO,
    monthKey,
    monthLabel,
    addDays,
    friendlyDate,
    isValidEntry,
    entriesInMonth,
    sortNewestFirst,
    updateEntry,
    deleteEntry,
    monthTotals,
    totalsByCategory,
    CATEGORY_COLORS,
    chartSlices,
    chartDescription,
    shiftMonth,
    monthRange,
    clampMonth,
    previousMonthName,
    recentExpenses,
    recentLabel,
    MAX_BANK_FILE_BYTES,
    parseCsv,
    parseBankAmount,
    parseBankDate,
    guessDateOrder,
    decodeBankText,
    guessBankColumns,
    skipBankIntro,
    bankRowsToItems,
    onlyNewItems,
    lookAlikeCount,
    RECAP_DAYS,
    showRecap,
    monthRecap,
    BILL_PERIODS,
    addMonths,
    nextDueDate,
    billYearlyCents,
    upcomingBills,
    dueText,
    billsTotalText,
    validateBillInput,
    cleanBill,
    cleanBills,
    entriesUpToDay,
    fairCompareTitle,
    formatCentsShort,
    compareCategories,
    comparisonText,
    MAX_HOURLY_WAGE_CENTS,
    isValidHourlyWage,
    workTimeText,
    BACKUP_APP,
    BACKUP_VERSION,
    MAX_BACKUP_BYTES,
    buildBackup,
    backupFileName,
    isRealDate,
    isSensibleDate,
    cleanImportedEntry,
    parseBackup,
    mergeEntries,
    mergeById,
    importSummary,
    MAX_GOAL_NAME_LENGTH,
    formatLongDate,
    goalSavedCents,
    goalPercent,
    validateGoalInput,
    addDeposit,
    undoDeposit,
    deleteGoal,
    cleanGoal,
    cleanBudgets,
    setBudget,
    budgetRows,
    budgetStatusText,
    mergeBudgets,
    daysInMonth,
    daysLeftInMonth,
    monthsBetween,
    goalAddedInMonth,
    goalMonthlyPlanCents,
    goalsSetAsideCents,
    billsStillToPayCents,
    billsDueThisMonthCents,
    safeToSpend,
    safeToSpendDetail,
    goalPlanText,
    BUDGET_STYLES,
    DEFAULT_SETTINGS,
    cleanSettings,
    sameSettings,
    mergeSettings,
    NEEDS_CATEGORIES,
    WANTS_CATEGORIES,
    splitTargets,
    fiftyThirtyTwenty,
    splitRowText,
    effectiveLimits,
    rolloverText,
    donutArcs,
    monthlyTrend,
    categoryTrend,
    dailySpending,
    runningTotal,
    heatLevel,
  };
}
