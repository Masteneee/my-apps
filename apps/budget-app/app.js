// app.js: everything the person sees and clicks.
// It reads the form, asks logic.js to do the math, asks storage.js to save,
// and redraws the page. Functions like parseAmountToCents come from logic.js,
// and loadEntries/saveEntries from storage.js (both loaded before this file).

// ---------- Finding the page elements once ----------
// document.getElementById looks up an element by its id="..." in index.html.
const form = document.getElementById('entry-form');
const formTitle = document.getElementById('form-title');
// [data-type] = only Out and In. The Simple / 50/30/20 buttons share the same
// look (class), and without this opening the + sheet switched them both off.
const typeButtons = document.querySelectorAll('.type-button[data-type]');
const amountInput = document.getElementById('amount');
const categoryButtonsBox = document.getElementById('category-buttons');
const noteInput = document.getElementById('note');
const dateInput = document.getElementById('date');
const formMessage = document.getElementById('form-message');
const dateMessage = document.getElementById('date-message');
const saveButton = document.getElementById('save-button');
const cancelEditButton = document.getElementById('cancel-edit');
const deleteArea = document.getElementById('delete-area');
const deleteButton = document.getElementById('delete-button');
const deleteConfirm = document.getElementById('delete-confirm');
const confirmDeleteButton = document.getElementById('confirm-delete');
const keepEntryButton = document.getElementById('keep-entry');
const listTitle = document.getElementById('list-title');

const monthHeading = document.getElementById('month-heading');
const monthLabelText = document.getElementById('month-label');
const prevMonthButton = document.getElementById('prev-month');
const nextMonthButton = document.getElementById('next-month');
const backToTodayButton = document.getElementById('back-to-today');
const leftLabel = document.getElementById('left-label');
const compareTitle = document.getElementById('compare-title');
const compareList = document.getElementById('compare-list');
const compareEmpty = document.getElementById('compare-empty');
const totalInText = document.getElementById('total-in');
const totalOutText = document.getElementById('total-out');
const totalLeftText = document.getElementById('total-left');
const leftNote = document.getElementById('left-note');
const safeBox = document.getElementById('safe-box');
const safeLine = document.getElementById('safe-line');
const safePerDay = document.getElementById('safe-per-day');
const safeUnit = document.getElementById('safe-unit');
const safeDetail = document.getElementById('safe-detail');
const categoryTotalsList = document.getElementById('category-totals');
const categoriesEmpty = document.getElementById('categories-empty');
const donutBox = document.getElementById('donut-box');
const paceCard = document.getElementById('pace-card');
const paceBox = document.getElementById('pace-box');
const paceLastLabel = document.getElementById('pace-last-label');
const heatBox = document.getElementById('heat-box');
const trendBox = document.getElementById('trend-box');
const categoryTrendBox = document.getElementById('category-trend');
const entrySheet = document.getElementById('entry-sheet');
const addButton = document.getElementById('add-button');
const entryList = document.getElementById('entry-list');
const listEmpty = document.getElementById('list-empty');
const wageForm = document.getElementById('wage-form');
const wageInput = document.getElementById('wage');
const wageMessage = document.getElementById('wage-message');
const clearWageButton = document.getElementById('clear-wage');
const exportButton = document.getElementById('export-button');
const importButton = document.getElementById('import-button');
const importFile = document.getElementById('import-file');
const backupMessage = document.getElementById('backup-message');
const goalList = document.getElementById('goal-list');
const goalsEmpty = document.getElementById('goals-empty');
const goalForm = document.getElementById('goal-form');
const goalNameInput = document.getElementById('goal-name');
const goalTargetInput = document.getElementById('goal-target');
const goalDateInput = document.getElementById('goal-date');
const goalPictureInput = document.getElementById('goal-picture');
const goalMessage = document.getElementById('goal-message');
const planMonth = document.getElementById('plan-month');
const budgetList = document.getElementById('budget-list');
const budgetsEmpty = document.getElementById('budgets-empty');
const budgetForm = document.getElementById('budget-form');
const budgetCategorySelect = document.getElementById('budget-category');
const budgetAmountInput = document.getElementById('budget-amount');
const budgetMessage = document.getElementById('budget-message');
const styleButtons = document.querySelectorAll('.style-button');
const styleSimpleText = document.getElementById('style-simple-text');
const splitBox = document.getElementById('split-box');
const splitList = document.getElementById('split-list');
const splitEmpty = document.getElementById('split-empty');
const rolloverToggle = document.getElementById('rollover-toggle');
const rolloverMessage = document.getElementById('rollover-message');

// ---------- State: what the app remembers while the page is open ----------
let entries = loadEntries(); // every entry ever saved (all months)
let currentType = 'expense'; // which toggle is on: 'expense' or 'income'
let selectedCategory = null; // the category button that's pressed, or null
let editingId = null; // id of the entry being edited, or null when adding
let messageTimer = null; // used to clear the "Saved" message after a moment
let viewedMonth = monthKey(todayISO()); // the month on screen, like "2026-11"
let drawnDay = todayISO(); // the day the page last drew (see followToday in logic.js)
let hourlyWageCents = loadHourlyWageCents(); // cents per hour, or null if not set
let goals = loadGoals(); // savings goals
let bills = loadBills(); // bills and subscriptions
let goalNotice = null; // { id, text, added }: a short message under one goal. added = the deposit Undo takes back
let confirmingGoalId = null; // the goal showing "Delete this goal?", or null
let budgets = loadBudgets(); // { Food: 20000, ... } monthly limits in cents
let settings = loadSettings(); // { budgetStyle: 'simple' or '503020', rollover: true/false }

// Smooth scrolling is motion too: people who ask their device for less motion
// get an instant jump instead. Called each time, so a setting changed while the
// page is open still counts.
function scrollMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

// A unique-enough id for a new entry: the time in base 36 plus random letters.
function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---------- Small helpers ----------

// Success messages show in a small "toast" at the bottom of the screen
// (the form is in the sheet, which is closed by then).
const toast = document.getElementById('toast');
function showMessage(text) {
  // freshMessage (logic.js): two identical messages in a row are both announced.
  toast.textContent = freshMessage(toast.textContent, text);
  toast.classList.add('is-shown');
  clearTimeout(messageTimer);
  // It fades away by itself after 3 seconds.
  messageTimer = setTimeout(() => toast.classList.remove('is-shown'), 3000);
}

// ---------- Focus and error helpers (accessibility pass 2) ----------

// Marks a box as wrong in a way screen readers hear: aria-invalid says "invalid",
// aria-describedby reads the message out when the box gets focus. Then the
// cursor goes into the box, so the person lands right where the fix is.
function showFieldError(input, messageElement, text) {
  messageElement.textContent = text;
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', messageElement.id);
  input.focus();
}
// Takes the "wrong" mark off every box in a form (called before each check and
// on every keystroke in a marked box, so the mark disappears once it's fixed).
function clearFieldErrors(container) {
  for (const input of container.querySelectorAll('[aria-invalid="true"]')) {
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }
}
// One listener for the whole page (event delegation), so boxes drawn later,
// like each goal's "Add money" box, are covered too.
document.addEventListener('input', (event) => {
  if (event.target.getAttribute && event.target.getAttribute('aria-invalid') === 'true') {
    event.target.removeAttribute('aria-invalid');
    event.target.removeAttribute('aria-describedby');
  }
});

// A hidden line only screen readers hear, for news whose visible text is
// redrawn (a rebuilt element isn't reliably read out). freshMessage: logic.js.
function announce(text) {
  const box = document.getElementById('announcer');
  box.textContent = freshMessage(box.textContent, text);
}

// Headings aren't focusable, but after a card closes or a list empties the
// keyboard needs somewhere to land that isn't the top of the page.
// tabindex="-1" lets JavaScript focus it without adding a Tab stop.
function focusHeading(heading) {
  if (!heading) return;
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  heading.focus();
}

// After removing one item from a redrawn list: focus the same button on the
// item that took its place (neighbourAfterRemoval in logic.js), or the list's
// heading when the list is now empty.
function focusAfterRemoval(ids, removedId, list, selectorFor, heading) {
  const nextId = neighbourAfterRemoval(ids, removedId);
  const next = nextId === null ? null : list.querySelector(selectorFor(nextId));
  if (next) next.focus();
  else focusHeading(heading);
}

// Draws the category buttons for the current type (expense or income).
function renderCategoryButtons() {
  categoryButtonsBox.innerHTML = '';
  for (const category of categoriesFor(currentType)) {
    const button = document.createElement('button');
    button.type = 'button'; // without this, a button inside a form submits it
    button.className = 'category-button';
    button.dataset.category = category; // becomes data-category="Food"
    button.setAttribute('aria-pressed', String(category === selectedCategory));
    button.textContent = CATEGORY_ICONS[category] + ' ' + category;
    categoryButtonsBox.appendChild(button);
  }
}

function setType(type) {
  currentType = type;
  for (const button of typeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.type === type));
  }
  // "Food" makes no sense for income, so forget a category that doesn't fit.
  if (!categoriesFor(type).includes(selectedCategory)) selectedCategory = null;
  renderCategoryButtons();
  renderRecentRow();
}

// Puts the form back to "Add an entry" with empty fields and today's date.
function resetForm() {
  dateMessage.textContent = '';
  editingId = null;
  formTitle.textContent = 'New entry';
  saveButton.textContent = 'Save';
  deleteArea.hidden = true;
  deleteConfirm.hidden = true;
  deleteButton.hidden = false;
  amountInput.value = '';
  noteInput.value = '';
  dateInput.value = todayISO();
  selectedCategory = null;
  setType(currentType); // keep the toggle where it was: handy for several expenses in a row
}

// The add/edit form lives in a bottom sheet (a <dialog>).
// sheetOpener remembers what opened the sheet (the + button, an entry, a
// "first step"...), so the keyboard goes back there when the sheet closes.
let sheetOpener = null;
function openSheet() {
  if (!entrySheet.open) {
    sheetOpener = document.activeElement;
    entrySheet.showModal();
  }
  amountInput.focus();
}
function closeSheet() {
  if (entrySheet.open) entrySheet.close();
}

// ---------- Drawing the page from the data ----------
// We never patch the page bit by bit. After every change we redraw it all
// from the "entries" list. Simpler, and the screen can't get out of sync.

function render() {
  const today = todayISO();
  // Left open past midnight? Before, "This month" stayed on the old month (and
  // safe to spend kept yesterday's days left) until you reloaded.
  viewedMonth = followToday(viewedMonth, drawnDay, today);
  drawnDay = today;
  const todayKey = monthKey(today);
  const range = monthRange(entries, todayKey);
  viewedMonth = clampMonth(viewedMonth, range);
  const isThisMonth = viewedMonth === todayKey;

  const monthEntries = entriesInMonth(entries, viewedMonth);
  const previousEntries = entriesInMonth(entries, shiftMonth(viewedMonth, -1));

  renderMonthSwitcher(range, isThisMonth);
  renderSafeToSpend(monthEntries, today, isThisMonth);
  renderRecap(today, isThisMonth);
  renderFirstSteps();
  renderSummary(monthEntries, isThisMonth);
  renderBudgetStyle(monthEntries);
  renderBudgets(monthEntries, previousEntries);
  renderCategoryTotals(monthEntries, isThisMonth);
  renderCharts(monthEntries, previousEntries, today, isThisMonth);
  // today.slice(8, 10) is the day of the month ("2026-12-19" -> "19"). It lets the
  // comparison use "the same days last month"; looking back, the whole month counts.
  renderComparison(monthEntries, previousEntries, todayKey, isThisMonth ? Number(today.slice(8, 10)) : null);
  renderEntryList(monthEntries, today, isThisMonth);
  renderGoals();
  renderPunchCard(today);
  renderBills(today);
  renderPriceAlerts(today);
}

// ---------- Punch card ----------
// Eight holes; a punched one shows a real hole in the card (CSS), the others
// say how to earn them. A punch earned since last time is announced once.
function renderPunchCard(today) {
  const punches = punchCard({ entries, goals, budgets, todayIsoDate: today });
  const earned = punches.filter((p) => p.done).map((p) => p.id);
  const seen = loadPunchesSeen();
  // seen === null means this browser has never saved a list: the first visit
  // quietly saves what's already earned, so old punches aren't announced as new.
  const fresh = seen === null ? [] : newPunches(punches, seen);
  if (seen === null || fresh.length > 0) savePunchesSeen(earned);

  document.getElementById('punch-count').textContent = earned.length + ' of ' + punches.length + ' punched';
  const news = document.getElementById('punch-news');
  if (fresh.length > 0) {
    const names = punches.filter((p) => fresh.includes(p.id)).map((p) => p.label);
    news.textContent = 'New punch: ' + names.join(', ') + '.';
  }
  const grid = document.getElementById('punch-grid');
  grid.innerHTML = '';
  punches.forEach((punch) => {
    const item = document.createElement('li');
    item.className = 'punch' + (punch.done ? ' is-punched' : '') + (fresh.includes(punch.id) ? ' just-punched' : '');
    const hole = document.createElement('span');
    hole.className = 'punch-hole';
    hole.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'punch-label';
    label.textContent = punch.label;
    const how = document.createElement('span');
    how.className = 'punch-how';
    // A screen reader hears "First entry, punched" or "A goal, not yet: Start a savings goal."
    how.textContent = punch.done ? 'Punched' : punch.how;
    item.append(hole, label, how);
    grid.appendChild(item);
  });
}

// The month name, and which switcher buttons make sense right now.
function renderMonthSwitcher(range, isThisMonth) {
  monthHeading.textContent = isThisMonth ? 'This month' : viewedMonth > monthKey(todayISO()) ? 'Looking ahead' : 'Looking back';
  monthLabelText.textContent = monthLabel(viewedMonth);
  // "disabled" greys out a button and makes it ignore clicks.
  // Months are "YYYY-MM" text, which sorts like dates, so <= and >= work on them.
  prevMonthButton.disabled = viewedMonth <= range.first;
  nextMonthButton.disabled = viewedMonth >= range.last;
  backToTodayButton.hidden = isThisMonth;
}

// "Safe to spend: $12.34 a day". All the math is in logic.js.
// When nothing extra is available we never show $0.00 or a minus sign:
// the big number is hidden and only the calm sentence stays.
function renderSafeToSpend(monthEntries, today, isThisMonth) {
  safeBox.hidden = !isThisMonth; // looking back at October: "days left" makes no sense
  if (!isThisMonth) return;
  const safe = safeToSpend(monthEntries, goals, budgets, today, bills);
  const hasSome = safe.perDayCents > 0;
  safeLine.hidden = !hasSome;
  safePerDay.textContent = formatCents(safe.perDayCents);
  safeUnit.textContent = safe.daysLeft === 1 ? 'today' : 'a day';
  safeDetail.textContent = safeToSpendDetail(safe);
  safeDetail.classList.toggle('is-note', !hasSome); // the note alone reads a bit bigger
}

function renderSummary(monthEntries, isThisMonth) {
  const totals = monthTotals(monthEntries);
  totalInText.textContent = formatCents(totals.inCents);
  totalOutText.textContent = formatCents(totals.outCents);
  totalLeftText.textContent = formatCents(totals.leftCents);
  leftLabel.textContent = 'Left';

  // Below zero is shown calmly, in the same colour, with a kind note.
  // If no income is logged yet, "left" is negative only because it's missing,
  // so we invite adding it instead.
  if (totals.inCents === 0 && totals.outCents > 0) {
    leftNote.textContent = 'Add money in to see what\'s left.';
    leftNote.hidden = false;
  } else if (totals.leftCents < 0) {
    leftNote.textContent = 'A bit more out than in. It happens.';
    leftNote.hidden = false;
  } else {
    leftNote.hidden = true;
  }
  renderLeftoverCard(totals.leftCents);
}

// What this month's leftover could add up to if you put it
// aside every month. Zero or below: the card just stays hidden, no message.
function renderLeftoverCard(leftCents) {
  const rows = leftoverRows(leftCents); // empty list when leftCents <= 0
  const card = document.getElementById('leftover-card');
  card.hidden = rows.length === 0;
  if (card.hidden) return;
  document.getElementById('leftover-amount').textContent = formatCents(leftCents);
  const body = document.getElementById('leftover-rows');
  body.textContent = '';
  for (const row of rows) {
    const tr = document.createElement('tr');
    const when = document.createElement('th');
    when.scope = 'row';
    when.textContent = row.years + (row.years === 1 ? ' year' : ' years');
    tr.append(when);
    for (const cents of [row.putInCents, ...row.values]) {
      const cell = document.createElement('td');
      // Whole dollars: cents on "$194,511.57" are noise in a rough example,
      // and four columns with cents did not fit on a phone.
      cell.textContent = formatCentsShort(Math.round(cents / 100) * 100);
      tr.append(cell);
    }
    body.append(tr);
  }
}

function renderCategoryTotals(monthEntries, isThisMonth) {
  const rows = totalsByCategory(monthEntries);
  categoryTotalsList.innerHTML = '';
  categoriesEmpty.hidden = rows.length > 0;
  categoriesEmpty.textContent = isThisMonth ? 'Nothing spent yet.' : 'Nothing spent.';
  donutBox.hidden = rows.length === 0;

  // The legend: a coloured dot, the name, the amount and the share.
  for (const row of rows) {
    const item = document.createElement('li');
    item.className = 'legend-row';
    const dot = document.createElement('span');
    dot.className = 'legend-dot';
    dot.style.background = CATEGORY_COLORS[row.category] || FALLBACK_COLOR;
    dot.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'legend-name';
    name.textContent = row.category;
    const amount = document.createElement('span');
    amount.className = 'legend-amount';
    amount.textContent = formatCents(row.cents);
    const percent = document.createElement('span');
    percent.className = 'legend-percent';
    percent.textContent = row.percent + '%';
    item.append(dot, name, amount, percent);
    categoryTotalsList.appendChild(item);
  }

  if (rows.length > 0) {
    const total = rows.reduce((sum, row) => sum + row.cents, 0);
    drawDonut(donutBox, donutArcs(rows), formatCentsShort(total), 'spent', chartDescription(rows));
  }
}

// The pace line, the spending calendar and the six-month bars.
function renderCharts(monthEntries, previousEntries, today, isThisMonth) {
  const previousKey = shiftMonth(viewedMonth, -1);
  const thisDays = dailySpending(monthEntries, viewedMonth);
  // For a past month the whole month is "so far"; for this month, up to today.
  const daysSoFar = isThisMonth ? Number(today.slice(8, 10)) : thisDays.length;

  const lastRunning = runningTotal(dailySpending(previousEntries, previousKey));
  const hasPace = thisDays.some((c) => c > 0) || lastRunning.some((c) => c > 0);
  paceCard.hidden = !hasPace;
  document.getElementById('pace-this-label').textContent = isThisMonth ? 'This month' : monthLabel(viewedMonth).split(' ')[0];
  paceLastLabel.textContent = monthLabel(previousKey).split(' ')[0];
  if (hasPace) {
    drawPace(paceBox, runningTotal(thisDays), lastRunning, daysSoFar,
      'Spending so far this month compared with ' + monthLabel(previousKey));
  }

  // Brand new, with no entry at all: an empty calendar and an empty bar chart
  // say nothing, so both cards stay hidden until there is something to draw.
  const hasEntries = entries.length > 0;
  document.getElementById('heat-card').hidden = !hasEntries;
  document.getElementById('trend-card').hidden = !hasEntries;
  drawHeat(heatBox, thisDays, viewedMonth, isThisMonth ? daysSoFar : 0);
  drawTrend(trendBox, monthlyTrend(entries, viewedMonth, 6), 'Money in and out over the last six months');
  renderCategoryTrend(monthKey(today));
}

// One line per category: its name, six tiny bars, and what a usual month costs.
function renderCategoryTrend(todayKey) {
  const rows = categoryTrend(entries, viewedMonth, todayKey);
  document.getElementById('category-trend-more').hidden = rows.length === 0;
  categoryTrendBox.innerHTML = '';
  for (const row of rows) {
    const item = document.createElement('li');
    item.className = 'mini-row';
    const name = document.createElement('span');
    name.className = 'legend-name';
    name.textContent = CATEGORY_ICONS[row.category] + ' ' + row.category;
    const label = row.category + ': ' + row.months.map((m) => m.label + ' ' + formatCentsShort(m.cents)).join(', ');
    const average = document.createElement('span');
    average.className = 'mini-average';
    // Whole dollars: cents on an average are noise. Nothing to average yet (or
    // under 50 cents): no text, because "~$0" beside a bar looks like a mistake.
    const dollars = Math.round((row.averageCents || 0) / 100);
    average.textContent = dollars === 0 ? '' : '~' + formatCentsShort(dollars * 100) + ' / mo';
    item.append(name, drawMiniBars(row.months, CATEGORY_COLORS[row.category], label), average);
    categoryTrendBox.appendChild(item);
  }
}

// "Food: $40 less than last month", one line per category.
// This month is compared with the SAME days of last month
// (dayNumber = today's day), a past month with the whole month before.
function renderComparison(allMonthEntries, allPreviousEntries, todayKey, dayNumber) {
  const otherMonthName = previousMonthName(viewedMonth, todayKey);
  // Both sides stop at today: rent already entered for the 28th isn't "more than last month" on the 2nd.
  const monthEntries = dayNumber === null ? allMonthEntries : entriesUpToDay(allMonthEntries, dayNumber);
  const previousEntries = dayNumber === null ? allPreviousEntries : entriesUpToDay(allPreviousEntries, dayNumber);
  const rows = compareCategories(monthEntries, previousEntries);
  const previousOut = monthTotals(previousEntries).outCents;

  // This month: "vs last month" becomes "vs November 1–4".
  const previousName = MONTH_NAMES[Number(shiftMonth(viewedMonth, -1).slice(5, 7)) - 1];
  const previousDays = daysInMonth(shiftMonth(viewedMonth, -1));
  compareTitle.textContent = fairCompareTitle(dayNumber === null ? otherMonthName : previousName, dayNumber, previousDays);
  compareList.innerHTML = '';

  // Nothing spent the month before: there's nothing fair to compare with.
  if (previousOut === 0) {
    compareEmpty.textContent = 'Nothing to compare yet.';
    compareEmpty.hidden = false;
    return;
  }
  compareEmpty.hidden = true;

  // First line: all spending together.
  const totalDiff = monthTotals(monthEntries).outCents - previousOut;
  compareList.appendChild(makeCompareRow('All spending', totalDiff, true, otherMonthName));

  for (const row of rows) {
    const name = (CATEGORY_ICONS[row.category] || '') + ' ' + row.category;
    compareList.appendChild(makeCompareRow(name, row.diffCents, false, otherMonthName));
  }
}

// "▲ $12" or "▼ $8" instead of a full sentence. Same colour
// either way: spending more isn't an emergency.
function makeCompareRow(name, diffCents, isTotal, otherMonthName) {
  const item = document.createElement('li');
  item.className = 'compare-row' + (isTotal ? ' compare-total' : '');
  const nameSpan = document.createElement('span');
  nameSpan.className = 'compare-name';
  nameSpan.textContent = name;
  const diffSpan = document.createElement('span');
  diffSpan.className = 'compare-diff';
  diffSpan.textContent = diffCents === 0 ? 'same'
    : (diffCents > 0 ? '▲ ' : '▼ ') + formatCentsShort(Math.abs(diffCents));
  // Screen readers get the full sentence.
  diffSpan.setAttribute('aria-label', comparisonText(diffCents, otherMonthName));
  item.append(nameSpan, diffSpan);
  return item;
}

function renderEntryList(monthEntries, today, isThisMonth) {
  const sorted = sortNewestFirst(monthEntries);
  entryList.innerHTML = '';
  listEmpty.hidden = sorted.length > 0;
  listEmpty.textContent = isThisMonth
    ? 'Nothing yet. Tap + to add.'
    : 'Nothing logged.';

  for (const entry of sorted) {
    const item = document.createElement('li');

    // The whole row is a button, so it's easy to tap and works with the keyboard.
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'entry';
    button.dataset.id = entry.id;
    if (entry.id === editingId) button.classList.add('is-editing');

    const icon = document.createElement('span');
    icon.className = 'entry-icon';
    icon.textContent = CATEGORY_ICONS[entry.category] || '•';
    icon.setAttribute('aria-hidden', 'true');

    const middle = document.createElement('span');
    middle.className = 'entry-middle';
    const category = document.createElement('span');
    category.className = 'entry-category';
    category.textContent = entry.category;
    middle.appendChild(category);
    if (entry.note) {
      const note = document.createElement('span');
      note.className = 'entry-note';
      // textContent (not innerHTML) so a note like "<b>hi</b>" shows as text
      // instead of being run as HTML.
      note.textContent = entry.note;
      middle.appendChild(note);
    }
    // "1.5 h of work", only for money out and only if a wage is set.
    const workText = entry.type === 'expense' ? workTimeText(entry.amountCents, hourlyWageCents) : '';
    if (workText !== '') {
      const work = document.createElement('span');
      work.className = 'entry-work';
      work.textContent = workText;
      middle.appendChild(work);
    }

    const right = document.createElement('span');
    right.className = 'entry-right';
    const amount = document.createElement('span');
    const isIncome = entry.type === 'income';
    amount.className = 'entry-amount' + (isIncome ? ' money-in' : '');
    amount.textContent = (isIncome ? '+' : '') + formatCents(entry.amountCents);
    const date = document.createElement('span');
    date.className = 'entry-date';
    date.textContent = friendlyDate(entry.date, today);
    right.append(amount, date);

    button.append(icon, middle, right);
    item.appendChild(button);
    entryList.appendChild(item);
  }
}

// ---------- Saving ----------

// Saves to storage and redraws. Returns false if the browser refused to save.
function commit(newEntries) {
  entries = newEntries;
  const ok = saveEntries(entries);
  render();
  return ok;
}

function handleSubmit(event) {
  // Stop the browser from reloading the page, which is what a form does by default.
  event.preventDefault();

  clearFieldErrors(form);
  formMessage.textContent = '';
  dateMessage.textContent = '';
  const amountCents = parseAmountToCents(amountInput.value);
  if (amountCents === null) {
    showFieldError(amountInput, formMessage, 'Type an amount, like 12.50.');
    return;
  }
  if (selectedCategory === null) {
    formMessage.textContent = 'Pick a category.';
    // The category buttons are a group, not one box: focus the first one so
    // the next Tab or tap is a pick.
    const firstCategory = categoryButtonsBox.querySelector('.category-button');
    if (firstCategory) firstCategory.focus();
    formMessage.scrollIntoView({ block: 'nearest' }); // on a short screen, focusing pushed it out of view
    return;
  }

  // badInput: the box holds something that isn't a date (Feb 30, half a date).
  // Its value is then '', the same as an empty box, so we have to ask.
  if (dateInput.validity.badInput || (dateInput.value !== '' && !isSensibleDate(dateInput.value))) {
    showFieldError(dateInput, dateMessage, 'Check the date.');
    return;
  }

  const fields = {
    type: currentType,
    amountCents,
    category: selectedCategory,
    note: noteInput.value.trim(),
    date: dateInput.value || todayISO(), // if the date box was cleared, use today
  };

  let newEntries;
  let message;
  if (editingId === null) {
    // "...fields" copies type, amount, category, note and date into the new object.
    // [...entries, entry] makes a NEW list with the entry at the end; the old list
    // isn't changed, so commit() can swap the whole thing in at once.
    const entry = { id: makeId(), ...fields, createdAt: Date.now() };
    newEntries = [...entries, entry];
    message = 'Saved ' + formatCents(amountCents) + '.';
  } else {
    newEntries = updateEntry(entries, editingId, fields);
    message = 'Saved.';
  }

  // Reset first (this clears editingId), then save and redraw once.
  // Show the month the entry belongs to, so you always see what you just saved
  // (even if you were looking at another month, or changed its date).
  resetForm();
  closeSheet();
  viewedMonth = monthKey(fields.date);
  const ok = commit(newEntries);
  showMessage(ok ? message : 'Added for now, but this browser would not save it. It may be in private mode.');
}

// ---------- Editing and deleting ----------

function startEditing(id) {
  const entry = entries.find((e) => e.id === id);
  if (!entry) return;

  editingId = id;
  selectedCategory = entry.category;
  setType(entry.type);
  amountInput.value = centsToInputValue(entry.amountCents);
  noteInput.value = entry.note;
  dateInput.value = entry.date;

  formTitle.textContent = 'Edit entry';
  saveButton.textContent = 'Save';
  deleteArea.hidden = false;
  deleteButton.hidden = false;
  deleteConfirm.hidden = true;
  formMessage.textContent = '';
  dateMessage.textContent = '';

  render(); // to highlight the entry being edited
  // render() just replaced the button that was clicked with a new one, so the
  // keyboard focus fell off the page. Put it on the new button: openSheet()
  // remembers it, and closing the sheet comes back to this entry.
  entryList.querySelector('.entry[data-id="' + CSS.escape(id) + '"]')?.focus({ preventScroll: true });
  openSheet();
}

function handleDeleteConfirmed() {
  // The entry this one's button was is about to vanish: send focus to the
  // entry that takes its place instead (handled when the sheet closes).
  const shownIds = [...entryList.querySelectorAll('.entry')].map((button) => button.dataset.id);
  const nextId = neighbourAfterRemoval(shownIds, editingId);
  // CSS.escape: an imported id may hold " or \, which would break the selector
  // (querySelector throws, and the delete below would never run).
  sheetOpener = nextId === null ? listTitle : entryList.querySelector('.entry[data-id="' + CSS.escape(nextId) + '"]');
  const newEntries = deleteEntry(entries, editingId);
  resetForm();
  closeSheet();
  const ok = commit(newEntries);
  showMessage(ok ? 'Deleted.' : 'Deleted for now, but this browser would not save the change.');
}

// ---------- Event listeners: "when this happens, run that function" ----------

form.addEventListener('submit', handleSubmit);

for (const button of typeButtons) {
  button.addEventListener('click', () => setType(button.dataset.type));
}

// One listener on the box instead of one per button ("event delegation").
// The buttons are redrawn often, and this listener keeps working for new ones.
categoryButtonsBox.addEventListener('click', (event) => {
  const button = event.target.closest('.category-button');
  if (!button) return; // the click was in the gap between buttons
  selectedCategory = button.dataset.category;
  renderCategoryButtons();
  formMessage.textContent = '';
});

entryList.addEventListener('click', (event) => {
  const button = event.target.closest('.entry');
  if (button) startEditing(button.dataset.id);
});

cancelEditButton.addEventListener('click', closeSheet);

addButton.addEventListener('click', () => {
  resetForm();
  formMessage.textContent = '';
  openSheet();
});

// However the sheet closes (Cancel, Escape, Save), forget a half-done edit.
entrySheet.addEventListener('close', () => {
  const editedId = editingId;
  if (editingId !== null) {
    resetForm();
    render();
  }
  clearFieldErrors(form);
  returnFocusFromSheet(editedId);
});

// render() redraws the entry list, so the entry button that opened the sheet
// is often a brand-new element by now. Find its replacement by id; if the
// opener is gone for good, land on the + button instead of the page top.
function returnFocusFromSheet(editedId) {
  let target = sheetOpener;
  sheetOpener = null;
  if (target && !target.isConnected && target.dataset && target.dataset.id) {
    target = entryList.querySelector('.entry[data-id="' + CSS.escape(target.dataset.id) + '"]');
  }
  if (!target && editedId !== null) target = entryList.querySelector('.entry[data-id="' + CSS.escape(editedId) + '"]');
  if (!target || !target.isConnected || target.closest('[hidden]')) target = addButton;
  if (target === listTitle) focusHeading(listTitle);
  else target.focus();
}

// Escape while "Delete for good?" is showing backs out of the question only,
// like pressing Keep, instead of closing the whole sheet.
entrySheet.addEventListener('cancel', (event) => {
  if (!deleteConfirm.hidden) {
    event.preventDefault();
    keepEntryButton.click();
  }
});

// Tapping the dim area outside the sheet closes it, like on a phone.
// The sheet's own edge also counts as "the dialog itself", so we compare with its
// box. Both the press and the release must be outside: selecting the note's text
// with a mouse can end outside, and that used to throw away what you typed.
function isOutsideSheet(event) {
  const box = entrySheet.getBoundingClientRect();
  return event.target === entrySheet &&
    (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
}
let pressedOutsideSheet = false;
entrySheet.addEventListener('pointerdown', (event) => { pressedOutsideSheet = isOutsideSheet(event); });
entrySheet.addEventListener('click', (event) => {
  if (pressedOutsideSheet && isOutsideSheet(event)) closeSheet();
});

deleteButton.addEventListener('click', () => {
  deleteButton.hidden = true;
  deleteConfirm.hidden = false;
  keepEntryButton.focus(); // the safe choice gets the focus
});

keepEntryButton.addEventListener('click', () => {
  deleteConfirm.hidden = true;
  deleteButton.hidden = false;
  deleteButton.focus(); // Keep just hid itself: put focus back where you started
});

confirmDeleteButton.addEventListener('click', handleDeleteConfirmed);

// Month switcher. Change which month is on screen, then redraw.
// If you were editing an entry, stop: it may not be in the new month's list.
function showMonth(key) {
  if (editingId !== null) resetForm();
  viewedMonth = key;
  render();
}

prevMonthButton.addEventListener('click', () => showMonth(shiftMonth(viewedMonth, -1)));
nextMonthButton.addEventListener('click', () => showMonth(shiftMonth(viewedMonth, 1)));
backToTodayButton.addEventListener('click', () => showMonth(monthKey(todayISO())));

// ---------- Hourly wage setting ----------

// Shows the saved wage in the box ("15.75"), or an empty box if none.
function renderWage() {
  wageInput.value = hourlyWageCents === null ? '' : centsToInputValue(hourlyWageCents);
  clearWageButton.hidden = hourlyWageCents === null;
}

function setWage(newWageCents, message) {
  hourlyWageCents = newWageCents;
  const ok = saveHourlyWageCents(newWageCents);
  renderWage();
  render(); // the entry list shows (or hides) the hours of work
  wageMessage.textContent = ok ? message : 'Changed for now, but this browser would not save it.';
}

wageForm.addEventListener('submit', (event) => {
  event.preventDefault();
  // Same parser as the amount box, so "15,75" and "$15.75" both work.
  const wageCents = parseAmountToCents(wageInput.value);
  clearFieldErrors(wageForm);
  if (!isValidHourlyWage(wageCents)) {
    showFieldError(wageInput, wageMessage, 'Type your pay per hour, like 15.75 (up to $1,000).');
    return;
  }
  setWage(wageCents, 'Saved: ' + formatCents(wageCents) + ' an hour.');
});

clearWageButton.addEventListener('click', () => setWage(null, 'Wage cleared. Hours of work are hidden.'));

// ---------- Monthly budget per category ----------

// The category menu in "Set a budget": one <option> per expense category.
function renderBudgetOptions() {
  for (const category of EXPENSE_CATEGORIES) {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = CATEGORY_ICONS[category] + ' ' + category;
    budgetCategorySelect.appendChild(option);
  }
}

// Puts the saved budget of the chosen category in the amount box (or empties
// it), so changing a budget is: pick the category, type, save.
function fillBudgetAmount() {
  const cents = budgets[budgetCategorySelect.value];
  budgetAmountInput.value = cents ? centsToInputValue(cents) : '';
}

// One row per budget: "Food  $120.00 of $200.00", a bar, and a calm sentence.
// With rollover on, limits include last month's unspent part.
function renderBudgets(monthEntries, previousEntries) {
  planMonth.textContent = monthLabel(viewedMonth);
  rolloverToggle.checked = settings.rollover;
  // { limits, rolledOver } = ... takes the two parts out of the returned object
  // into two variables with the same names ("destructuring").
  const { limits, rolledOver } = effectiveLimits(budgets, previousEntries, settings.rollover);
  const rows = budgetRows(monthEntries, limits, rolledOver);
  budgetList.innerHTML = '';
  budgetsEmpty.hidden = rows.length > 0;

  for (const row of rows) {
    const item = document.createElement('li');
    item.className = 'budget-row';

    const top = document.createElement('div');
    top.className = 'goal-top';
    const name = document.createElement('span');
    name.className = 'goal-name';
    name.textContent = CATEGORY_ICONS[row.category] + ' ' + row.category;
    const amounts = document.createElement('span');
    amounts.className = 'goal-amounts';
    amounts.textContent = formatCents(row.spentCents) + ' of ' + formatCents(row.limitCents);
    top.append(name, amounts);

    // Same bar as the goals, in the category's own calm colour. Going over
    // just means a full bar: no red, no flashing.
    const bar = document.createElement('div');
    bar.className = 'progress';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(row.percent));
    bar.setAttribute('aria-label', row.category + ' budget used');
    const fill = document.createElement('span');
    fill.className = 'progress-fill';
    fill.style.width = row.percent + '%';
    fill.style.background = CATEGORY_COLORS[row.category] || '';
    bar.appendChild(fill);

    const bottom = document.createElement('div');
    bottom.className = 'budget-bottom';
    const status = document.createElement('span');
    status.className = 'budget-status';
    status.textContent = budgetStatusText(row);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'quiet-button small-action';
    remove.dataset.category = row.category;
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', 'Remove the ' + row.category + ' budget');
    bottom.append(status, remove);

    item.append(top, bar);

    // "Includes $20 not spent in October", right under the bar.
    const rolloverLine = rolloverText(row.rolledOverCents, shiftMonth(viewedMonth, -1));
    if (rolloverLine !== '') {
      const note = document.createElement('p');
      note.className = 'goal-detail rollover-note';
      note.textContent = rolloverLine;
      item.appendChild(note);
    }
    item.appendChild(bottom);
    budgetList.appendChild(item);
  }
}

function commitBudgets(newBudgets) {
  budgets = newBudgets;
  const ok = saveBudgets(budgets);
  render();
  return ok;
}

budgetCategorySelect.addEventListener('change', () => {
  fillBudgetAmount();
  budgetMessage.textContent = '';
});

budgetForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const category = budgetCategorySelect.value;
  const cents = parseAmountToCents(budgetAmountInput.value);
  clearFieldErrors(budgetForm);
  if (cents === null) {
    showFieldError(budgetAmountInput, budgetMessage, 'Type an amount per month, like 200 or 49,99.');
    return;
  }
  const ok = commitBudgets(setBudget(budgets, category, cents));
  budgetMessage.textContent = ok
    ? 'Saved: ' + formatCentsShort(cents) + ' a month for ' + category + '.'
    : 'Saved for now, but this browser would not save it.';
});

// Event delegation again: one listener for every "Remove" button in the list.
budgetList.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-category]');
  if (!button) return;
  const category = button.dataset.category;
  const shown = [...budgetList.querySelectorAll('button[data-category]')].map((b) => b.dataset.category);
  const ok = commitBudgets(setBudget(budgets, category, null));
  if (budgetCategorySelect.value === category) fillBudgetAmount();
  // Like every other save: if the browser refused, say so instead of "removed"
  // (otherwise the budget would quietly come back on the next visit).
  const text = ok ? category + ' budget removed.' : 'Removed for now, but this browser would not save it.';
  // Both boxes are live regions, so writing to both read it twice. The "Set a
  // budget" box is usually closed, so the toast (always on screen) says it alone.
  budgetMessage.textContent = '';
  showMessage(text);
  focusAfterRemoval(shown, category, budgetList, (c) => 'button[data-category="' + CSS.escape(c) + '"]', document.getElementById('plan-title'));
});

// ---------- Rollover ----------

// "change" fires when the box is ticked or unticked (by tap, click or keyboard).
rolloverToggle.addEventListener('change', () => {
  settings = { ...settings, rollover: rolloverToggle.checked };
  const ok = saveSettings(settings);
  render();
  if (!ok) rolloverMessage.textContent = 'Changed for now, but this browser would not save it.';
  else if (settings.rollover) rolloverMessage.textContent = 'Rollover on.';
  else rolloverMessage.textContent = 'Rollover off.';
});

// ---------- Budget styles ----------

// The Simple / 50/30/20 switch, and the split rows when 50/30/20 is picked.
function renderBudgetStyle(monthEntries) {
  const is503020 = settings.budgetStyle === '503020';
  for (const button of styleButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.style === settings.budgetStyle));
  }
  styleSimpleText.hidden = is503020;
  splitBox.hidden = !is503020;
  if (!is503020) return;

  const split = fiftyThirtyTwenty(monthEntries, goals, viewedMonth);
  splitList.innerHTML = '';
  // The guide is a share of money in: with no money in, there's nothing to share.
  splitEmpty.hidden = split.inCents > 0;
  splitEmpty.textContent = 'Add money in to see the split.';
  if (split.inCents === 0) return;

  for (const row of split.rows) {
    const item = document.createElement('li');
    item.className = 'budget-row';
    const top = document.createElement('div');
    top.className = 'goal-top';
    const name = document.createElement('span');
    name.className = 'goal-name';
    name.textContent = row.group + ' (' + row.guidePercent + '%)';
    const text = document.createElement('span');
    text.className = 'goal-amounts';
    text.textContent = splitRowText(row);
    top.append(name, text);

    const bar = document.createElement('div');
    bar.className = 'progress';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(row.percent));
    bar.setAttribute('aria-label', row.group + ' compared with the guide');
    const fill = document.createElement('span');
    fill.className = 'progress-fill';
    fill.style.width = row.percent + '%';
    bar.appendChild(fill);

    item.append(top, bar);
    splitList.appendChild(item);
  }
}

function setBudgetStyle(style) {
  settings = { ...settings, budgetStyle: style };
  saveSettings(settings);
  render();
}

for (const button of styleButtons) {
  button.addEventListener('click', () => setBudgetStyle(button.dataset.style));
}

// ---------- Savings goals ----------

// One list item per goal: name, "$X of $Y", a progress bar, an "Add money"
// box and a delete button (with a confirm step, like entries).
function renderGoals() {
  // Rebuilding the list makes brand-new "Add money" boxes, which would wipe a
  // half-typed amount and the cursor (a redraw from another tab or at midnight
  // can come mid-typing). So first remember what each box holds and which one
  // has the cursor, then put it all back after the rebuild.
  const typed = {};
  let focused = null;
  for (const input of goalList.querySelectorAll('.deposit-input')) {
    const id = input.closest('.deposit-form').dataset.id;
    typed[id] = input.value;
    if (input === document.activeElement) {
      focused = { id, start: input.selectionStart, end: input.selectionEnd };
    }
  }
  const keep = depositsToKeep(typed, goals.map((goal) => goal.id)); // logic.js

  goalList.innerHTML = '';
  goalsEmpty.hidden = goals.length > 0;

  for (const goal of goals) {
    const savedCents = goalSavedCents(goal);
    const percent = goalPercent(savedCents, goal.targetCents);
    const reached = percent === 100;

    // One of four states (logic.js goalStatus). The class colours the bar and
    // the stamp; the stamp also prints the word, so colour is never the only clue.
    const createdKey = monthKey(todayISO(new Date(goal.createdAt)));
    const state = goalStatus(goal, monthKey(todayISO()), createdKey, todayISO());

    const item = document.createElement('li');
    item.className = 'goal is-' + state;

    const top = document.createElement('div');
    top.className = 'goal-top';
    const name = document.createElement('span');
    name.className = 'goal-name';
    name.textContent = goal.name; // textContent: a name like "<b>" stays plain text
    const amounts = document.createElement('span');
    amounts.className = 'goal-amounts';
    amounts.textContent = formatCents(savedCents) + ' of ' + formatCents(goal.targetCents);
    top.append(name, amounts);

    // The bar: an outer box (the track) and an inner one whose width is the percent.
    // role="progressbar" + aria-valuenow let screen readers say "42 percent".
    const bar = document.createElement('div');
    bar.className = 'progress';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-valuenow', String(percent));
    bar.setAttribute('aria-label', goal.name + ' progress');
    const fill = document.createElement('span');
    fill.className = 'progress-fill';
    fill.style.width = percent + '%';
    bar.appendChild(fill);

    const detail = document.createElement('p');
    detail.className = 'goal-detail';
    const parts = [reached ? 'Nice work.' : percent + '%']; // the stamp already says "Reached"
    if (goal.targetDate !== null) parts.push('by ' + formatLongDate(goal.targetDate));
    detail.textContent = parts.join(' · ');
    // The stamp goes first on the line: "ON TRACK  42% · by Mar 31, 2027".
    const stamp = document.createElement('span');
    stamp.className = 'goal-stamp';
    stamp.textContent = GOAL_STATUS_WORDS[state];
    detail.prepend(stamp, ' ');

    // What this goal needs this month (it's part of "safe to spend").
    const plan = document.createElement('p');
    plan.className = 'goal-detail';
    plan.textContent = goalPlanText(goal, monthKey(todayISO()), todayISO());
    plan.hidden = plan.textContent === '';

    // The picture sits on the left; the name, bar and details on the right.
    const body = document.createElement('div');
    body.className = 'goal-body';
    body.append(top, bar, detail, plan);
    const row = document.createElement('div');
    row.className = 'goal-row';
    row.append(makeGoalPicture(goal, percent), body);
    item.appendChild(row);
    item.appendChild(makeDepositForm(goal));

    // openPracticeFor lives in practice.js (loaded after this file).
    const practiceButton = document.createElement('button');
    practiceButton.type = 'button';
    practiceButton.className = 'quiet-button';
    practiceButton.textContent = 'What could this become?';
    practiceButton.addEventListener('click', () => openPracticeFor(goal));

    const notice = document.createElement('p');
    notice.className = 'form-message goal-notice';
    notice.id = 'goal-notice-' + goal.id; // the deposit box points here when its amount is wrong
    // Not a live region: it's rebuilt on every redraw, and a live region that
    // arrives with its text already in is often not read. announce() says it instead.
    notice.textContent = goalNotice !== null && goalNotice.id === goal.id ? goalNotice.text : '';
    // Right after adding money, a typo ($200 instead of $20) is one tap to fix.
    if (notice.textContent !== '' && goalNotice.added) {
      const undo = document.createElement('button');
      undo.type = 'button';
      undo.className = 'quiet-button goal-undo';
      undo.dataset.action = 'undo-deposit';
      undo.textContent = 'Undo';
      undo.setAttribute('aria-label', 'Undo: take ' + formatCents(goalNotice.added.amountCents) + ' back out of ' + goal.name);
      notice.append(' ', undo);
    }
    item.appendChild(notice);

    // The two quiet links share one row: the question on the left, Delete on
    // the right. Stacked and centred, Delete looked like a main action.
    const links = document.createElement('div');
    links.className = 'goal-links';
    links.append(practiceButton, makeGoalDeleteArea(goal));
    item.appendChild(links);
    goalList.appendChild(item);
  }

  // Put back what was typed, then the cursor where it was.
  for (const id of Object.keys(keep)) {
    const input = document.getElementById('deposit-' + id);
    if (input) input.value = keep[id];
  }
  if (focused !== null) {
    const input = document.getElementById('deposit-' + focused.id);
    if (input) {
      input.focus();
      input.setSelectionRange(focused.start, focused.end);
    }
  }
}

// The goal's drawing, filling up from the bottom as you save.
// Two copies of the same path: a faint outline, and a filled copy that is
// "clipped" (cut) to a box rising from the bottom. The box's height is the
// progress, so the drawing looks like it's filling with copper.
// SVG_NS comes from charts.js, which index.html loads before this file. Plain
// <script> files share one global space, so declaring it again here would be
// a SyntaxError that stops all of app.js.
function makeGoalPicture(goal, percent) {
  const picture = GOAL_PICTURES[goalPictureFor(goal)];
  const height = goalFillHeight(percent);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'goal-picture');
  svg.setAttribute('aria-hidden', 'true'); // the bar already tells screen readers the percent

  const clipId = 'fill-' + goal.id;
  const clip = document.createElementNS(SVG_NS, 'clipPath');
  clip.id = clipId;
  const box = document.createElementNS(SVG_NS, 'rect');
  box.setAttribute('x', '0');
  box.setAttribute('y', String(24 - height));
  box.setAttribute('width', '24');
  box.setAttribute('height', String(height));
  clip.appendChild(box);

  const filled = document.createElementNS(SVG_NS, 'path');
  filled.setAttribute('d', picture.path);
  filled.setAttribute('class', 'goal-picture-fill');
  filled.setAttribute('clip-path', 'url(#' + clipId + ')');

  const outline = document.createElementNS(SVG_NS, 'path');
  outline.setAttribute('d', picture.path);
  outline.setAttribute('class', 'goal-picture-line');

  svg.append(clip, filled, outline);
  return svg;
}

// The small "Add money" form inside a goal. data-id tells the listener which goal.
function makeDepositForm(goal) {
  const depositForm = document.createElement('form');
  depositForm.className = 'deposit-form';
  depositForm.dataset.id = goal.id;
  depositForm.noValidate = true;

  const inputId = 'deposit-' + goal.id;
  const label = document.createElement('label');
  label.className = 'visually-hidden'; // read by screen readers, not shown
  label.htmlFor = inputId;
  label.textContent = 'Amount to add to ' + goal.name;
  const input = document.createElement('input');
  input.id = inputId;
  input.className = 'deposit-input';
  input.type = 'text';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.placeholder = 'e.g. 20';
  const button = document.createElement('button');
  button.type = 'submit';
  button.className = 'secondary-button';
  button.textContent = 'Add money';

  depositForm.append(label, input, button);
  return depositForm;
}

function makeGoalDeleteArea(goal) {
  const area = document.createElement('div');
  area.className = 'delete-area';
  if (confirmingGoalId !== goal.id) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiet-button';
    button.dataset.action = 'ask-delete-goal';
    button.dataset.id = goal.id;
    button.textContent = 'Delete';
    area.appendChild(button);
    return area;
  }
  const confirmBox = document.createElement('div');
  confirmBox.className = 'delete-confirm';
  const question = document.createElement('p');
  question.textContent = 'Delete "' + goal.name + '" for good?';
  const actions = document.createElement('div');
  actions.className = 'form-actions';
  const yes = document.createElement('button');
  yes.type = 'button';
  yes.className = 'secondary-button';
  yes.dataset.action = 'delete-goal';
  yes.dataset.id = goal.id;
  yes.textContent = 'Delete';
  const keep = document.createElement('button');
  keep.type = 'button';
  keep.className = 'primary-button';
  keep.dataset.action = 'keep-goal';
  keep.textContent = 'Keep';
  actions.append(yes, keep);
  confirmBox.append(question, actions);
  area.appendChild(confirmBox);
  return area;
}

// Saves the goals and redraws everything (safe to spend depends on goals too).
function commitGoals(newGoals) {
  goals = newGoals;
  const ok = saveGoals(goals);
  render();
  return ok;
}

// The picture choices, from GOAL_PICTURES in logic.js (one list to keep up to date).
for (const [key, picture] of Object.entries(GOAL_PICTURES)) {
  const option = document.createElement('option');
  option.value = key;
  option.textContent = picture.label;
  goalPictureInput.appendChild(option);
}

goalForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const result = validateGoalInput(goalNameInput.value, goalTargetInput.value, goalDateInput.value, todayISO());
  clearFieldErrors(goalForm);
  if (!result.ok) {
    // result.field says which box is wrong (logic.js), so that box gets the mark and the cursor.
    const goalFields = { name: goalNameInput, amount: goalTargetInput, date: goalDateInput };
    showFieldError(goalFields[result.field] || goalNameInput, goalMessage, result.message);
    return;
  }
  // Half a date (no year yet) looks empty to us, but it isn't: ask instead of dropping it.
  if (goalDateInput.validity.badInput) {
    showFieldError(goalDateInput, goalMessage, 'Finish the date, or empty it.');
    return;
  }
  // An empty choice means "guess from the name" (stored as null).
  const picture = GOAL_PICTURES[goalPictureInput.value] ? goalPictureInput.value : null;
  const goal = { id: makeId(), ...result.fields, deposits: [], createdAt: Date.now(), picture };
  const ok = commitGoals([...goals, goal]);
  goalForm.reset(); // empties the three boxes
  goalMessage.textContent = ok
    ? 'Goal created: ' + goal.name + '. Add money to it whenever you like.'
    : 'Created for now, but this browser would not save it.';
});

// One "submit" listener for every "Add money" form in the list (event delegation:
// submit events "bubble up" from the small form to the list).
goalList.addEventListener('submit', (event) => {
  event.preventDefault();
  const depositForm = event.target.closest('.deposit-form');
  if (!depositForm) return;
  const goalId = depositForm.dataset.id;
  const amountCents = parseAmountToCents(depositForm.querySelector('.deposit-input').value);
  if (amountCents === null) {
    goalNotice = { id: goalId, text: 'Type an amount like 20 or 12,50.' };
    renderGoals();
    announce(goalNotice.text);
    // renderGoals keeps the cursor in this box; mark it wrong and tie it to the notice.
    const box = document.getElementById('deposit-' + goalId);
    if (box) {
      box.setAttribute('aria-invalid', 'true');
      box.setAttribute('aria-describedby', 'goal-notice-' + goalId);
      box.focus(); // right where the fix is, like showFieldError
    }
    return;
  }
  const today = todayISO();
  const added = { amountCents, date: today };
  goalNotice = { id: goalId, text: 'Added ' + formatCents(amountCents) + '.', added };
  // Empty the box BEFORE the redraw: renderGoals keeps typed amounts, and this
  // one is done, so it must not come back.
  depositForm.querySelector('.deposit-input').value = '';
  const ok = commitGoals(addDeposit(goals, goalId, amountCents, today));
  if (!ok) {
    goalNotice = { id: goalId, text: 'Added for now, but this browser would not save it.', added };
    renderGoals();
  }
  // Announce only now that we know if the save worked, so a screen reader
  // never hears "Added" when the browser refused to keep it.
  announce(goalNotice.text);
  // The redraw replaced the "Add money" button you pressed. Focus the new one
  // (not the box: that would pop up a phone's keyboard).
  if (document.activeElement === document.body) {
    goalList.querySelector('.deposit-form[data-id="' + CSS.escape(goalId) + '"] button')?.focus({ preventScroll: true });
  }
});

goalList.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  if (action === 'ask-delete-goal') {
    confirmingGoalId = button.dataset.id;
    renderGoals();
    // The safe choice gets the focus, like when deleting an entry.
    goalList.querySelector('[data-action="keep-goal"]').focus();
  } else if (action === 'keep-goal') {
    keepGoal();
  } else if (action === 'undo-deposit') {
    const { id, added } = goalNotice;
    goalNotice = null; // the Undo button goes away with its message
    const ok = commitGoals(undoDeposit(goals, id, added.amountCents, added.date));
    showMessage(ok ? 'Took back ' + formatCents(added.amountCents) + '.' : 'Undone for now, but this browser would not save the change.');
    // The button is gone: land on the same goal's amount box, ready to retype.
    document.getElementById('deposit-' + id)?.focus();
  } else if (action === 'delete-goal') {
    confirmingGoalId = null;
    const ids = goals.map((goal) => goal.id);
    const ok = commitGoals(deleteGoal(goals, button.dataset.id));
    // The "New goal" box (where goalMessage lives) is usually closed, so a
    // message there would never be heard: the toast is always on screen.
    showMessage(ok ? 'Goal deleted.' : 'Deleted for now, but this browser would not save the change.');
    focusAfterRemoval(ids, button.dataset.id, goalList,
      (id) => '[data-action="ask-delete-goal"][data-id="' + CSS.escape(id) + '"]', document.getElementById('goals-title'));
  }
});

// Backs out of "Delete this goal for good?" and puts focus back on its Delete button.
function keepGoal() {
  const goalId = confirmingGoalId;
  confirmingGoalId = null;
  renderGoals();
  const askButton = goalList.querySelector('[data-action="ask-delete-goal"][data-id="' + CSS.escape(goalId) + '"]');
  if (askButton) askButton.focus();
}
// Escape in the question means Keep, like everywhere else in the app.
goalList.addEventListener('keydown', (event) => {
  // Only from inside the question itself: Escape typed in another goal's
  // "Add money" box must not answer this goal's question.
  if (event.key === 'Escape' && confirmingGoalId !== null && event.target.closest('.delete-confirm')) keepGoal();
});

// ---------- Export and import ----------

// Builds the backup as text and makes the browser download it as a file.
function handleExport() {
  const backup = buildBackup(entries, hourlyWageCents, new Date().toISOString(), { goals, budgets, settings, bills });
  // null, 2 = indent with 2 spaces, so the file is readable in a text editor.
  const text = JSON.stringify(backup, null, 2);

  // A Blob is a chunk of data in memory. createObjectURL gives it a temporary
  // address, and a link with "download" saves whatever it points to as a file.
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = backupFileName(todayISO());
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Free the memory once the download has started.
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  backupMessage.textContent = 'Backup exported (' + entries.length +
    (entries.length === 1 ? ' entry' : ' entries') + ', ' + goals.length + (goals.length === 1 ? ' goal' : ' goals') +
    '). Keep the file somewhere safe, like your cloud drive.';
}

// Runs when a file was picked. "async" lets us "await" reading the file,
// which takes a moment, without freezing the page.
async function handleImportFile() {
  const file = importFile.files[0];
  // Empty the picker, so choosing the same file again still counts as a change.
  importFile.value = '';
  if (!file) return; // the person closed the picker without choosing

  if (file.size > MAX_BACKUP_BYTES) {
    backupMessage.textContent = 'This file is too big to be a Pocket Budget backup. Nothing was changed.';
    return;
  }

  let text;
  try {
    text = await file.text();
  } catch (error) {
    backupMessage.textContent = 'This file couldn\'t be opened. Nothing was changed.';
    return;
  }

  // All the checking happens in logic.js (tested). Here we only act on the answer.
  const result = parseBackup(text);
  if (!result.ok) {
    backupMessage.textContent = result.message;
    return;
  }

  const merged = mergeEntries(entries, result.entries);

  // Restore the wage only if none is set here: like entries, what's here wins.
  let wageRestored = false;
  if (hourlyWageCents === null && result.hourlyWageCents !== null) {
    hourlyWageCents = result.hourlyWageCents;
    saveHourlyWageCents(hourlyWageCents);
    renderWage();
    wageRestored = true;
  }

  // Goals follow the same rule as entries (add, never delete).
  const mergedGoals = mergeById(goals, result.goals);
  goals = mergedGoals.items;
  const goalsOk = saveGoals(goals);

  // Budgets only fill categories that have none here.
  const mergedBudgets = mergeBudgets(budgets, result.budgets);
  budgets = mergedBudgets.budgets;
  const budgetsOk = saveBudgets(budgets);
  fillBudgetAmount();

  // Settings from the file only if the ones here were never changed.
  const mergedSettings = mergeSettings(settings, result.settings);
  settings = mergedSettings.settings;
  const settingsOk = saveSettings(settings);

  // Bills follow the same rule as goals (add, never delete).
  const mergedBills = mergeById(bills, result.bills);
  bills = mergedBills.items;
  const billsOk = saveBills(bills);

  // commit() goes FIRST in this && chain on purpose: && stops at the first false,
  // so anything after a false would never run. The other saves already ran above.
  const ok = commit(merged.entries) && goalsOk && budgetsOk && settingsOk && billsOk; // commit() also redraws the page
  const extras = {
    goalsAdded: mergedGoals.addedCount,
    goalsSkipped: result.skippedGoalCount,
    budgetsRestored: mergedBudgets.restoredCount,
    settingsRestored: mergedSettings.restored,
    billsAdded: mergedBills.addedCount,
    billsSkipped: result.skippedBillCount,
  };
  backupMessage.textContent = ok
    ? importSummary(merged.addedCount, merged.alreadyHereCount, result.skippedCount, wageRestored, extras)
    : 'Loaded for now, but this browser would not save it. It may be in private mode.';
}

// ---------- Quick add from recent ----------
const recentRow = document.getElementById('recent-row');
let shownRecents = []; // what the chips on screen stand for, even if another tab adds an entry meanwhile

// Only when adding a new expense (not when editing, not for income).
function renderRecentRow() {
  const recents = editingId === null && currentType === 'expense' ? recentExpenses(entries) : [];
  shownRecents = recents;
  recentRow.hidden = recents.length === 0;
  recentRow.innerHTML = '';
  recents.forEach((recent, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'recent-chip';
    button.dataset.index = String(i);
    button.textContent = (CATEGORY_ICONS[recent.category] || '') + ' ' + recentLabel(recent);
    button.setAttribute('aria-label', 'Log ' + recentLabel(recent) + ' again today');
    recentRow.appendChild(button);
  });
}

recentRow.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-index]');
  if (!button) return;
  const recent = shownRecents[Number(button.dataset.index)];
  if (!recent) return;
  const today = todayISO();
  const entry = { id: makeId(), type: 'expense', ...recent, date: today, createdAt: Date.now() };
  resetForm();
  closeSheet();
  viewedMonth = monthKey(today);
  const ok = commit([...entries, entry]);
  showMessage(ok ? 'Saved ' + formatCents(recent.amountCents) + '.' : 'Added for now, but this browser would not save it. It may be in private mode.');
});

// ---------- Bank CSV import ----------
let bankRows = []; // the file's rows, kept until you import or pick another file
const bankFile = document.getElementById('bank-file');
const bankSetup = document.getElementById('bank-setup');
const bankMessage = document.getElementById('bank-message');
const bankSelects = ['bank-date', 'bank-amount', 'bank-in', 'bank-desc'].map((id) => document.getElementById(id));

// Your column choices, read from the form.
function bankMapping() {
  // A menu's value is always text ("2"), so Number() turns it into a column number.
  // Nothing picked yet is '', and Number('') is 0, the FIRST column: use -1 (none).
  const [date, amount, moneyIn, description] = bankSelects.map((select) => (select.value === '' ? -1 : Number(select.value)));
  return {
    hasHeader: document.getElementById('bank-header').checked,
    date, amount, moneyIn, description,
    dateOrder: document.getElementById('bank-order').value,
    outIsNegative: document.getElementById('bank-sign').value === 'negative',
  };
}

// Fills the four column menus with "Column 2: Montant (-12.50)" style names.
function fillBankSelects(guess) {
  const first = bankRows[0] || [];
  const sample = guess.hasHeader ? bankRows[1] || [] : first;
  const names = first.map((cell, i) => 'Column ' + (i + 1) + ': ' + (guess.hasHeader ? cell : sample[i] || '').slice(0, 24));
  bankSelects.forEach((select, n) => {
    select.innerHTML = '';
    if (n >= 2) select.add(new Option('None', '-1')); // money-in and description are optional
    names.forEach((name, i) => select.add(new Option(name, String(i))));
  });
  const values = [guess.date, guess.amount, guess.moneyIn, guess.description];
  bankSelects.forEach((select, n) => { select.value = String(values[n]); });
  // Back to the usual choice: a card file's "no minus" must not carry over to
  // the next file, where it would turn pay into spending.
  document.getElementById('bank-sign').value = 'negative';
  document.getElementById('bank-header').checked = guess.hasHeader;
  // Every line, not a sample: a file that starts on the 1st to the 12th only
  // shows which number is the month further down.
  const dates = (guess.hasHeader ? bankRows.slice(1) : bankRows).map((row) => row[guess.date] || '');
  document.getElementById('bank-order').value = guessDateOrder(dates);
}

// The preview: the first 5 lines as they'd be imported, and the counts.
function renderBankPreview() {
  const mapping = bankMapping();
  // "Spending shows as" only matters with ONE amount column.
  const twoColumns = mapping.moneyIn >= 0;
  document.getElementById('bank-sign').hidden = twoColumns;
  document.querySelector('label[for="bank-sign"]').hidden = twoColumns;
  const { items, skipped, tooMany } = bankRowsToItems(bankRows, mapping);
  const { fresh, alreadyHere } = onlyNewItems(entries, items);
  const list = document.getElementById('bank-preview');
  list.innerHTML = '';
  for (const item of items.slice(0, 5)) {
    const line = document.createElement('li');
    line.textContent = item.date + '  ' + (item.type === 'income' ? '+' : '−') + formatCents(item.amountCents) + '  ' + item.note;
    list.appendChild(line);
  }
  const parts = [fresh.length + ' new'];
  // Only a warning: two real $3 coffees on one day exist, so you decide.
  const lookAlikes = lookAlikeCount(entries, items);
  if (lookAlikes > 0) {
    parts.push(lookAlikes + (lookAlikes === 1 ? ' looks like an entry' : ' look like entries') + ' you already have (same day and amount)');
  }
  if (alreadyHere > 0) parts.push(alreadyHere + ' already here');
  if (skipped > 0) parts.push(skipped + ' unreadable');
  if (tooMany > 0) parts.push('the last ' + tooMany + ' lines don\'t fit: split the file');
  // No amount column: every line would be "unreadable", so say what to do instead.
  document.getElementById('bank-summary').textContent = mapping.amount < 0 ? 'Pick the amount column.' : parts.join(' · ');
  document.getElementById('bank-import').disabled = fresh.length === 0;
}

// Picking the same file again (after fixing it) isn't a "change" for the browser,
// unless the box is emptied first.
bankFile.addEventListener('click', () => { bankFile.value = ''; });

bankFile.addEventListener('change', async () => {
  const file = bankFile.files[0];
  bankMessage.textContent = '';
  bankSetup.hidden = true;
  if (!file) return;
  if (file.size > MAX_BANK_FILE_BYTES) {
    bankMessage.textContent = 'That file is bigger than 1 MB. Download a shorter period from your bank.';
    return;
  }
  let text;
  try {
    // The raw bytes, not file.text(): that always reads the file as UTF-8.
    text = decodeBankText(await file.arrayBuffer());
  } catch (error) {
    // The file was moved or deleted after picking it, or can't be read.
    // Without this, nothing at all happened on the screen.
    bankMessage.textContent = 'This file couldn\'t be opened. Nothing was changed.';
    return;
  }
  // Reading takes a moment. If you picked ANOTHER file meanwhile, this older
  // answer arrives late: drop it, so it can't replace the file you picked last.
  if (bankFile.files[0] !== file) return;
  bankRows = skipBankIntro(parseCsv(text));
  const guess = guessBankColumns(bankRows);
  if (bankRows.length === 0 || (bankRows[0] || []).length < 2) {
    bankMessage.textContent = 'This doesn\'t look like a CSV file with columns. Nothing was changed.';
    return;
  }
  fillBankSelects(guess);
  bankSetup.hidden = false;
  renderBankPreview();
});

// Any change to a menu or the checkbox updates the preview right away.
bankSetup.addEventListener('change', renderBankPreview);

document.getElementById('bank-import').addEventListener('click', () => {
  const { items } = bankRowsToItems(bankRows, bankMapping());
  const { fresh } = onlyNewItems(entries, items);
  const now = Date.now();
  // Category "Other" for now: you can change any entry by tapping it.
  const newEntries = fresh.map((item, i) => ({ id: makeId(), ...item, category: 'Other', createdAt: now + i }));
  const ok = commit([...entries, ...newEntries]);
  bankSetup.hidden = true;
  bankFile.value = '';
  bankRows = [];
  bankMessage.textContent = ok
    ? 'Added ' + countEntries(newEntries.length) + ' as "Other". Tap one to change its category.'
    : 'Loaded for now, but this browser would not save it. It may be in private mode.';
});

// ---------- Calm month recap ----------
const recapCard = document.getElementById('recap-card');

function renderRecap(today, isThisMonth) {
  const lastKey = shiftMonth(monthKey(today), -1);
  const lastEntries = entriesInMonth(entries, lastKey);
  recapCard.hidden = !isThisMonth || !showRecap(today, lastEntries, loadRecapClosed());
  if (recapCard.hidden) return;
  const recap = monthRecap(lastEntries, entriesInMonth(entries, shiftMonth(lastKey, -1)), goals, budgets, lastKey);
  document.getElementById('recap-title').textContent = monthLabel(lastKey).split(' ')[0] + ' in short';
  document.getElementById('recap-top').textContent = recap.topCategory
    ? 'Most went to ' + (CATEGORY_ICONS[recap.topCategory.category] || '') + ' ' + recap.topCategory.category +
      ' (' + formatCentsShort(recap.topCategory.cents) + ').'
    : '';
  const list = document.getElementById('recap-wins');
  list.innerHTML = '';
  for (const win of recap.wins) {
    const item = document.createElement('li');
    item.textContent = win;
    list.appendChild(item);
  }
}

document.getElementById('recap-close').addEventListener('click', () => {
  saveRecapClosed(shiftMonth(monthKey(todayISO()), -1));
  recapCard.hidden = true;
  focusHeading(document.getElementById('month-title')); // the button just vanished: land on the month
});

// ---------- First steps ----------
// The rules are in logic.js (firstSteps); this draws the card. Built with
// createElement + textContent, like the rest of the page.
const firstStepsCard = document.getElementById('first-steps');
// Where each step's button takes you.
const FIRST_STEP_TARGETS = { budget: 'plan-title', goal: 'goals-title' };

function renderFirstSteps() {
  const steps = firstSteps({ entryCount: entries.length, budgetCount: Object.keys(budgets).length, goalCount: goals.length });
  firstStepsCard.hidden = !showFirstSteps(steps, loadFirstStepsHidden());
  if (firstStepsCard.hidden) return;
  const left = steps.filter((step) => !step.done).length;
  document.getElementById('first-steps-left').textContent = left === 1 ? 'One left.' : left + ' left.';
  const list = document.getElementById('first-steps-list');
  list.innerHTML = '';
  steps.forEach((step, index) => {
    const item = document.createElement('li');
    if (step.done) item.className = 'done';
    const badge = document.createElement('span');
    badge.className = 'step-badge';
    badge.setAttribute('aria-hidden', 'true'); // the "(done)" text below is what a screen reader hears
    badge.textContent = step.done ? '✓' : String(index + 1);
    const body = document.createElement('div');
    const label = document.createElement(step.done ? 'span' : 'button');
    label.className = 'step-label';
    label.textContent = step.label;
    if (step.done) {
      const note = document.createElement('span');
      note.className = 'visually-hidden';
      note.textContent = ' (done)';
      label.appendChild(note);
    } else {
      label.type = 'button';
      label.dataset.step = step.id;
      const hint = document.createElement('p');
      hint.className = 'step-hint';
      hint.textContent = step.hint;
      body.append(label, hint);
    }
    if (step.done) body.append(label);
    item.append(badge, body);
    list.appendChild(item);
  });
}

document.getElementById('first-steps-list').addEventListener('click', (event) => {
  const button = event.target.closest('[data-step]');
  if (!button) return;
  if (button.dataset.step === 'entry') {
    addButton.click(); // same as pressing +
    return;
  }
  const target = document.getElementById(FIRST_STEP_TARGETS[button.dataset.step]);
  if (target) {
    target.scrollIntoView({ behavior: scrollMotion(), block: 'start' });
    // Move the keyboard too, not just the screen, so the next Tab is in that card.
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }
});

document.getElementById('first-steps-hide').addEventListener('click', () => {
  saveFirstStepsHidden();
  firstStepsCard.hidden = true;
  focusHeading(document.getElementById('month-title'));
});

// ---------- Bills and subscriptions ----------
const billList = document.getElementById('bill-list');
const billsEmpty = document.getElementById('bills-empty');
const billsTotal = document.getElementById('bills-total');
const billForm = document.getElementById('bill-form');
const billMessage = document.getElementById('bill-message');

function renderBills(today) {
  billList.innerHTML = '';
  billsEmpty.hidden = bills.length > 0;
  billsTotal.textContent = billsTotalText(bills);
  billsTotal.hidden = bills.length === 0;
  for (const row of upcomingBills(bills, today)) {
    const item = document.createElement('li');
    item.className = 'goal';
    const top = document.createElement('div');
    top.className = 'goal-top';
    const name = document.createElement('span');
    name.className = 'goal-name';
    name.textContent = row.bill.name;
    const amount = document.createElement('span');
    amount.className = 'goal-amounts';
    amount.textContent = formatCents(row.bill.amountCents) + (row.bill.period === 'year' ? ' / year' : ' / month');
    top.append(name, amount);
    // The due date and Remove share one line, so each bill stays short.
    const meta = document.createElement('div');
    meta.className = 'bill-meta';
    const detail = document.createElement('span');
    detail.className = 'goal-detail';
    detail.textContent = dueText(row.due, row.daysAway);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'quiet-button';
    remove.dataset.id = row.bill.id;
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', 'Remove ' + row.bill.name);
    meta.append(detail, remove);
    item.append(top, meta);
    billList.appendChild(item);
  }
}

// ---------- Price watcher ----------
// A slip for each bill whose newest matching payment was higher than the bill.
// Built with textContent only, so a bank note can never inject HTML.
const priceAlerts = document.getElementById('price-alerts');
let priceDismissed = loadPriceDismissed();

function renderPriceAlerts(today) {
  priceAlerts.replaceChildren();
  for (const found of priceIncreases(bills, entries, today, priceDismissed)) {
    const item = document.createElement('li');
    item.className = 'price-slip';

    const head = document.createElement('p');
    head.className = 'price-head';
    head.textContent = found.bill.name + ' went up';

    // The old price crossed out, the new one beside it, like a store sticker.
    const prices = document.createElement('p');
    prices.className = 'price-line';
    const was = document.createElement('s');
    was.textContent = formatCents(found.oldCents);
    const now = document.createElement('strong');
    now.textContent = formatCents(found.newCents);
    prices.append(was, ' ', now);

    const why = document.createElement('p');
    why.className = 'goal-detail';
    // "on Dec 19", but "today" and "yesterday" take no "on".
    const day = friendlyDate(found.entry.date, today);
    const when = day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : 'on ' + day;
    why.textContent = 'You paid ' + formatCents(found.newCents) + ' ' + when +
      ' (' + found.entry.note + '). Your bill says ' + formatCents(found.oldCents) +
      '. That is ' + formatCents(found.yearlyExtraCents) + ' more a year.';

    const buttons = document.createElement('div');
    buttons.className = 'price-buttons';
    const update = document.createElement('button');
    update.type = 'button';
    update.className = 'secondary-button';
    // dataset.priceAction becomes the HTML attribute data-price-action. The click
    // listener below reads it back to know which button (and which bill) was pressed.
    update.dataset.priceAction = 'update';
    update.dataset.billId = found.bill.id;
    update.dataset.cents = String(found.newCents);
    update.textContent = 'Update to ' + formatCents(found.newCents);
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'quiet-button';
    dismiss.dataset.priceAction = 'dismiss';
    dismiss.dataset.dismissKey = dismissKey(found.bill, found.entry);
    dismiss.textContent = 'Not a price change';
    buttons.append(update, dismiss);

    item.append(head, prices, why, buttons);
    priceAlerts.appendChild(item);
  }
}

priceAlerts.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-price-action]');
  if (!button) return;
  if (button.dataset.priceAction === 'update') {
    // data-* attributes only hold text, so the amount comes back as "1599".
    const cents = Number(button.dataset.cents);
    const ok = commitBills(bills.map((bill) => (bill.id === button.dataset.billId ? billWithAmount(bill, cents) : bill)));
    // The toast, not the "New bill" box: that box is usually closed.
    showMessage(ok ? 'Bill updated to ' + formatCents(cents) + '.' : 'Updated for now, but this browser would not save it.');
  } else {
    priceDismissed = [...priceDismissed, button.dataset.dismissKey];
    savePriceDismissed(priceDismissed);
    render();
  }
  // The slip is gone: go to the next one, or to the Bills title.
  const nextSlip = priceAlerts.querySelector('button');
  if (nextSlip) nextSlip.focus();
  else focusHeading(document.getElementById('bills-title'));
});

function commitBills(newBills) {
  bills = newBills;
  const ok = saveBills(bills);
  render();
  return ok;
}

billForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const result = validateBillInput(
    document.getElementById('bill-name').value,
    document.getElementById('bill-amount').value,
    document.getElementById('bill-period').value,
    document.getElementById('bill-date').value,
  );
  clearFieldErrors(billForm);
  if (!result.ok) {
    const billFieldIds = { name: 'bill-name', amount: 'bill-amount', period: 'bill-period', date: 'bill-date' };
    showFieldError(document.getElementById(billFieldIds[result.field] || 'bill-name'), billMessage, result.message);
    return;
  }
  const bill = { id: makeId(), ...result.fields, createdAt: Date.now() };
  const ok = commitBills([...bills, bill]);
  billForm.reset();
  billMessage.textContent = ok ? 'Added.' : 'Added for now, but this browser would not save it.';
});

// One listener for every Remove button (event delegation, like the goals).
billList.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-id]');
  if (!button) return;
  // Ids in the order they're shown, to know which Remove button comes next.
  const ids = [...billList.querySelectorAll('button[data-id]')].map((b) => b.dataset.id);
  const removed = bills.find((bill) => bill.id === button.dataset.id);
  const ok = commitBills(bills.filter((bill) => bill.id !== button.dataset.id));
  showMessage(ok ? 'Removed ' + (removed ? removed.name : 'the bill') + '.' : 'Removed for now, but this browser would not save the change.');
  focusAfterRemoval(ids, button.dataset.id, billList, (id) => 'button[data-id="' + CSS.escape(id) + '"]', document.getElementById('bills-title'));
});

exportButton.addEventListener('click', handleExport);
importButton.addEventListener('click', () => importFile.click()); // opens the file picker
importFile.addEventListener('change', handleImportFile);

// ---------- Another tab saved something ----------
// Each open tab keeps its own copy of the data in memory and saves the WHOLE
// list. With two tabs open, adding an entry in one and then another entry in
// the other used to wipe out the first one (the second tab never knew about
// it). The browser fires "storage" in the other tabs when one tab saves, so
// we reload from storage and redraw. isAppStorageKey is in storage.js.
window.addEventListener('storage', (event) => {
  if (!isAppStorageKey(event.key)) return;
  // The wallet, prices and Finnhub key are practice.js's (its own listener
  // redraws them). The main page shows none of them, so don't redraw it.
  if (isPracticeStorageKey(event.key)) return;
  entries = loadEntries();
  goals = loadGoals();
  bills = loadBills();
  budgets = loadBudgets();
  settings = loadSettings();
  priceDismissed = loadPriceDismissed();
  // The goals were just reloaded, so the deposit Undo pointed at may be gone,
  // and it could take back an older one of the same amount. Drop the button.
  if (goalNotice !== null && goalNotice.added) goalNotice = null;
  // The wage and budget boxes are only refilled when their own data changed,
  // so typing there isn't replaced. (null = another tab cleared everything.)
  // render() below rebuilds the goal list, but renderGoals keeps what you
  // typed in an "Add money" box, and the cursor.
  if (event.key === WAGE_KEY || event.key === null) {
    hourlyWageCents = loadHourlyWageCents();
    renderWage();
  }
  if (event.key === BUDGETS_KEY || event.key === null) fillBudgetAmount();
  // Editing an entry the other tab deleted: close the sheet (its "close"
  // listener forgets the edit), instead of "saving" an entry that's gone.
  if (editingId !== null && !entries.some((entry) => entry.id === editingId)) closeSheet();
  render();
});

// ---------- A new day while the page is open ----------
// Nothing redraws the page by itself, so a tab left open on a phone showed
// yesterday's numbers. Check once a minute, and when you come back to the tab
// ("visibilitychange"), and redraw only if the date really changed.
function redrawIfNewDay() {
  if (todayISO() !== drawnDay) render();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') redrawIfNewDay();
});
setInterval(redrawIfNewDay, 60 * 1000);

// ---------- Start ----------
renderBudgetOptions();
fillBudgetAmount();
resetForm();
renderWage();
render();
