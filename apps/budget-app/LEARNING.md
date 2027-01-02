# LEARNING.md: Budget App (Pocket Budget)

My study notes. One section per task from PLAN.md, newest at the bottom.
Quiz answers are folded under "Answers": click to open them once you've tried.

---

## Decisions

Choices made when the task left something open (the simplest option each time):

- **App name: "Pocket Budget".** It's only in `index.html` (`<title>` and `<h1>`) and `README.md`, so it's easy to change.
- **Amounts people can type:** digits with at most one `.` or `,` and up to 2 decimals, plus any `$` and spaces (`12`, `12.5`, `12,50`, `$12`, `12 $`, `1 234,56`). `12,500` and `1,234.56` are refused with a friendly hint, because in Quebec `12,500` could mean 12.50 or 12 500. Refusing is safer than guessing wrong.
- **Biggest single amount: $1,000,000.** Anything bigger is almost surely a typo.
- **A category must be picked** before saving (no default), so nothing lands in the wrong category by accident. The form says "Pick a category, then tap Save." in calm teal, not red.
- **Income categories: Job, Gift, Other.** Expenses and income use the same form, with a "Money out / Money in" switch at the top.
- **Delete confirm is inside the page**, not the browser's `confirm()` pop-up: it looks the same on every phone and the safe button ("Keep it") gets the focus.
- **Below zero:** "Left this month" can show a negative number (it's honest), in the normal text colour with a kind sentence. If no income is logged yet, the sentence invites adding it instead.
- **"This month" means the calendar month of today's date**, in the person's local time. Older months are kept in storage; Phase 2 adds a way to see them.
- **Dates show as "Today", "Yesterday" or "Nov 3".** All dates in one list are from the same month, so the year isn't needed.
- **Chart (2.1): a doughnut, and the list stays.** When Chart.js loads, the doughnut sits above the "Where it went" list; the list is always there because it has the exact amounts and its coloured bars act as the chart's legend (so Chart.js's own legend is turned off). Offline, only the list shows, with a short calm note.
- **Chart.js version 4.4.9 from jsDelivr,** pinned to that exact version and checked with an `integrity` fingerprint. jsDelivr serves the exact files published on npm, so the fingerprint was computed from the official package.
- **Month switcher (2.2): Previous / Next buttons**, from the month of your oldest entry to this month (or to a later month if an entry was dated in the future, so it never gets lost). A "Back to this month" link appears when looking back. After saving an entry, the page shows that entry's month.
- **Comparison (2.2): a separate "Compared with last month" card**, one line per category that had spending in either month, plus an "All spending" line. Only facts ("$40 less than last month", "the same as last month"), all in the same calm colour. When looking back at October, it compares with September ("than in September"). If the month before had no spending, it says so instead of comparing with zero.
- **Hours of work (2.3): under one hour shows minutes** ("12 min of work"), one hour or more shows hours with one decimal ("1.5 h of work", "2 h of work"). Tiny amounts say "under 1 min". Only money out gets it (income isn't a cost). The wage box accepts the same formats as the amount box (`15,75`, `$15.75`), up to $1,000 an hour, and a "Clear" button removes it.
- **The wage is stored before taxes, as typed.** The app doesn't try to guess take-home pay; it's a rough "feel" for prices, not a payslip.
- **Import adds, it never replaces (2.4).** Entries from the file are added to the ones already here, matched by id; if the same id is already here, the one here is kept. Importing the same file twice changes nothing the second time, and nothing is ever deleted, so no confirm step is needed. The wage from the file is used only if none is set here.
- **Only our own backup files are accepted (2.4):** a JSON object with `"app": "pocket-budget"` and `"version": 1`. Anything else (broken JSON, another app's file, a bare list, a newer version) is refused with a calm message and nothing changes. Inside a good file, each entry is checked (whole positive cents up to $1,000,000, a real date, a category that exists for its type, a note of at most 80 characters) and the ones that don't fit are left out and counted. Files over 5 MB are refused before reading.
- **Savings goals (3.1): name (up to 40 characters), amount, and an optional "by" date** that must be today or later. Without a date, a goal is "whenever I get there". You can only add money (no "take out" button yet); to fix a typo, delete the goal and create it again. Putting more than the target in is allowed: the bar stays full and says "Reached!".
- **Adding money to a goal is not an expense (3.1).** It doesn't change "Money out" or "Left this month", because the money is still yours, just set aside. Each deposit is stored with its date (not only a total), so later tasks can tell what was added *this month*.
- **Backups are version 2 since 3.1** (they include goals). Version 1 files from Phase 2 still import: a missing part counts as empty. Goals merge like entries: by id, the one here wins, nothing is deleted.
- **Budgets (3.2): one monthly limit per expense category, the same for every month.** Budgets are optional; a category without one isn't shown in "Monthly plan". Changing a limit also changes how past months look, because we don't store a history of limits (simplest). Looking back at October shows October's spending against today's limits.
- **Going over a budget (3.2)** fills the bar in the category's usual calm colour and says "$12 more than planned. A plan is a guide, not a test." No red, no warning icon. "Remove" deletes a budget straight away without a confirm step: it's one number, quick to set again, and no history is lost.
- **Budgets in backups (3.2):** like the wage, a budget from the file is used only for a category that has none here.
- **"Remaining bills" (3.3) = the unspent part of the Bills budget, or what is still to pay on this month's bills in the Bills list, whichever is bigger (changed Dec 2026, see "Bills and bank import fixes").** With only a budget: if you set a Bills budget of $80 and have logged $30 of Bills, $50 is kept aside. No Bills budget and no bill due means nothing is kept aside for bills (the card doesn't nag about it). Bills spent past the budget count as 0 still to pay, never negative.
- **"Money planned for goals" (3.3):** only goals with a date have a monthly plan: what was still missing on the 1st of the month, shared equally over the months left (this month and the target month included), rounded up to the cent. Goals without a date, already reached, or whose date has passed plan nothing (a passed date gets a calm "No rush" line). For each goal, the bigger of "this month's plan" and "money added this month" is set aside, because money you already put in a goal is no longer in your pocket.
- **Days left include today (3.3):** on Nov 5 there are 26 days left, on the last day of the month 1. The per-day amount is rounded DOWN to the cent ($100 over 3 days = $33.33), so the app never promises a cent that isn't there.
- **Safe to spend is only shown for the current month (3.3),** since it's about the days left. When nothing extra is available (no income yet, more out than in, or everything set aside), the big number is hidden and a calm sentence explains why. It never shows a negative number. "Left this month" turned grey so this box is the one highlighted number.
- **Budget styles (3.4): "Simple" just tracks; "50/30/20" adds a split on top.** Per-category budgets work in both styles (Simple doesn't take them away). The switch sits at the top of "Monthly plan" and is remembered.
- **50/30/20 groups (3.4): Needs = Food, Transport, School, Bills. Wants = Fun, Other. Savings = money added to goals that month.** Food counts as a need because the app can't tell groceries from takeout, and eating isn't optional. Money that's simply left over isn't counted as savings until you put it in a goal, so the number means something you actually did.
- **50/30/20 math (3.4):** the guides are 50%, 30% and 20% of that month's money in, in whole cents. Needs and wants round down and savings gets the leftover cent, so the three always add up to exactly the money in. With no money in, the card asks you to add it instead of showing $0 guides. Above the guide is said plainly for needs and wants ("a bit above the $300 guide"), and cheered for savings ("Nice!").
- **Settings in backups (3.4):** settings always have a value (the defaults), so "what's here wins" means the file's settings are used only if the settings here were never changed from the defaults. Files without settings (version 1, or made before 3.4) change nothing.
- **Rollover (3.5): off by default, one switch for all budgets.** When on, what you didn't spend of a budget last month is added to the same budget this month (Fun $50, spent $30 in October: November's Fun is $70, with "Includes $20 not spent in October"). Only last month counts: it doesn't pile up over many months, so you can check every number by hand. Spending more than planned never makes next month smaller (no negative rollover). If last month has no entries at all, nothing rolls over: you probably weren't using the app yet, and a "free" doubled budget would be misleading.
- **Rollover doesn't change "safe to spend" (3.5).** Safe to spend counts only this month's money, and the rolled-over part of the Bills budget is last month's money, so "bills still to pay" keeps using the plain Bills budget. Otherwise turning rollover on would lower safe to spend, which would feel backwards.
- **Stock-price data source (4.0): Finnhub, each person's own free key (option A).** Chosen by Claude on 2026-12-04, because Amasten said to decide on the overnight run. The key is typed in the Practice tab, kept in localStorage, never in the code, never in backups. Switching to another option later only changes `prices.js`.
- **Without a key: 5 made-up sample prices (SPY, VTI, QQQ, AAPL, MSFT), always labelled "sample".** So the tab is usable on day one. They're round numbers on purpose so nobody mistakes them for real prices.
- **Whole shares only, no trading fees in the simulator (4.2).** Fractional shares need decimals in the share count, which makes every calculation harder to check by hand. Fees are explained in a lesson card instead.
- **Average cost for gains (4.2).** Selling some shares removes the same fraction of what you paid, so "paid $X each" doesn't change when you sell. It's how Canadian tax rules count it too (adjusted cost base).
- **The practice wallet is not in backups.** It's pretend money and easy to restart. The key is never in backups either (a test checks).

---

## Task 0.1: Project skeleton (2026-11-05)

### Plan
- Create the 7 files the app's CLAUDE.md lists.
- `index.html` shows the app name and an empty "This month" section, and loads the 3 scripts in order.
- `tests.js` gets a tiny test runner and one trivial test that prints "All tests passed".
- Add a GitHub Actions workflow that runs `node tests.js` on every push to this folder.

### What we built
The empty frame of the app. Opening `index.html` shows "Pocket Budget" and a "This month" box. Every file has one clear job, so later tasks know exactly where new code goes: page structure in HTML, looks in CSS, clicks in `app.js`, math in `logic.js`, saving in `storage.js`. `node tests.js` runs and prints "All tests passed". On GitHub, every push that changes this folder runs the tests automatically.

### New concepts

**How the browser loads the page.** When you open `index.html`, the browser reads it from top to bottom. The `<link rel="stylesheet">` in `<head>` tells it to fetch `style.css`. At the very end of `<body>`, three `<script src="...">` tags load the JavaScript files one after the other. They are at the bottom so the HTML elements already exist when the scripts look for them.

**Script order matters.** Plain scripts (not "modules") all share one global space: a function defined in `logic.js` can be called from `app.js`, but only if `logic.js` ran first. That's why the order is `logic.js`, then `storage.js` (it uses `isValidEntry` from logic), then `app.js` (it uses both).

**Why no modules (`import`/`export`).** Modern JavaScript has `<script type="module">` with `import`. But browsers refuse to load modules from `file://` (a file opened by double-click) for security reasons. Our page must work by double-clicking, so we use plain scripts.

**The `module.exports` trick.** Node (which runs `tests.js`) works differently: each file is private, and only what you put on `module.exports` can be `require`d by another file. The browser has no variable called `module` at all. So the end of `logic.js` says "if `module` exists, share these functions". In the browser that `if` is false and nothing happens; in Node it's true and the tests can use the functions.

**Pure functions.** A function that only uses its inputs to compute an output, and changes nothing else (no page, no storage). Given the same input it always gives the same answer, which makes it easy to test. That's the rule for `logic.js`.

**Continuous integration (GitHub Actions).** A small file in `.github/workflows/` tells GitHub: "every time someone pushes, start a fresh computer, copy the code, and run `node tests.js`". If a test fails, the commit gets a red X, so mistakes are caught even when you forget to run the tests yourself.

### Most important lines
```html
<script src="logic.js"></script>
<script src="storage.js"></script>
<script src="app.js"></script>
```
Loaded in this order because each file uses functions from the ones above it.

```js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parseAmountToCents, formatCents, /* ... */ };
}
```
`typeof module` gives the text `'undefined'` when no such variable exists, instead of crashing. That's why we check with `typeof` and not just `if (module)`, which would throw an error in the browser.

```js
const assert = require('assert');
assert.strictEqual(1 + 1, 2);
```
`assert.strictEqual(actual, expected)` does nothing if both are equal and throws an error if they're not. Our tiny `test()` function catches that error and prints FAIL.

### Files changed
- `index.html`, `style.css`, `app.js`, `logic.js`, `storage.js`, `tests.js`, `LEARNING.md`, `README.md`: created.
- `.github/workflows/budget-app.yml` (repo root): runs `node tests.js` on GitHub.

### Try it yourself
In `tests.js`, change `assert.strictEqual(1 + 1, 2)` to `3` and run `node tests.js`. Read the FAIL message, then put it back.

### Quiz
1. If you swapped the order so `app.js` loaded before `logic.js`, what would happen when the page opens?
2. Why can't `logic.js` just use `export function ...`?

<details><summary>Answers</summary>

1. `app.js` would call functions like `loadEntries` or `todayISO` that don't exist yet, so the browser would throw an error (visible in F12, Console) and the page wouldn't work.
2. `export` only works in modules, and browsers don't load modules from a file opened by double-click (`file://`). Our page must work that way, so we use a plain script plus the `module.exports` check for Node.
</details>

---

## Task 1.1: Add an expense (2026-11-05)

### Plan
- Form in `index.html`: big Amount box first (focused on load), 6 category buttons, optional note, date (defaults to today).
- `parseAmountToCents` in `logic.js` turns "12.5", "12,50", "$12" into whole cents, with tests.
- `todayISO` gives today's date in local time, with tests.
- `storage.js` saves and loads the list as JSON in localStorage.
- `app.js` reads the form on submit, checks it, saves, and clears the form for the next one.

### What we built
The form for logging an expense. The cursor starts in the Amount box, so you can type right away. You tap a category, optionally type a note, and press Save (or Enter). The amount is turned into cents (12,50 becomes 1250) and the entry is saved in the browser, so it's still there after a reload. If the amount doesn't make sense, a calm message explains what to type. After saving, the form empties and the cursor goes back to Amount, ready for the next one. Total: type, tap, tap, under 5 seconds.

### New concepts

**Money in cents.** Computers store decimal numbers in binary, and some (like 0.1) can't be stored exactly, the same way 1/3 can't be written exactly in decimal (0.333...). So `0.1 + 0.2` gives `0.30000000000000004`. Whole numbers are always exact, so we store $12.50 as `1250` and only add the dot when showing it.

**Why not `parseFloat(text) * 100`?** Because that does decimal math: `0.29 * 100` gives `28.999999999999996`. Instead, `parseAmountToCents` splits the text into the dollars part ("12") and the cents part ("5"), pads the cents to 2 digits ("50"), and does `12 * 100 + 50`: only whole numbers.

**Regular expressions (regex).** A tiny pattern language for checking text. `/^(\d*)(?:[.,](\d{0,2}))?$/` reads as: start of text (`^`), some digits (`\d*`, saved as group 1), then optionally (`(...)?`) a dot or comma (`[.,]`) followed by 0 to 2 digits (saved as group 2), then end of text (`$`). If the text doesn't fit, `match` returns `null`.

**localStorage.** A small storage space the browser keeps for each website (and for files you open locally). It survives reloads and closing the browser. It only stores text, and it's only on this device and this browser: clearing browser data erases it (Phase 2.4 adds export as a backup).

**JSON.** A way to write lists and objects as text. `JSON.stringify([{ amountCents: 1250 }])` gives the text `'[{"amountCents":1250}]'`, and `JSON.parse` turns that text back into a real list. That's how a list fits in localStorage.

**try / catch.** "Try this; if it throws an error, run the catch part instead of crashing." `JSON.parse` throws on broken text, and some private browsing modes block localStorage. `storage.js` catches both and falls back to an empty list.

**Forms and `submit`.** A `<form>` fires a `submit` event when you press Enter in a field or click a `type="submit"` button. By default the browser then reloads the page. `event.preventDefault()` stops that so our JavaScript handles it.

**Event listener.** A function you hand to the browser saying "call this when X happens". `form.addEventListener('submit', handleSubmit)` means "when the form is submitted, run `handleSubmit`". Until then, the code just waits.

**Local date vs UTC.** `new Date().toISOString()` gives the date in UTC (London time, roughly). At 9 pm in Montreal it's already tomorrow in UTC, so an evening coffee would be saved on the wrong day. `todayISO` builds the date from `getFullYear()`, `getMonth()` and `getDate()`, which use your local time.

**`type="text"` with `inputmode="decimal"`.** A `type="number"` box rejects "12,50" in some browsers. A text box accepts anything, and `inputmode="decimal"` still tells phones to show the number keyboard.

### Most important lines
```js
const match = cleaned.match(/^(\d*)(?:[.,](\d{0,2}))?$/);
const cents = Number(dollarsText || '0') * 100 + Number(centsText.padEnd(2, '0'));
```
`padEnd(2, '0')` turns "5" into "50", because "12,5" means 12 dollars and 50 cents, not 5 cents.

```js
const cleaned = text.replace(/[$\s]/g, '');
```
Removes every `$` and every space (`\s`, including the special non-breaking space French text often uses). The `g` means "all of them, not just the first".

```js
localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
```
Saves the whole list as one piece of text, under the name `budget-app.v1.entries`.

```js
const entry = { id: makeId(), ...fields, createdAt: Date.now() };
```
`...fields` ("spread") copies every property of `fields` into the new object. `createdAt` remembers the exact moment, to sort two entries on the same day.

### Files changed
- `index.html`: the form (type switch, amount, category box, note, date, Save).
- `logic.js`: categories, `parseAmountToCents`, `todayISO`, `isValidEntry`.
- `storage.js`: `loadEntries`, `saveEntries`.
- `app.js`: draws the category buttons, reads and checks the form, saves.
- `style.css`: form styles; the amount box is extra big.
- `tests.js`: 12 tests for amounts, dates, categories and entry checks.

### Try it yourself
In the browser, press F12, open the **Application** tab (Chrome) then **Local Storage**, and look at `budget-app.v1.entries` after adding an expense. Find your amount in cents.

### Quiz
1. What does `parseAmountToCents('7,5')` return, and why not 705?
2. Why is the amount box `type="text"` and not `type="number"`?

<details><summary>Answers</summary>

1. `750`. The part after the comma is padded to 2 digits ("5" becomes "50"), so it's 7 dollars and 50 cents. 705 would be 7.05.
2. Some browsers' number boxes refuse a comma as decimal separator, and Quebec users type "12,50". A text box accepts it, and `inputmode="decimal"` still shows the number keyboard on phones.
</details>

---

## Task 1.2: Show the list (2026-11-05)

### Plan
- `entriesInMonth`, `sortNewestFirst`, `formatCents`, `friendlyDate` (with `addDays`) and `monthLabel` in `logic.js`, all tested.
- A `render()` function in `app.js` that redraws the list from the data after every change.
- Each row shows icon, category, note, amount and "Today" / "Yesterday" / "Nov 3".
- A friendly message when the month is empty.

### What we built
Under the form, this month's entries appear newest first. Each row shows the category's little picture, its name, the note (cut with "..." if it's long), the amount and a friendly date. Two entries on the same day: the one added last is on top. When there's nothing yet this month, the list says "Nothing logged yet this month. Your first entry takes about 5 seconds." The heading shows the month name, like "November 2026".

### New concepts

**Rendering from data.** Instead of adding one row to the page when you save, `render()` empties the list and rebuilds it from the `entries` array every time. It sounds wasteful, but for a few hundred rows it's instant, and the page can never show something different from the data. This is the same idea React is built on.

**Creating elements.** `document.createElement('li')` makes a new, empty element in memory. You fill it (`textContent`, `className`), then attach it to the page with `appendChild` or `append`. Until it's attached, it's invisible.

**`textContent` vs `innerHTML`.** `textContent = note` shows the note exactly as typed. `innerHTML = note` would treat it as HTML, so a note like `<img src=x onerror=...>` could run code. That's called an XSS attack. Rule: anything the user typed goes in `textContent`.

**Sorting with a compare function.** `array.sort((a, b) => ...)` calls your function with two items; return a negative number if `a` goes first, positive if `b` goes first. Dates like "2026-11-05" can be compared as text because the biggest unit (year) comes first, just like dictionary order.

**Not changing the input (`[...entries]`).** `.sort()` rearranges the array it's called on. `[...entries]` makes a copy first, so sorting for display doesn't secretly reorder the saved data. Functions that don't change their inputs are much easier to reason about.

**`filter` and `map`.** `filter` keeps the items where your function returns `true` (here: entries of this month). `map` builds a new array by transforming each item. Both return a new array and leave the original alone.

### Most important lines
```js
return [...entries].sort((a, b) => {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return b.createdAt - a.createdAt;
});
```
Different days: the later date first. Same day: the bigger `createdAt` (added later) first.

```js
return todayISO(new Date(year, month - 1, day + days));
```
In `addDays`: JavaScript's `Date` fixes overflow by itself. Day 0 of November becomes October 31, so "yesterday" works across months and years.

```js
note.textContent = entry.note;
```
Safe: the note is always shown as plain text.

### Files changed
- `logic.js`: `formatCents`, `monthKey`, `monthLabel`, `addDays`, `friendlyDate`, `entriesInMonth`, `sortNewestFirst`.
- `app.js`: `render()` and `renderEntryList()`.
- `index.html`: the Entries section and empty message.
- `style.css`: entry rows (flexbox), long notes end with "...".
- `tests.js`: 6 new tests.

### Try it yourself
Add an expense with the note `<b>bold?</b>`. It shows the tags as text. Then in `app.js` change `note.textContent` to `note.innerHTML`, reload, and see the difference. Change it back!

### Quiz
1. Why can we compare dates like `'2026-11-05' < '2026-12-01'` as plain text, but not `'5/11/2026' < '1/12/2026'`?
2. Why does `sortNewestFirst` start with `[...entries]`?

<details><summary>Answers</summary>

1. Text is compared character by character from the left. In year-month-day, the most important part comes first, so text order equals date order. In day/month/year, "5" vs "1" compares days first, which gives the wrong answer.
2. `.sort()` changes the array it's called on. Copying first keeps the original list (the one we save) untouched.
</details>

---

## Task 1.3: Edit and delete (2026-11-05)

### Plan
- Each row becomes a button; tapping it fills the form with that entry ("Edit entry").
- `updateEntry` and `deleteEntry` in `logic.js` return new lists, with tests; `centsToInputValue` fills the amount box.
- While editing: "Save changes", "Cancel" and "Delete this entry".
- Delete has a second step ("Yes, delete" / "Keep it").

### What we built
Tap any entry and the form at the top switches to "Edit entry", filled with that entry's amount, category, note and date. The row being edited is highlighted. "Save changes" updates it, "Cancel" goes back to adding. "Delete this entry" doesn't delete right away: it asks "Delete this entry for good?" with "Yes, delete" and "Keep it", and the safe button gets the focus. The same form is used for adding and editing, so there's only one place to maintain.

### New concepts

**Ids.** To edit "this exact entry", each entry needs a name nobody else has. `makeId()` combines the current time with random letters. Rows carry it in `data-id="..."`, so a click tells us which entry was tapped.

**`data-` attributes and `dataset`.** Any HTML attribute starting with `data-` is yours to store small info in. `button.dataset.id = 'abc'` writes `data-id="abc"`, and `button.dataset.id` reads it back.

**Event delegation.** Instead of one click listener per row (which we'd have to re-add after every redraw), there's one listener on the whole list. When you click, the event "bubbles up" from the row to the list, and `event.target.closest('.entry')` finds which row it came from.

**State.** The app remembers a few things while the page is open: `editingId` (which entry is being edited, or `null` when adding), `selectedCategory`, `currentType`. The form looks at `editingId` to decide whether Save means "add" or "update".

**Immutable updates.** `updateEntry` doesn't change the old entry; it builds a new list where one entry is replaced by a copy with the changes (`{ ...entry, ...changes }`). Later properties win, so the changes overwrite the old values. We put `id: entry.id` last so the id can never be changed by mistake.

**Two-step delete.** Undo is hard; a confirm step is easy. The "Keep it" button gets the focus, so pressing Enter by reflex is safe.

### Most important lines
```js
entryList.addEventListener('click', (event) => {
  const button = event.target.closest('.entry');
  if (button) startEditing(button.dataset.id);
});
```
One listener for every row, even rows drawn later. `closest` walks up from what was clicked (maybe the amount text) to the row's button.

```js
return entries.map((entry) => (entry.id === id ? { ...entry, ...changes, id: entry.id } : entry));
```
Every entry stays the same except the one with the matching id, which gets a changed copy.

```js
return entries.filter((entry) => entry.id !== id);
```
Delete = "keep every entry whose id is NOT this one".

### Files changed
- `logic.js`: `centsToInputValue`, `updateEntry`, `deleteEntry`.
- `app.js`: `startEditing`, Save-as-update, Cancel, delete with confirm.
- `index.html`: Cancel button and delete area.
- `style.css`: highlighted row, delete confirm box.
- `tests.js`: 3 new tests (including a round trip: cents to box text and back).

### Try it yourself
Edit an expense and switch it to "Money in". Notice the category is cleared (Food isn't an income category). Find the line in `setType` that does that.

### Quiz
1. Why is there one click listener on the list instead of one on each row?
2. In `{ ...entry, ...changes, id: entry.id }`, what would go wrong if `id: entry.id` came first?

<details><summary>Answers</summary>

1. The rows are destroyed and redrawn after every change. Listeners on rows would disappear with them. The list itself stays, so its listener keeps working for every new row.
2. `...changes` comes after and would overwrite it, so a change containing an `id` could change the entry's id. Last one wins.
</details>

---

## Task 1.4: Income (2026-11-05)

### Plan
- A "Money out / Money in" switch at the top of the form; income categories are Job, Gift, Other.
- `monthTotals` in `logic.js` adds up money in, money out and what's left, with tests.
- Three numbers at the top: "Money in", "Money out", "Left this month".
- Below zero: same colour, kind sentence, no red.

### What we built
The form now has a two-part switch: "Money out" (expenses) and "Money in" (job pay, gifts, other). The category buttons change to match. At the top of the page, "Money in" (green), "Money out" and the big "Left this month" number update instantly after each entry. If more went out than came in, the number is shown honestly but calmly, with a kind sentence. If you haven't logged any income yet, it suggests adding it so the "left" number makes sense. Income rows in the list show "+$200.00" in green.

### New concepts

**One shape for both kinds.** Income and expenses are the same kind of object, just with `type: 'income'` or `type: 'expense'`. The list, editing, deleting and storage all work for both without extra code. Only the totals look at `type`.

**`aria-pressed`.** An attribute that tells screen readers "this button is a switch, and it's on (true) or off (false)". We also use it in CSS (`[aria-pressed="true"]`) to style the selected button, so the look and the accessibility info can never disagree.

**Accumulating with a loop.** `monthTotals` starts two counters at 0, then goes through each entry and adds its cents to the right counter. Because everything is whole cents, the totals are exact.

**Tone as a feature.** The app's CLAUDE.md says no guilt. In code that means: no red, no "over budget!", and a negative number is a fact with a kind sentence, not an alarm.

### Most important lines
```js
for (const entry of entries) {
  if (entry.type === 'income') inCents += entry.amountCents;
  else outCents += entry.amountCents;
}
return { inCents, outCents, leftCents: inCents - outCents };
```
`{ inCents, outCents }` is shorthand for `{ inCents: inCents, outCents: outCents }`.

```js
if (!categoriesFor(type).includes(selectedCategory)) selectedCategory = null;
```
Switching to Money in forgets "Food", since it isn't an income category.

### Files changed
- `logic.js`: `INCOME_CATEGORIES`, `categoriesFor`, `monthTotals`.
- `app.js`: the switch (`setType`), `renderSummary`, "+" and green for income rows.
- `index.html`: the switch and the 3 summary numbers.
- `style.css`: switch and summary styles.
- `tests.js`: 4 tests for totals (normal, empty, below zero, exact cents).

### Try it yourself
Add a "Scholarship" income category: one word in `INCOME_CATEGORIES` and an icon in `CATEGORY_ICONS`. Update the `categoriesFor` test so it still passes.

### Quiz
1. Why didn't the list, edit and delete code need to change to support income?
2. Money in $10.00, Money out $10.30. What does `monthTotals` return for `leftCents`?

<details><summary>Answers</summary>

1. Income entries have the exact same shape as expenses; only `type` differs. The list, edit and delete code doesn't care about `type`.
2. `-30` (minus 30 cents), shown as "-$0.30".
</details>

---

## Task 1.5: Totals per category (2026-11-05)

### Plan
- `totalsByCategory` in `logic.js`: expenses only, one row per category, biggest first, ties in button order, with tests.
- Each row also gets a `percent` (share of all spending) to draw a thin bar.
- A "Where it went" section in the page, with an empty message.

### What we built
A "Where it went" list: each category you spent on this month, with its total, biggest first, and a soft teal bar showing its share of all your spending. Categories with nothing spent don't appear. Income is ignored here, because it isn't spending. When nothing was spent yet, it says so kindly.

### New concepts

**Grouping with an object.** To add up per category, we use an object as a set of labelled boxes: `sums['Food']`. `(sums[category] || 0) + amount` means "what's in the box, or 0 if the box doesn't exist yet, plus this amount".

**`Object.keys`.** Gives the list of box names in an object (`['Food', 'Fun']`), so we can turn the object into an array and sort it.

**Tie-breaking.** If Food and Fun are both $7, plain sorting could put them in any order, and the list might jump around between reloads. A second rule (the category's position in the button list) makes the order predictable, and tests can check it.

**`continue`.** Inside a loop, `continue` means "skip the rest for this item and go to the next one". We use it to skip income.

### Most important lines
```js
sums[entry.category] = (sums[entry.category] || 0) + entry.amountCents;
```
Adds this entry to its category's box, creating the box the first time.

```js
percent: Math.round((sums[category] * 100) / totalOut),
```
Multiply first, then divide, then round to a whole percent. Used only for the bar's width (`bar.style.width = row.percent + '%'`).

### Files changed
- `logic.js`: `totalsByCategory`, `categoryOrder`.
- `app.js`: `renderCategoryTotals`.
- `index.html`: "Where it went" section.
- `style.css`: rows as a 2-column grid with the bar underneath.
- `tests.js`: 4 tests (sorting, income ignored, ties, empty).

### Try it yourself
Make each row also show the percent as text ("42%") after the amount. You only need `app.js`: the number is already in `row.percent`.

### Quiz
1. Why does `totalsByCategory` ignore entries with `type: 'income'`?
2. What does `(sums['Food'] || 0)` give the very first time we see a Food expense?

<details><summary>Answers</summary>

1. The list answers "where did my money go". Income isn't spending, and an income "Other" would otherwise be mixed with expense "Other".
2. `0`. `sums['Food']` is `undefined` at first, and `undefined || 0` gives `0`.
</details>

---

## Task 1.6: Phone-friendly layout (2026-11-05)

### Plan
- Viewport meta tag so phones use their real width.
- One centred column (`max-width` + `margin: auto`) with 16px side gutters.
- Every button and box at least 48px tall; inputs at 16px text so iPhones don't zoom.
- Grids for the summary and the 3-per-row category buttons; flexbox for entry rows.
- Checked in Chromium at 360px wide: no sideways scrolling, nothing smaller than 44px to tap.

### What we built
The page is comfortable with one thumb. Everything is one column, buttons are big, the amount box is huge, categories are 2 tidy rows of 3, and nothing scrolls sideways even on a small 360px phone. On a laptop, the same column stays centred and stops at a readable width, with a bit more space around it. No separate "mobile version": one layout that stretches.

### New concepts (the CSS used)

**Viewport meta tag.** `<meta name="viewport" content="width=device-width, initial-scale=1">`. Without it, phones pretend the screen is about 980px wide and zoom out, so everything looks tiny. With it, 1 CSS pixel matches the phone's real width.

**Phone first + `@media`.** The normal rules are written for a narrow screen. `@media (min-width: 40rem) { ... }` adds rules only when the window is at least 40rem (640px) wide. Starting small and adding is simpler than starting big and undoing.

**`rem`.** A size relative to the browser's base font size (usually 16px, so 1rem = 16px). If someone sets bigger text in their browser, everything in `rem` grows with it.

**One centred column: `max-width` + `margin: 0 auto`.** `max-width: 34rem` means "never wider than 34rem, but narrower is fine". `margin: 0 auto` splits the leftover space equally left and right, which centres it. `padding: 0 16px` keeps text off the screen edges.

**`box-sizing: border-box`.** By default, `width: 100%` plus padding is wider than 100% and overflows sideways. `border-box` makes the width include padding and border. Almost every site sets it for everything (`*`).

**Tap targets: `min-height: 48px`.** Fingers are much less precise than a mouse. Google and Apple recommend about 44 to 48px for anything you tap. We store it once in `--tap` and use it everywhere.

**Inputs at 16px.** On iPhone, tapping a field whose text is under 16px makes the page zoom in, and it stays zoomed. `font-size: 1rem` avoids that.

**CSS grid.** `display: grid; grid-template-columns: repeat(3, 1fr)` makes 3 equal columns; children fill them left to right, row by row. `1fr` means "one share of the free space". `grid-column: 1 / -1` makes an item stretch from the first column line to the last (used for "Left this month" and the category bars).

**Flexbox.** `display: flex` puts children in a row. In an entry row: icon, then the middle part with `flex: 1` (takes all leftover space), then amount and date on the right. `flex-direction: column` stacks children instead (label above number). `min-width: 0` lets the middle part shrink so long notes get "..." (`text-overflow: ellipsis`) instead of pushing the amount off screen.

**CSS variables.** `--accent: #2f6f6a;` in `:root`, then `color: var(--accent)`. Change one line and every use changes. All colours live there, and there's no red.

**`tabular-nums`.** Makes every digit the same width, so amounts in a list line up neatly.

### Most important lines
```css
.app-header,
main {
  max-width: 34rem;
  margin: 0 auto;
  padding: 0 16px;
}
```
The whole one-column layout in three lines.

```css
.category-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
```
6 categories become 2 rows of 3 equal buttons, on any width.

```css
[hidden] {
  display: none !important;
}
```
The `hidden` attribute normally hides things, but a rule like `display: flex` would beat it and show them again. This makes `hidden` always win. `!important` is usually a bad sign; this is one of the few accepted uses.

### Files changed
- `style.css`: the full phone-first layout described above.
- `index.html`: viewport meta tag (already there since 0.1, explained now).

### Try it yourself
In Chrome, press F12 and click the phone icon (device toolbar). Try "iPhone SE" (375px) and drag the width to 320px. Find the first thing that breaks, and fix it with one CSS rule.

### Quiz
1. What does `margin: 0 auto` do to a box that has a `max-width`?
2. Why is the font size of every input at least 16px?

<details><summary>Answers</summary>

1. It sets the top and bottom margin to 0 and splits the leftover horizontal space equally on the left and right, so the box is centred.
2. On iPhone, tapping a field with text smaller than 16px zooms the page in automatically, which is annoying. 16px avoids it.
</details>

---

## Task 2.1: Category chart (2026-11-05)

### Plan
- Load Chart.js 4.4.9 from the jsDelivr CDN with a plain `<script>` tag, pinned version plus an `integrity` fingerprint.
- `logic.js`: one calm colour per category, `chartSlices` (names, cents, colours in the same order) and `chartDescription` (a sentence for screen readers), with tests.
- `app.js`: `renderChart` creates the doughnut once, then only updates its data.
- If `typeof Chart === 'undefined'` (no internet), hide the chart, keep the list and show a short note.
- The list bars get the same colours as the slices, so the list is the legend.

### What we built
"Where it went" now starts with a doughnut chart: one slice per category, sized by how much went there this month. Hovering (or tapping) a slice shows its amount, like "$25.00". Each category always has the same colour, and the bars in the list below use those colours too, so you can match slice and line at a glance. The chart comes from Chart.js, a free library downloaded from the internet when the page opens. If there's no internet, the page works exactly as before: the list shows, with a small note saying the chart needs a connection. Nothing breaks and no error pops up.

### New concepts

**Library.** Code someone else wrote, tested and shared, so you don't write it yourself. Drawing a nice doughnut chart by hand (angles, arcs, hover detection, resizing) would take days; Chart.js does it in one `new Chart(...)` call. The trade-off: the page now depends on outside code, so we pin the version and keep the page working without it. This is the app's first dependency (allowed by the app's CLAUDE.md for phase 2).

**CDN (Content Delivery Network).** A big network of servers around the world that hosts popular files (like Chart.js) and sends them from the server closest to you, fast. Instead of copying `chart.umd.js` into our folder, `<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.9/...">` tells the browser to download it from jsDelivr. jsDelivr copies files straight from npm, the place where JavaScript libraries are published. Because it's on the internet, it needs a connection the first time (browsers usually keep a copy afterwards).

**Pinning a version.** `chart.js@4.4.9` means "exactly 4.4.9, forever". Writing `chart.js@4` would give you whatever 4.x is newest, which could change how the chart looks or even break it one day without you touching anything.

**`integrity` (Subresource Integrity, SRI).** A fingerprint (a hash) of the exact file we expect. The browser computes the fingerprint of what the CDN sends and refuses to run it if it doesn't match. So even if the CDN were hacked, strangers' code couldn't run on your page. It needs `crossorigin="anonymous"`, which asks the CDN for the file in a way the browser is allowed to inspect.

**`typeof Chart`.** When Chart.js loads, it creates a global variable called `Chart`. If the download failed, that variable doesn't exist. Writing just `Chart` would then crash with "Chart is not defined", but `typeof Chart` safely gives the text `'undefined'`. Same trick as the `typeof module` check in `logic.js`.

**Canvas.** `<canvas>` is a blank drawing surface in HTML. Chart.js draws the doughnut on it pixel by pixel. A canvas is just a picture for screen readers, so we add `role="img"` and an `aria-label` with a sentence describing it.

**Create once, update after.** `new Chart(...)` attaches a chart to the canvas. If we did that on every redraw, charts would pile up on the same canvas. So we keep it in `categoryChart`, and later just change `categoryChart.data` and call `categoryChart.update()`, which also animates the change.

**Callbacks in settings.** `tooltip.callbacks.label` is a function we give Chart.js; it calls it whenever it shows a tooltip. We use it to turn the raw number `2500` into `$25.00`, so the chart keeps cents like the rest of the app.

### Most important lines
```html
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.9/dist/chart.umd.js"
        integrity="sha384-4W8gMhOY..." crossorigin="anonymous"></script>
```
Loaded before `logic.js`, so `Chart` exists by the time `app.js` runs. If it fails, the browser just moves on to the next script.

```js
const chartLoaded = typeof Chart !== 'undefined';
chartOffline.hidden = chartLoaded || !hasSpending;
chartBox.hidden = !chartLoaded || !hasSpending;
```
The whole offline fallback: show the chart only if the library loaded and there's something to draw; show the note only if the library is missing and there's something to draw.

```js
colors: rows.map((row) => CATEGORY_COLORS[row.category] || FALLBACK_COLOR),
```
`.map` builds a new list with one colour per row, in the same order as the names and amounts. That "same order" is how Chart.js knows which colour goes with which slice.

```css
.chart-box { position: relative; height: 220px; }
```
With `maintainAspectRatio: false`, Chart.js fills its parent box. The box needs a height and `position: relative`, or the chart can grow forever.

### Files changed
- `index.html`: the Chart.js `<script>` tag, the chart box (`<canvas>`) and the offline note in "Where it went".
- `logic.js`: `CATEGORY_COLORS`, `chartSlices`, `chartDescription`.
- `app.js`: `renderChart` (create once, update after, offline fallback); list bars use the category colour.
- `style.css`: `.chart-box`, `.chart-offline`.
- `tests.js`: 4 tests (every category has a colour, slices line up, empty and unknown category, description sentence).

### Try it yourself
Change `type: 'doughnut'` to `type: 'pie'` in `app.js` and reload. Then try `'bar'` (you'll notice a bar chart wants different settings, like no `cutout`). Put `'doughnut'` back. Bonus: open F12, Network, tick "Offline", reload, and see the fallback.

### Quiz
1. Why do we check `typeof Chart !== 'undefined'` instead of `if (Chart)`?
2. What would happen if the CDN sent a different file than the one we pinned?

<details><summary>Answers</summary>

1. If Chart.js didn't load, the variable `Chart` doesn't exist, and `if (Chart)` would crash with "Chart is not defined", stopping the rest of `app.js`. `typeof` never crashes: it just gives `'undefined'`.
2. The fingerprint in `integrity` wouldn't match, so the browser would refuse to run it. `Chart` would stay undefined and the page would show the list, like when offline.
</details>

---

## Task 2.2: Month switcher (2026-11-05)

### Plan
- One `viewedMonth` variable in `app.js` decides which month the whole page shows (summary, chart, list, entries).
- `logic.js`: `shiftMonth` (move by N months), `monthRange` and `clampMonth` (how far the buttons can go), with tests.
- `logic.js`: `compareCategories` (both months side by side per category), `comparisonText` ("$40 less than last month"), `previousMonthName`, `formatCentsShort`, with tests.
- `index.html`: Previous / Next buttons, a "Back to this month" link, and a "Compared with last month" card.
- After saving, jump to the saved entry's month so you always see it.

### What we built
The top card now has "Previous" and "Next" buttons. Press Previous to look at October: the totals, the chart, "Where it went" and the list of entries all switch to October, and the title says "Looking back". A "Back to this month" link brings you home. The buttons fade out when there's nothing further to see. A new card, "Compared with last month", says for each category how this month compares with the one before, like "Food: $40 less than last month", with "All spending" on top. The sentences are plain facts in calm colours: no red, no "over budget", no judging.

### New concepts

**One piece of state drives the whole page.** `viewedMonth` holds a text like `"2026-10"`. Every button just changes that one variable and calls `render()`, which redraws everything for that month. That's the same "redraw it all from the data" idea from task 1.2: the buttons don't need to know about the list, the chart or the totals.

**Month keys as text.** `"2026-09" < "2026-11"` is true when comparing text, because both have the same shape (4-digit year, dash, 2-digit month) and text is compared character by character. That's why we always pad months to 2 digits: `"2026-9"` would sort after `"2026-11"`.

**Date overflow to move months.** `new Date(2026, -1, 1)` means "month -1 of 2026", which JavaScript turns into December 2025. So `shiftMonth` never needs special cases for January or December: the `Date` does the carrying, like carrying a 1 in addition.

**`disabled`.** A button with `disabled = true` ignores clicks and taps, and the CSS `button:disabled` rule fades it. Better than a button that does nothing when you press it.

**`Set`.** A list that keeps each value only once. `new Set([...Object.keys(now), ...Object.keys(before)])` gives every category from both months, with no duplicates (Food appears once even if both months had Food). `[...set]` turns it back into a normal array.

**Neutral wording on purpose.** The app's job is to show what happened, not to judge it. "$12.50 more than last month" is information; "Overspent!" in red is guilt. Same colour for "more" and "less".

### Most important lines
```js
function shiftMonth(key, delta) {
  const date = new Date(year, monthIndex + delta, 1);
  return date.getFullYear() + '-' + twoDigits(date.getMonth() + 1);
}
```
Day 1 on purpose: moving "January 31" by one month would land on "March 3" (February has no 31st). The 1st exists in every month.

```js
viewedMonth = clampMonth(viewedMonth, range);
```
At the start of `render()`. If you delete the only entry of an old month, that month leaves the range, and this pulls the view back inside it.

```js
return { category, cents, previousCents, diffCents: cents - previousCents };
```
`diffCents` below zero means you spent less this month. `comparisonText` turns it into words with `Math.abs` (the size of the difference, without the minus sign).

### Files changed
- `index.html`: Previous / Next buttons, "Back to this month", `left-label`, the "Compared with" card.
- `logic.js`: `shiftMonth`, `monthRange`, `clampMonth`, `previousMonthName`, `formatCentsShort`, `compareCategories`, `comparisonText`.
- `app.js`: `viewedMonth`, `renderMonthSwitcher`, `renderComparison`, `makeCompareRow`, `showMonth`; summary, totals and list now show the viewed month with matching wording.
- `style.css`: switcher, disabled buttons, comparison rows.
- `tests.js`: 8 tests (month shifting across years, range, clamp, names, short money, comparison with new and missing categories, sentences).

### Try it yourself
Add a line under each comparison row showing both amounts, like "$60 now, $100 in October". Everything you need is already in each row (`row.cents`, `row.previousCents`) and `formatCentsShort`.

### Quiz
1. Why does `shiftMonth` use day 1 instead of today's day?
2. What does `comparisonText(-4000, 'last month')` return, and where does the minus sign go?

<details><summary>Answers</summary>

1. Not every month has every day. Moving the 31st into February would overflow into March. Every month has a day 1, so moving the 1st is always safe.
2. `'$40 less than last month'`. The minus sign decides the word ("less" instead of "more"), then `Math.abs(-4000)` gives `4000` for the amount, which `formatCentsShort` shows as `$40`.
</details>

---

## Task 2.3: Hours of work (2026-11-05)

### Plan
- `logic.js`: `isValidHourlyWage` and `workTimeText(amountCents, wageCents)` ("12 min", "1.5 h"), integer math only, with tests.
- `storage.js`: `loadHourlyWageCents` / `saveHourlyWageCents`, the wage stored in cents per hour under its own key.
- `index.html`: a "Settings" card with an optional "Hourly wage" box, Save and Clear.
- `app.js`: each expense in the list gets a small "1.5 h of work" line when a wage is set.

### What we built
A "Settings" card at the bottom where you can type your pay per hour, like `15.75`. Once saved, every expense in the list shows how long you'd have to work to pay for it: a $30 dinner at $20 an hour shows "1.5 h of work", a $4 bus ticket "12 min of work". It's a way to feel what things cost without any judgement. The wage is saved in this browser, in cents per hour (1575), like every other amount. "Clear" removes it and the lines disappear. Leaving it empty changes nothing.

### New concepts

**Settings vs data.** Entries are your history; a setting is a preference that changes how the history is shown. We store the wage under its own localStorage key (`budget-app.v1.hourlyWageCents`), so it can be changed or cleared without touching the entries.

**Cents per hour.** $15.75 an hour is stored as `1575`. The same rule as amounts: whole numbers only, so no `0.1 + 0.2` surprises. We even reuse `parseAmountToCents` to read the box.

**Integer math for a ratio.** Hours = amount / wage. `3000 / 2000 = 1.5` is fine, but many divisions give long decimals (`10000 / 1575 = 6.349206...`). We want one decimal, so we compute tenths of an hour: `Math.round(10000 * 10 / 1575) = 63`, then split it into `6` and `3` and write "6.3". No decimal number is ever stored or added up.

**Integer division and remainder.** `Math.floor(63 / 10)` gives `6` (how many whole tens) and `63 % 10` gives `3` (what's left). `%` is the "remainder" operator, the same one used in `formatCents` to get the cents.

**`localStorage.removeItem`.** Deletes one key completely. Used by "Clear", so "no wage" is truly nothing, not a `0` that could be mistaken for a wage.

**Checking again when loading.** `loadHourlyWageCents` runs `isValidHourlyWage` on what it reads. If someone edited localStorage by hand to `"hello"` or `-5`, the app treats it as "no wage" instead of showing "NaN h of work".

### Most important lines
```js
const minutes = Math.round((amountCents * 60) / wageCents);
if (minutes < 60) return minutes + ' min';
```
Cents divided by cents per hour gives hours; times 60 gives minutes. Multiply first, then divide, then round, so the answer is a whole number.

```js
const tenths = Math.round((amountCents * 10) / wageCents); // 15 means 1.5 h
return wholeHours.toLocaleString('en-US') + (tenth === 0 ? '' : '.' + tenth) + ' h';
```
`(condition ? a : b)` is a short if/else: when the tenth is 0 we write "2 h" instead of "2.0 h".

```js
const workText = entry.type === 'expense' ? workTimeText(entry.amountCents, hourlyWageCents) : '';
```
Only money out gets a work time, and `workTimeText` returns `''` when no wage is set, so one check (`workText !== ''`) covers both cases.

### Files changed
- `index.html`: the "Settings" card (wage box, Save, Clear).
- `logic.js`: `MAX_HOURLY_WAGE_CENTS`, `isValidHourlyWage`, `workTimeText`.
- `storage.js`: `loadHourlyWageCents`, `saveHourlyWageCents`.
- `app.js`: `hourlyWageCents`, `renderWage`, `setWage`, the wage form listeners, the "of work" line in the list.
- `style.css`: `.entry-work`, `.hint`.
- `tests.js`: 4 tests (valid wages, hours with one decimal, minutes for small amounts, no wage).

### Try it yourself
Show the hours of work for the whole month next to "Money out" (for example "$34.00, about 1.7 h of work"). You only need `app.js`: `workTimeText(totals.outCents, hourlyWageCents)` in `renderSummary`.

### Quiz
1. With a wage of $16 an hour, what does a $4 expense show, and how is it computed?
2. Why does the wage use its own localStorage key instead of being saved inside the entries list?

<details><summary>Answers</summary>

1. "15 min of work". `Math.round(400 * 60 / 1600) = 15` minutes, which is under 60, so it's shown in minutes.
2. It's a setting, not an entry. Keeping it separate means `isValidEntry` and the totals never have to skip a strange "wage" item, and clearing the wage can't touch your history.
</details>

---

## Task 2.4: Export and import (2026-11-05)

### Plan
- `logic.js`: `buildBackup` (the file's content), `backupFileName`, `parseBackup` (checks a file and never throws), `cleanImportedEntry`, `isRealDate`, `mergeEntries` (adds, never deletes), `importSummary`, all tested.
- `app.js`: "Export backup" turns the data into a JSON file and downloads it; "Import backup" opens a file picker, reads the file and asks `logic.js` what to do.
- `index.html`: a "Backup" card with both buttons, a hidden file input and a message line.
- Checked in Chromium: export, then import into a fresh browser, gives back exactly the same entries and wage.

### What we built
A "Backup" card at the bottom. "Export backup" downloads a file like `pocket-budget-backup-2026-11-05.json` with all your entries (every month) and your hourly wage. If the browser is ever cleared, or you switch to a new phone or laptop, "Import backup" loads that file back. Importing adds the entries from the file to what's already here and never deletes anything, so it's always safe to try. If you pick the wrong file (a photo, another app's file, a broken file), it calmly says it isn't a Pocket Budget backup and changes nothing. If a few entries inside a backup look wrong, it keeps the good ones and tells you how many were left out.

### New concepts

**Export and import.** Export = copy your data out of the app into a file you own. Import = read such a file back in. localStorage can be erased by "clear browsing data", so a file is your safety net.

**JSON file.** The same JSON text we already save in localStorage, written into a file. `JSON.stringify(backup, null, 2)` adds line breaks and 2-space indents, so you can open the file in any text editor and read it. Amounts stay whole cents (`1250`), so nothing gets rounded on the way out or in.

**Blob and object URL.** A `Blob` is a chunk of data in the page's memory (here: our text). `URL.createObjectURL(blob)` gives it a temporary address like `blob:null/3f2a...`. A link `<a href="that address" download="name.json">`, clicked by code, makes the browser save it as a file. `URL.revokeObjectURL` frees the memory afterwards. No server needed, so it works from `file://`.

**File input.** `<input type="file">` opens the system's file picker. We hide it (it looks different in every browser) and our nice button calls `importFile.click()` to open it. When a file is chosen, it fires a `change` event, and `importFile.files[0]` is the chosen file.

**`async` / `await`.** Reading a file takes a moment. `file.text()` gives a Promise: "I'll have the text soon". `await file.text()` waits for it without freezing the page; it's only allowed inside a function marked `async`. If reading fails, the error lands in our `try / catch`, like a normal error.

**Never trust a file.** A file can come from anywhere: another app, a hand-edited backup, a mistake. So `parseBackup` checks everything: is it valid JSON, is it our app (`"app": "pocket-budget"`), is it a version we understand, is `entries` a list, and then each entry one by one. It returns an answer instead of throwing, so the page can always show a calm message.

**Copy only what you know.** `cleanImportedEntry` builds a brand-new object with exactly our 7 fields. Any extra field in the file (`isAdmin: true`, a giant blob of text) is simply not copied. That's safer than spreading the whole object with `...raw`.

**A version number in the file.** `"version": 1` is a promise about the file's shape. If a future Pocket Budget changes the shape, it will write `"version": 2`, and this version knows to refuse it instead of misreading it.

**Merging by id.** Every entry has a unique id. `mergeEntries` puts the ids already here in a `Set`, then keeps only the file's entries whose id isn't in it. That's why importing twice doesn't double your entries.

### Most important lines
```js
const url = URL.createObjectURL(blob);
link.href = url;
link.download = backupFileName(todayISO());
link.click();
```
The whole download: give the data an address, point a link at it, tell the browser to save rather than open it (`download`), and click it from code.

```js
const isObject = typeof data === 'object' && data !== null && !Array.isArray(data);
if (!isObject || data.app !== BACKUP_APP) { return { ok: false, message: ... }; }
```
`typeof null` and `typeof []` are both `'object'` in JavaScript (a famous oddity), so we rule them out by hand before reading `data.app`.

```js
if (!isRealDate(raw.date)) return null;
```
`"2026-02-30"` passes the shape check, but `new Date` would quietly turn it into March 2. `isRealDate` sends the date through `addDays(date, 0)` and checks that the same text comes back.

```js
const newOnes = importedEntries.filter((entry) => !idsHere.has(entry.id));
```
Keep only entries we don't already have. Checking a `Set` is instant, even with thousands of ids.

### Files changed
- `index.html`: "Backup" card (Export backup, Import backup, hidden file input, message).
- `logic.js`: `BACKUP_APP`, `BACKUP_VERSION`, `MAX_BACKUP_BYTES`, `buildBackup`, `backupFileName`, `isRealDate`, `cleanImportedEntry`, `parseBackup`, `mergeEntries`, `importSummary`.
- `app.js`: `handleExport`, `handleImportFile` and their listeners.
- `tests.js`: 10 tests (file content, export-then-import round trip, broken and foreign files, versions, bad entries counted, extra fields dropped, bad wage ignored, real dates, merging, messages).

### Try it yourself
Export a backup, open the `.json` file in a text editor, and change one `amountCents` to `12.5`. Import it into the app (in a private window, so it starts empty). Read the message: which entry was left out, and which test in `tests.js` checks exactly that?

### Quiz
1. Why does importing a backup twice not give you every entry twice?
2. Why do we check `Array.isArray(data)` when `typeof data === 'object'` already passed?

<details><summary>Answers</summary>

1. `mergeEntries` matches entries by id. The second time, every id from the file is already here, so nothing is added ("No new entries to add. 3 were already here.").
2. In JavaScript, `typeof []` is `'object'` too. A bare list isn't our backup format (it has no `app` or `version`), so we refuse it explicitly.
</details>

---

## Task 3.1: Savings goals (2026-11-05)

### Plan
- `logic.js`: what a goal looks like, `validateGoalInput` (checks the "New goal" form), `goalSavedCents`, `goalPercent`, `addDeposit`, `deleteGoal`, `cleanGoal` (checks a goal from storage or a file), `formatLongDate`.
- `storage.js`: `loadGoals` / `saveGoals` under their own key.
- `index.html` + `style.css`: a "Savings goals" card with the list, progress bars and a "New goal" form.
- `app.js`: create a goal, "Add money", delete with a confirm step.
- Backup goes to version 2 and includes goals; version 1 files still work. Tests for all the logic.

### What we built
A "Savings goals" card. Type a name ("New bike"), an amount ($300) and, if you want, a date to reach it by, then tap **Create goal**. Each goal shows "$120.00 of $300.00", a teal progress bar and "40% · by Mar 31, 2027". Type an amount in its little box and tap **Add money** whenever you put money aside. When the goal is reached, the bar is full and it says "Reached! Nice work." **Delete goal** asks first, like entries do. Goals are saved in the browser and are part of the backup file, so Export / Import keeps them too. Old backup files (made before goals existed) still import fine.

### New concepts

**A list inside an object.** A goal holds `deposits: [{ amountCents, date }, ...]`, a list of every time you added money. The total is calculated by adding them up (`goalSavedCents`). Storing the history instead of only a total costs a few bytes, but it lets us answer questions later, like "how much did I save this month?".

**Rounding down on purpose.** `Math.floor` always rounds down (99.97 becomes 99). For a progress bar, rounding normally (`Math.round`) would show "100%" when you still miss 3 cents, which feels like a lie. So the bar only reaches 100% when the goal is truly reached.

**Validation that returns an answer.** `validateGoalInput` never shows anything on screen and never throws. It returns `{ ok: true, fields }` or `{ ok: false, message }`, and `app.js` decides what to show. Because it's a pure function, `tests.js` can try lots of bad inputs in a few lines.

**Event delegation with forms.** Each goal has its own small "Add money" form, and they're redrawn often. Instead of one listener per form, there's one `submit` listener on the whole list: a submit event "bubbles up" from the small form to its parents. `event.target.closest('.deposit-form')` finds which form it was, and its `data-id` says which goal.

**Backward compatible.** A newer program can still read files made by an older one. Version 1 backups have no `goals`; `parseBackup` treats a missing list as an empty one instead of refusing the file. We bumped the number to 2 so that an *older* app seeing a new file knows it's newer and refuses it calmly, instead of silently dropping your goals.

**Screen-reader-only text.** The "Add money" box has no visible label (the goal's name is right above it), but a screen reader still needs one. The `.visually-hidden` class shrinks the label to 1 pixel and clips it: invisible on screen, still read out loud.

**`role="progressbar"`.** Our bar is just two coloured boxes. `role="progressbar"` and `aria-valuenow="40"` tell screen readers "this is a progress bar at 40 percent".

### Most important lines
```js
if (savedCents >= targetCents) return 100;
return Math.floor((savedCents * 100) / targetCents);
```
Multiply first, then divide: `29999 * 100 / 30000` is 99.99..., and `Math.floor` makes it 99. The first line caps the bar at 100% when you've saved more than the target.

```js
{ ...goal, deposits: [...goal.deposits, { amountCents, date: isoDate }] }
```
A NEW goal object with a NEW deposits list: the old list plus one more. We never `push` into the old one, so the previous state stays untouched (the test checks that).

```js
if (!READABLE_BACKUP_VERSIONS.includes(data.version)) {
```
Instead of "must be exactly version 1", it's "must be one of the versions we know how to read" (1 or 2).

```js
const rawGoals = Array.isArray(data.goals) ? data.goals : [];
```
The heart of backward compatibility: no goals in the file means an empty list, not an error.

### Files changed
- `index.html`: the "Savings goals" card (list, empty message, "New goal" form).
- `style.css`: goal rows, progress bar, the "Add money" row, `.visually-hidden`.
- `logic.js`: the goal functions above; backup version 2 (`READABLE_BACKUP_VERSIONS`, goals in `buildBackup` / `parseBackup`), `mergeById`, goals in `importSummary`.
- `storage.js`: `GOALS_KEY`, `loadGoals`, `saveGoals`.
- `app.js`: `renderGoals`, the create / add money / delete listeners, goals in export and import.
- `tests.js`: 12 new tests (dates, totals, percent rounding, validation, cleaning, backup round trip, old version 1 files, merging, messages); two old backup tests updated for version 2.

### Try it yourself
Add a "Take out" button next to "Add money" that adds a deposit with a *negative* amount. Which line in `cleanGoal` would then throw away your goal on the next reload, and how would you change it (and its test) safely?

### Quiz
1. Why does a goal store a list of deposits instead of a single `savedCents` number?
2. A Phase 2 backup has no `goals` field. What does `parseBackup` do with it, and why didn't we just keep `version: 1`?

<details><summary>Answers</summary>

1. A list remembers *when* each amount was added. With only a total, we could never tell how much was saved this month, which "safe to spend" and 50/30/20 need.
2. It imports the entries and wage and treats goals as an empty list (backward compatible). We moved to version 2 so an older copy of the app, given a new file, says "made by a newer version" instead of importing it and quietly losing the goals.
</details>

---

## Task 3.2: Monthly budget per category (2026-11-05)

### Plan
- `logic.js`: `cleanBudgets` (checks budgets from storage or a file), `setBudget`, `budgetRows` (spent, left, percent, over or not), `budgetStatusText` (calm sentences), `mergeBudgets` for import.
- `storage.js`: `loadBudgets` / `saveBudgets`.
- `index.html` + `style.css`: a "Monthly plan" card with one row per budget and a "Set a budget" form (category menu + amount).
- `app.js`: save, change and remove a budget; rows follow the month on screen.
- Budgets go in the backup file. Tests for every function, including "no budgets" and "over the plan".

### What we built
A "Monthly plan" card under the entry form. Pick a category in the menu, type an amount ("200") and tap **Save budget**: you now have $200 a month for Food. Each budget gets a row: "🍔 Food  $75.50 of $200.00", a bar in Food's teal, and "$124.50 left of $200". When you spend more than planned, the bar is simply full and the sentence says "$12 more than planned. A plan is a guide, not a test." To change a budget, pick its category again (the amount box fills itself in), type the new amount and save. **Remove** deletes it. When you look back at an earlier month, the rows show that month's spending.

### New concepts

**An object as a lookup table.** `budgets` is `{ Food: 20000, Fun: 5000 }`. The category name is the *key*, the limit is the *value*. `budgets['Food']` gives 20000 instantly, and `budgets['Bills']` gives `undefined`, which means "no budget". That's simpler than a list of `{ category, limit }` objects we'd have to search through.

**`delete` on a copy.** `delete copy[category]` removes a key from an object. We first make a copy with `{ ...budgets }`, so the original object (the app's current state) doesn't change behind our back.

**`<select>` and `<option>`.** A drop-down menu. Its `value` is the `value` of the chosen option, and it fires a `change` event when you pick another one. We use that event to pre-fill the amount box with the saved budget.

**Reusing a function.** The budget bar needs the same "round down, never more than 100" rule as the goal bar, so `budgetRows` simply calls `goalPercent(spent, limit)`. One rule, one place, already tested.

**Neutral design for "over".** Red means "danger" to our brains. Spending $12 more on fun isn't danger, so the bar keeps its normal colour and the words state a fact plus a kind reminder. A test even checks that the sentence never contains words like "warning" or a minus sign.

### Most important lines
```js
const limitCents = limits[category];
if (!limitCents) continue; // no budget for this category
```
`undefined` (no budget) counts as "falsy", so `!limitCents` is true and `continue` jumps to the next category.

```js
leftCents: limitCents - spentCents,
isOver: spentCents > limitCents,
```
`leftCents` can be negative. Logic keeps the honest number; only `budgetStatusText` decides how to *say* it ("$12 more than planned").

```js
if (Number.isInteger(cents) && cents > 0 && cents <= MAX_AMOUNT_CENTS) budgets[category] = cents;
```
`cleanBudgets` loops over OUR category list, not over the keys in the file, so a key like `"Pizza"` or `"Job"` is never even looked at.

### Files changed
- `index.html`: the "Monthly plan" card (budget list, empty message, "Set a budget" form).
- `style.css`: `select`, budget rows, the small "Remove" button.
- `logic.js`: the budget functions above; `budgets` in `buildBackup`, `parseBackup` and `importSummary`.
- `storage.js`: `BUDGETS_KEY`, `loadBudgets`, `saveBudgets`.
- `app.js`: `renderBudgetOptions`, `fillBudgetAmount`, `renderBudgets`, the save / remove listeners, budgets in export and import.
- `tests.js`: 8 new tests; the `buildBackup` test now also expects `budgets: {}`.

### Try it yourself
Add a total line at the top of "Monthly plan": "All budgets: $137.50 of $250.00". Write a function `budgetTotals(rows)` in `logic.js` that adds up `spentCents` and `limitCents` of the rows, test it with two rows and with no rows, then show it in `renderBudgets`.

### Quiz
1. You set Fun to $50 and spend $62. What are `percent`, `leftCents` and `isOver` for that row?
2. Why does `cleanBudgets` loop over `EXPENSE_CATEGORIES` instead of `Object.keys(raw)`?

<details><summary>Answers</summary>

1. `percent` is 100 (capped, so the bar doesn't overflow), `leftCents` is -1200, `isOver` is true. The screen says "$12 more than planned".
2. The file could contain any keys ("Pizza", "Job", "__proto__"). Looping over our own list means only real expense categories can ever end up in `budgets`.
</details>

---

## Task 3.3: Safe to spend (2026-11-05)

### Plan
- `logic.js`: `daysInMonth`, `daysLeftInMonth` (today counts), `monthsBetween`, `goalAddedInMonth`, `goalMonthlyPlanCents`, `goalsSetAsideCents`, `billsStillToPayCents`, then `safeToSpend` (all the numbers) and `safeToSpendDetail` / `goalPlanText` (the sentences).
- `index.html` + `style.css`: a teal "Safe to spend" box at the very top of "This month".
- `app.js`: `renderSafeToSpend`, only for the current month; each goal with a date shows "This month's plan".
- Tests for the edge cases: last day of the month, negative left, no budgets, rounding cents per day, leap year.

### What we built
The first thing on the page is now one number: **Safe to spend: $17.69 a day**. Under it, the math in words: "$460.00 for the next 26 days ($570.00 left, minus $60.00 for goals and $50.00 for bills)." "Left" is what you already had (money in minus money out). "For goals" is what your dated goals need this month (each goal now shows "This month's plan: $60.00"). "For bills" is what's still unspent in your Bills budget. What remains is shared over the days left, today included. If nothing extra is left, you don't see $0.00 or a minus sign, only a calm sentence like "Your plans come first, and that's a good thing." Looking back at another month hides the box.

### New concepts

**Breaking a big formula into small functions.** "Safe to spend" mixes income, spending, goals, bills and dates. Instead of one long function, each piece has its own small function with its own tests (`daysLeftInMonth`, `goalMonthlyPlanCents`, `billsStillToPayCents`...), and `safeToSpend` just puts them together. When a number looks wrong, you can test each piece alone to find the culprit.

**Rounding up vs rounding down, on purpose.** `Math.ceil` rounds up, `Math.floor` rounds down. Goal plans round UP ($100 over 3 months is $33.34 a month) so the shares reach the target instead of falling 1 cent short. Safe to spend rounds DOWN ($33.33 a day) so the app never says you can spend a cent you don't have. Same kind of numbers, opposite rounding, because the "safe" direction is different.

**Edge cases.** The unusual inputs where bugs hide: the last day of the month (1 day left, not 0, or we'd divide by zero), February in a leap year, no income at all, more out than in, no budgets. The tests try each one on purpose.

**Dividing by zero.** In JavaScript `100 / 0` is `Infinity`, not an error, so the bug would be silent. `daysLeftInMonth` counts today, so its smallest answer is 1 and we can always divide by it.

**`Math.max` as a "never below" guard.** `Math.max(0, limit - spent)` gives the difference, or 0 if it's negative. Bills paid past their budget count as "nothing still to pay", not as negative money.

**`classList.toggle(name, condition)`.** Adds the class when the condition is true and removes it when false, in one line. We use it to make the calm note read a bit larger when it's shown alone.

### Most important lines
```js
return daysInMonth(monthKey(todayIsoDate)) - day + 1;
```
November has 30 days. On the 5th: 30 - 5 + 1 = 26 (the 5th itself counts). On the 30th: 30 - 30 + 1 = 1.

```js
return new Date(year, month, 0).getDate();
```
`month` here is 1-based (11 for November), but `new Date` expects 0-based months, so 11 means December. Day 0 of December is the day before December 1, which is November 30. `getDate()` gives 30.

```js
total += Math.max(goalMonthlyPlanCents(goal, key), goalAddedInMonth(goal, key));
```
Plan $60, added $20: $60 set aside ($20 already moved, $40 still to move). Added $80: $80 set aside, because that money really left your pocket.

```js
perDayCents: availableCents > 0 ? Math.floor(availableCents / daysLeft) : 0,
```
Rounded down, and never negative. The UI hides the number when it's 0.

### Files changed
- `index.html`: the "Safe to spend" box at the top of "This month".
- `style.css`: the safe-to-spend box; "Left this month" is now grey.
- `logic.js`: the functions listed in the plan.
- `app.js`: `renderSafeToSpend`; a "This month's plan" line under each dated goal.
- `tests.js`: 14 new tests.

### Try it yourself
Make "remaining bills" smarter: also keep aside the unspent part of the **School** budget (books are often bought late in the month). Change `billsStillToPayCents` to take a list of categories, update its test, and check that `safeToSpendDetail` still reads well.

### Quiz
1. It's November 28, you have $100 left, no goals and no budgets. What does safe to spend show, and why not $33.34?
2. Your Bills budget is $80 and you've logged $95 of Bills. How much does `billsStillToPayCents` keep aside, and which line makes sure of it?

<details><summary>Answers</summary>

1. "$33.33 a day". There are 3 days left (28, 29, 30), and 10000 / 3 = 3333.33... cents, rounded DOWN with `Math.floor` so that 3 x $33.33 = $99.99 is never more than you have.
2. $0. `Math.max(0, limitCents - spentCents)` turns 8000 - 9500 = -1500 into 0.
</details>

---

## Task 3.4: Budget styles (2026-11-05)

### Plan
- `logic.js`: settings (`DEFAULT_SETTINGS`, `cleanSettings`, `sameSettings`, `mergeSettings`), the groups (`NEEDS_CATEGORIES`, `WANTS_CATEGORIES`), `splitTargets`, `fiftyThirtyTwenty` and `splitRowText`.
- `storage.js`: `loadSettings` / `saveSettings` under one key for all settings.
- `index.html` + `style.css`: a "Simple | 50/30/20" switch at the top of "Monthly plan", the 50/30/20 rule in two sentences, which categories count where, and three bars.
- `app.js`: `renderBudgetStyle` and the switch; settings in export and import.
- Tests: the split always adds up to the exact money in, no money in, every category in exactly one group.

### What we built
At the top of "Monthly plan" there's now a switch: **Simple** or **50/30/20**. Simple is what you had: track spending, with budgets per category if you like. 50/30/20 explains the rule in two sentences and shows three bars for the month on screen: "Needs (50%) $200 of $500", "Wants (30%) $410, a bit above the $300 guide", "Savings (20%) $75 of $200". The guides come from your money in that month ($1,000 here). Savings is the money you added to goals that month. Your choice is remembered after a reload and is included in backups.

### New concepts

**The 50/30/20 rule.** A popular rule of thumb for a budget: about 50% of what you earn for needs (rent, food, transport, school), 30% for wants (fun, extras) and 20% for savings. It's not a law; it's a quick way to see if the big picture looks balanced.

**A settings object.** Instead of one localStorage key per setting, all settings live in one object `{ budgetStyle: 'simple' }`. Adding a setting later (task 3.5) means adding one field, not a new key and two new storage functions.

**Defaults and "fall back".** `cleanSettings` gives every setting a value even if storage is empty or holds nonsense: `BUDGET_STYLES.includes(data.budgetStyle) ? data.budgetStyle : 'simple'`. The rest of the app never has to wonder "what if budgetStyle is missing?".

**Giving the leftover cent somewhere to go.** 50% of $10.01 is $5.005, which isn't a whole cent. If we rounded all three parts separately, they could add up to $10.00 or $10.02. So two parts are rounded down and the last one is "whatever is left": `savingsCents = incomeCents - needsCents - wantsCents`. A test checks the sum for several odd amounts.

**Arrow function that builds objects.** `const row = (group, guidePercent, targetCents, actualCents) => ({ ... })` is a tiny helper function inside `fiftyThirtyTwenty`. The round brackets around `{ ... }` mean "return this object" (without them, JavaScript would think `{` starts the function's body).

**Reusing CSS classes.** The style switch has the classes `type-button style-button`. `type-button` gives it the exact look of the "Money out / Money in" switch for free; `style-button` is only used by `app.js` to find these two buttons.

### Most important lines
```js
const needsCents = Math.floor((incomeCents * 50) / 100);
const wantsCents = Math.floor((incomeCents * 30) / 100);
return { needsCents, wantsCents, savingsCents: incomeCents - needsCents - wantsCents };
```
Whole-cent math only, and the three parts add up to exactly the money in.

```js
if (NEEDS_CATEGORIES.includes(entry.category)) needsCents += entry.amountCents;
else wantsCents += entry.amountCents;
```
Every expense goes into one of the two groups. The test "every expense category is either a need or a want" makes sure a new category can't be forgotten.

```js
if (importedSettings === null || !sameSettings(currentSettings, DEFAULT_SETTINGS)) {
  return { settings: currentSettings, restored: false };
}
```
If you changed a setting here, your choice wins over the file. Only a "fresh" browser takes the file's settings.

### Files changed
- `index.html`: style switch, the two explanation texts, the split list; a "Budget per category" sub-heading.
- `style.css`: spacing for the style texts and split box.
- `logic.js`: the functions above; `settings` in `buildBackup`, `parseBackup`, `importSummary`.
- `storage.js`: `SETTINGS_KEY`, `loadSettings`, `saveSettings`.
- `app.js`: `renderBudgetStyle`, `setBudgetStyle`, the switch listeners, settings in export and import.
- `tests.js`: 8 new tests; the `buildBackup` test now also expects the default settings.

### Try it yourself
Some people use 60/20/20 when rent is high. Change `splitTargets` to take the three percentages as arguments (with 50, 30, 20 as defaults) and add a test that 60/20/20 of $1,000 gives $600, $200 and $200. Does the "always adds up" test still pass?

### Quiz
1. Money in this month is $10.01. What are the three guides in cents, and why does savings get the extra cent?
2. You picked 50/30/20 on your laptop and import a backup from your phone where you had "Simple". Which style do you end up with, and why?

<details><summary>Answers</summary>

1. Needs 500, wants 300, savings 201. Needs and wants are rounded down; savings is "money in minus the other two", so nothing is lost: 500 + 300 + 201 = 1001.
2. 50/30/20. Your settings here are no longer the defaults, so `mergeSettings` keeps them ("what's here wins").
</details>

---

## Task 3.5: Rollover (2026-11-05)

### Plan
- `logic.js`: a `rollover` setting (off by default) in `cleanSettings`; `effectiveLimits` (budget + last month's unspent part); `budgetRows` remembers `rolledOverCents`; `rolloverText`.
- `index.html` + `style.css`: a checkbox "Roll unspent budget over to next month" in "Monthly plan", with a one-line explanation.
- `app.js`: budget rows use the effective limits and show "Includes $20 not spent in October".
- The setting is part of the backup (inside `settings`). Tests: off, on, overspent last month, empty last month, the saved budgets never change.

### What we built
A checkbox in "Monthly plan": **Roll unspent budget over to next month**. When it's ticked, each budget gets a bonus: whatever you didn't spend of it last month. If Fun is $50 a month and you spent $30 in October, November's Fun row says "$45.00 of $70.00" with a small line "Includes $20 not spent in October". Spending more than planned last month never shrinks this month's budget. The saved budget itself stays $50: the extra is calculated each time from last month's entries, so turning the box off gives the plain numbers back instantly. Looking back at October shows October with September's rollover.

### New concepts

**Checkbox.** `<input type="checkbox">` is an on/off box. Its `checked` property is `true` or `false`, and it fires a `change` event when it flips. Wrapping it in a `<label>` makes the whole line tappable, which matters on a phone. `accent-color` paints the tick in our teal.

**Derived data (calculate, don't store).** We never save "November's Fun budget is $70". We save only "Fun is $50" and the entries, and `effectiveLimits` *works out* $70 whenever the page draws. Stored copies can go stale (edit an October entry and a stored $70 would be wrong); a calculation is always up to date.

**Destructuring.** `const { limits, rolledOver } = effectiveLimits(...)` takes the two fields out of the returned object and makes two variables in one line. Same as `const result = effectiveLimits(...); const limits = result.limits; const rolledOver = result.rolledOver;`.

**Default parameter.** `function budgetRows(monthEntries, limits, rolledOver = {})`: if the caller doesn't pass a third value, `rolledOver` is an empty object. The older tests (from 3.2) still call it with two arguments and keep working.

**Adding a setting without breaking old data.** Settings saved in 3.4 look like `{ budgetStyle: '503020' }` with no `rollover`. `cleanSettings` gives `rollover: data.rollover === true`, which is `false` for a missing value. So old settings, old backups and brand-new browsers all just work.

### Most important lines
```js
const unspentCents = Math.max(0, budgets[category] - (spentBefore[category] || 0));
```
Budget minus what was spent last month, but never below 0: that's the "no negative rollover" rule in one line. `|| 0` covers a category with no spending last month.

```js
if (!rolloverOn || previousMonthEntries.length === 0) return { limits, rolledOver };
```
Two early exits: the switch is off, or last month is empty (probably before you used the app).

```js
const limits = { ...budgets };
```
A copy, so adding the rollover never changes your saved budgets. A test checks it.

### Files changed
- `index.html`: the rollover checkbox and its explanation; the backup card's hint now lists goals, budgets and settings.
- `style.css`: `.check-row` (checkbox + text, full tap height), `.rollover-note`.
- `logic.js`: `rollover` in `DEFAULT_SETTINGS` / `cleanSettings`, `effectiveLimits`, `rolloverText`, `rolledOverCents` in `budgetRows`.
- `app.js`: `renderBudgets` uses `effectiveLimits`; the checkbox listener.
- `tests.js`: 9 new tests; earlier exact-shape tests now include `rollover: false` and `rolledOverCents: 0`.

### Try it yourself
Make rollover pile up: November's Fun budget would include what was unspent in October *including October's own rollover from September*. Hint: `effectiveLimits` for a month needs the effective limits of the month before, so the function would call itself (that's called *recursion*). Where does it stop, and how would you test three months in a row?

### Quiz
1. Fun is $50 a month. In October you spent $80 on Fun. Rollover is on. What is November's Fun budget, and why?
2. Why do we calculate the rolled-over budget every time instead of saving "$70" for November?

<details><summary>Answers</summary>

1. $50. October's unspent part is `Math.max(0, 5000 - 8000) = 0`, so nothing is added and nothing is taken away.
2. Because it depends on October's entries, which can still change (you can edit or delete them, or import a backup). A saved $70 could become wrong; a calculation is always right.
</details>

---

## Task 4.0: Choose a data source (2026-11-05)

Research only: no app code was changed. **STOP: Amasten chooses before 4.1.**

### Plan
- List the free stock-price APIs that could work for a plain-file app with no server.
- Compare 3 (Finnhub, Twelve Data, Alpha Vantage) on free limits, key, browser use (CORS) and key risk. Add Financial Modeling Prep and "no-key" sources as side notes.
- Explain CORS and "a key in public code" in plain words.
- Recommend one, list the fallbacks, and stop.

### How fresh is this research? (read this first)
On 2026-11-05 web *search* worked, but the providers' own websites (finnhub.io, twelvedata.com, alphavantage.co) were blocked from the session that did this research, so their pricing pages couldn't be opened directly. The numbers below come from search results (Twelve Data's own help centre, FMP's own pricing page, third-party guides for the others) plus Claude's own knowledge (up to mid-2026). Free limits change often. **Re-check each provider's pricing page before 4.1**, and the first thing 4.1 should do is one test call from the real page.

### Comparison

| | **Finnhub** (recommended) | **Twelve Data** | **Alpha Vantage** |
|---|---|---|---|
| Free limit | about **60 calls per minute** (one guide also mentions a daily cap of about 300; not confirmed) | **8 credits per minute, 800 per day** (from their own help centre; a simple quote costs 1 credit) | **25 calls per day**, about 5 per minute |
| Needs a key? | Yes, free, sign up with an email | Yes, free, sign up with an email | Yes, free (the `demo` key only works for a few sample tickers like IBM) |
| Callable from a browser (CORS)? | Yes, as far as we know (to be tested in 4.1) | Yes, as far as we know (to be tested in 4.1) | Yes, as far as we know (to be tested in 4.1) |
| Price you get on free | Latest price for US stocks and ETFs (e.g. AAPL, SPY). Other countries are mostly paid | Latest price for US stocks and ETFs, possibly delayed. Some other markets | Mostly delayed / end-of-day on free |
| Search by name or ticker | Yes (`/search`) | Yes (`/symbol_search`) | Yes, but each search uses 1 of your 25 daily calls |
| Key-in-public-code risk | Low money risk (free key, read-only, no card). Real risk: someone copies it and uses up the limit, or the key gets disabled | Same as Finnhub, but 800 per day runs out faster if the key is shared | Same, and 25 per day could be used up by one curious visitor |
| Fits 4.1 and 4.2? | Yes: a search plus prices for 5 to 10 holdings is easy | Yes, if we save prices for a few minutes so we don't ask again on every redraw | Too tight: one evening of testing could use the whole day |

Side notes:
- **Financial Modeling Prep (FMP):** free plan is about 250 calls per day, mostly end-of-day data and US exchanges only (sources disagree on whether all US tickers or only sample ones are included). Workable, but nothing it does beats Finnhub for us.
- **"No key" sources (Yahoo Finance, Google Finance, Stooq):** they're not real public APIs. They block browser calls (no CORS), change without warning, and Stooq started asking for a key/captcha in 2026. Not realistic for a plain-file app.

### New concepts

**What is an API?** A web address that answers with data instead of a page. Our app would ask `https://finnhub.io/api/v1/quote?symbol=SPY&token=OUR_KEY` and get back a small piece of JSON like `{"c": 512.34, ...}` (`c` = current price). It's like `fetch` reading a file, except the file lives on someone else's computer.

**What is an API key?** A long secret word the provider gives you when you sign up, sent with every request. It tells them *who* is asking, so they can count your calls and stop you at the free limit. Whoever has the key can make calls that count against *your* limit.

**What is CORS?** (Cross-Origin Resource Sharing.) Your page comes from one place (your GitHub Pages address, or `file://` when you open `index.html` directly). When its JavaScript asks a *different* site for data, the browser acts like a security guard: it only lets your code read the answer if that other site says "this is allowed" with a header like `Access-Control-Allow-Origin: *`. **The other site decides, not your code**, so if an API doesn't send that header, no amount of JavaScript can fix it from the browser; you'd need a server in the middle. That's why Yahoo or Google prices don't work for us, and why the APIs above (which do send the header) do. Bonus detail: a page opened as a plain file has the origin `null`, and `*` still allows it, so it should work both on GitHub Pages and from your computer.

**Why is a key in public code risky?** The repo is public and the site is just files, so anything written in `app.js` can be read by anyone: on GitHub, with "View source", or in the browser's Network tab. Bots scan GitHub for keys within minutes of a push. With a *free, read-only* key the worst case is not stolen money but: (1) someone else uses up your limit, (2) every visitor shares the same limit (10 friends using the app at once share 60 calls a minute), (3) the provider disables the key for abuse and the app stops showing prices. The rule to remember: **never put a key tied to a credit card, or one that can change things (send, buy, delete), in public code.** And CORS doesn't protect your key: it controls who can *read answers in a browser*, not who can *use the key*.

**What is a proxy?** A tiny program on a server that sits in the middle: the page asks the proxy, the proxy adds the secret key and asks the API, then passes the answer back. The key never reaches the browser. Free options exist (for example a Cloudflare Worker), but it means a second thing to deploy and an account to manage, and our CLAUDE.md says the app has no server.

### Recommendation (pending Amasten's choice)

**Finnhub, free plan, "bring your own key".** In 4.1 the Practice tab would have a "Your Finnhub key" box. You paste your free key once; `storage.js` saves it in localStorage on your own device. It's never written in the code, never pushed to GitHub, and left out of the export file (so sharing a backup doesn't share the key).

Why:
- 60 calls a minute is by far the most room on a free plan, so search + buy/sell + holdings won't hit the limit.
- It works from a plain browser page, so we keep "no server, no build step".
- Nothing secret ever goes in the public repo, so the "key in public code" problem simply doesn't exist.
- It's a good lesson in itself (API, key, JSON, limits), and if Finnhub changes its free plan we can switch to Twelve Data by changing one function.

The cost: anyone else who opens the site must get their own free key to see live prices. Without a key, the Practice tab could show a calm "Add a free key to see live prices" message (and could still teach with sample prices clearly labelled as samples, if you want that).

To be gentle with limits either way, 4.1 should remember a price for a few minutes (for example 5) instead of asking again on every redraw, and always say "price may be delayed".

### Other options, if you prefer
- **A. Recommended above:** Finnhub, key typed in the app and kept in localStorage.
- **B. Free key written in the code.** The simplest to build and nobody has to sign up. Accept that the key is public: it can be used up or disabled, and then you make a new one. Only ever with a free, no-credit-card key.
- **C. Tiny serverless proxy** (e.g. a free Cloudflare Worker) that holds the key. Hides the key properly and everyone shares your limit, but needs a Cloudflare account, a second deploy, and breaks "no server" a little.
- **D. End-of-day prices file.** A scheduled GitHub Action fetches closing prices for a fixed list of tickers once a day (key kept in GitHub Secrets) and commits a `prices.js` file the page loads with a `<script>` tag (which also works from `file://`). No key in the browser at all and works offline, but prices are a day old, only tickers on the list, and it adds a workflow file to learn.
- **E. No API: sample prices only.** Zero setup, but not real prices, and less fun.

### Files changed
- `LEARNING.md`: this section, and a "pending" line under "Decisions". No app files changed. PLAN.md is **not** ticked: 4.0 is done when Amasten has chosen.

### Try it yourself
After making a free Finnhub account, paste this into your browser's address bar (with your key at the end): `https://finnhub.io/api/v1/quote?symbol=SPY&token=YOUR_KEY`. You'll see raw JSON. Which field is the current price, and which is yesterday's close? (Hint: look at `c` and `pc`.) Then open your browser's DevTools, Network tab, and notice that the full address, key included, is visible: that's exactly what anyone could see if the key were in our code.

### Quiz
1. Your page on GitHub Pages fetches prices from an API and the browser says "blocked by CORS policy". Can you fix it by changing `app.js`? Why or why not?
2. Why is a free, read-only key in public code a smaller problem than an API key linked to your credit card, and what can still go wrong?

<details><summary>Answers</summary>

1. No. CORS is decided by the *other* site: it must send `Access-Control-Allow-Origin` in its answer. From the browser you can only switch to an API that sends it, or put a server (proxy) in the middle.
2. A free read-only key can't spend money or change anything, so the worst case is someone using up the free limit or the key being disabled (prices stop until you make a new key). A key linked to a card could run up a bill.
</details>

### Sources (searched 2026-11-05; official pages couldn't be opened, so re-check)
- Twelve Data help centre, credits and limits: https://support.twelvedata.com/en/articles/5194820-api-credits-limits and https://support.twelvedata.com/en/articles/5615854-credits
- FMP pricing: https://site.financialmodelingprep.com/developer/docs/pricing
- Alpha Vantage limits (third party): https://www.macroption.com/alpha-vantage-api-limits/ ; official: https://www.alphavantage.co/premium/
- Finnhub 60 calls/min (third party): https://metacpan.org/pod/Finance::Quote::Finnhub and https://github.com/Finnhub-Stock-API/finnhub-js/issues/2 ; official: https://finnhub.io/pricing
- Free API comparison (third party, mentions the possible Finnhub daily cap): https://qveris.ai/guides/stock-api-free-comparison/
- Hiding keys in frontend code: https://corsfix.com/hide-api-key

## Tasks 4.0 to 4.3: Practice investing (2026-12-04)

**4.0 decided:** option A, Finnhub with your own key (my call, see Decisions). 4.1, 4.2 and 4.3 were built in the same overnight session and committed together, because the wallet, the buy/sell math and the lessons all live on one new tab. 4.4 (savings link) is not started.

### What we built
A second tab, **Practice investing**, next to **Budget**. It has a wallet with $1,000 of pretend cash, a "Look up a price" box (type a ticker like SPY, press Get price), Buy and Sell for whole shares, a "What you own" list with what you paid, what it's worth now and the gain or loss, a "Refresh prices" button, a "Start over with $1,000" button with an in-page confirm, six short lesson cards, and a "Live prices" box for your free Finnhub key. Without a key, five sample tickers work with made-up prices. With a key, any US stock or ETF works, and each price is reused for 5 minutes so you don't burn through the free limit.

### New concepts
**Tabs with `aria-selected` and `hidden`.** The two tab buttons each point at a panel (`aria-controls`). Clicking one sets `aria-selected="true"` on it (so screen readers know which is open) and `hidden` on the other panel. No page reload: both panels are always in the page, only one is shown.

**Calling an API with fetch.** `prices.js` builds `https://finnhub.io/api/v1/quote?symbol=SPY&token=YOUR_KEY` and asks for it with `fetch`. Finnhub answers JSON like `{"c": 512.34, "dp": 0.41}`. `encodeURIComponent` makes sure a ticker like `BRK.B` (or something sneaky) can't break the address, and `cleanTicker` refuses anything that isn't ticker-shaped before we even ask.

**Caching.** Remembering an answer so you don't ask again. Each price is saved with the time it arrived (`at`). `isFreshQuote` says it's still good for 5 minutes. Reloading the page uses the saved prices instead of spending calls.

**Average cost basis.** If you buy 2 shares at $200 and 2 at $300, you paid $1,000 for 4 shares: $250 each on average. Sell 2 and you remove half of what you paid ($500), so the 2 left still show "paid $250 each". Gain = what they're worth now minus what you paid.

**Never trusting saved numbers.** `cleanPortfolio` doesn't read the saved cash. It replays every trade from $1,000 and skips any trade that couldn't have happened. So editing localStorage by hand to give yourself $1,000,000 doesn't work. (It's pretend money, but it's the same habit real apps need.)

**`<details>` and `<summary>`.** An HTML element that opens and closes by itself when you tap the summary line. The lesson cards use it, with zero JavaScript.

### The important lines
```js
const removed = Math.round(holding.costCents * trade.shares / holding.shares);
```
Selling: remove the same fraction of the cost as the fraction of shares sold. `Math.round` keeps it in whole cents.

```js
if (isFreshQuote(saved, Date.now()) && !(saved.sample && key)) return { ok: true, quote: saved };
```
Reuse a recent price, except a sample one once you have a key (you want the real price then).

```js
const canAfford = Math.floor(portfolio.cashCents / priceCents);
```
When you try to buy too much, the message tells you the most you can buy. `Math.floor` because you can't buy part of a share here.

### Files changed
- `index.html`: the tab bar, the Practice panel and its 4 cards, 2 new scripts, Finnhub added to the Content-Security-Policy.
- `practice.js` (new): the Practice tab's buttons and drawing. Kept out of `app.js` so the budget code doesn't grow.
- `prices.js` (new): the Finnhub request. The only file that uses the internet.
- `logic.js`: ticker and key checks, quotes, the wallet, buy/sell rules, holdings, totals.
- `storage.js`: the key, the wallet and the price cache.
- `style.css`: tabs, holdings, lessons.
- `tests.js`: 16 new tests, including the lesson word counts and "the key is never in a backup".

### Try it yourself
Add a sixth sample ticker. Hint: it's one line in `SAMPLE_PRICES_CENTS` in `logic.js`, and one word in the "Live prices" text in `index.html`. Then look up your ticker without a key.

### Quiz
1. You buy 3 shares at $100, then 1 share at $200. What does "paid ... each" show? Then you sell 2: what does it show now, and what is the cost of what's left?
2. Why does the app refuse a ticker like `SPY&token=abc` instead of just sending it to Finnhub?

Answers

1. $125 each ($500 / 4). After selling 2 it still says $125 each, and what's left cost $250 (half of $500 was removed).
2. The `&` would start a new part of the web address, so someone could change what gets sent (like a different token). `cleanTicker` only allows letters, digits, dots and dashes, and `encodeURIComponent` is a second safety net.

## Task 4.4: Savings link (2026-12-04)

### What we built
Each savings goal now has a **Practice investing this amount** button. It opens the Practice tab on a "What could $300.00 become?" card: a small table of what the goal's amount would be worth after 1, 5, 10 and 20 years if it grew 3% or 6% a year, with a plain warning under it (examples, not predictions; real years can lose 30% or more; past results don't predict the future). **Add it to my practice wallet** adds that amount as pretend cash, so you can try investing it. "Since you started" counts it as money you put in, not as a gain.

### Decisions
- **"The goal's amount" = its target** (what you're saving for), not what's saved so far. A goal at $0 saved would otherwise show nothing.
- **Two example rates, 3% and 6%.** 3% is roughly a high-interest savings account; 6% is a cautious long-run guess for a broad stock fund after inflation. No "best case" column, so nothing looks like a promise.
- **"Start over" removes added money too**, back to exactly $1,000.

### New concepts
**Compound growth.** Each year grows by the rate on top of last year's total, not just on the first amount. That's `amount × (1 + rate)^years`. $100 at 6% is $106 after a year, but $321 after 20, because the growth itself keeps growing. In JavaScript, `Math.pow(1.06, 20)` is 1.06 multiplied by itself 20 times.

**Calling a function from another file.** The goal button is drawn in `app.js`, but `openPracticeFor` lives in `practice.js`. Plain `<script>` files share one global space, so that works, as long as the function exists when the button is *clicked* (practice.js is loaded by then), even though app.js runs first.

**`<table>` with `<th scope>`.** A real HTML table, with the header cells marked `scope="col"` (column titles) and `scope="row"` (the "5 years" cells). Screen readers then read each number with its row and column, like "5 years, at 6% a year, $401.47".

### The important lines
```js
return Math.round(amountCents * Math.pow(1 + ratePercent / 100, years));
```
The whole formula. `Math.round` keeps it in whole cents.

```js
const deposits = Array.isArray(raw.deposits) ? raw.deposits.filter(isValidPracticeDeposit) : [];
```
When loading, the starting money is $1,000 plus valid deposits, rebuilt from scratch: a hand-edited `startCents` is ignored.

### Files changed
- `logic.js`: `projectGrowth`, `projectionRows`, `addPracticeMoney`, deposits in the wallet.
- `app.js`: the button on each goal.
- `practice.js`: the "What could it become?" card.
- `index.html` / `style.css`: the card and its table.
- `tests.js`: 3 new tests.

### Quiz
1. Without running it: about how much is $1,000 after 10 years at 6% a year? (Hint: at 6%, money roughly doubles in 12 years.)
2. Why does adding $300 from a goal not change "since you started"?

Answers

1. About $1,791. (1.06 to the power 10 is about 1.79.)
2. Because `addPracticeMoney` raises `startCents` by the same $300. "Since you started" is total minus what you put in, so new money you put in isn't a gain.


## Navy-ink theme (2026-12-01)

All the apps now share one palette: white + navy ink in light mode, black + navy ink in dark mode. The source of truth is `design/theme.css` at the root of the repo (see `design/README.md` for why each app keeps its own copy).

### New concepts

**CSS variables (custom properties).** A name like `--accent` that holds a colour. Every rule that says `var(--accent)` uses it, so changing one line changes the colour everywhere.

**prefers-color-scheme.** A media query that asks "is this phone or computer set to dark mode?". Inside `@media (prefers-color-scheme: dark)` we give the same variables darker values, so the whole app flips without touching any other rule.

**Contrast ratio.** How much a text colour stands out from its background, from 1 (invisible) to 21 (black on white). 4.5 or more is the WCAG rule for readable text. Navy ink on black is about 1.6, which is why dark mode uses light navy buttons instead.

### Files changed

- `style.css`: the colour variables at the top now use the navy-ink palette, plus a new dark-mode block. Text boxes use `var(--field)` and the main button text uses `var(--accent-ink)` instead of hard-coded white.
- `logic.js`: the six category colours are now blues and blue-greys, stepping from dark to light so neighbours on the chart still look different.
- `app.js`: new `cssColor()` helper reads a CSS variable from JavaScript, so the white gaps between chart slices become dark gaps in dark mode.

### Try it yourself

Change `--accent` in the light block to another dark blue (for example `#2f5597`) and reload: every button changes. Then set your computer to dark mode and check the "Money in" green still reads well.


## Polish pass: less text, journal feel, more charts (2026-12-06)

### What we built

The page now feels calmer, like Apple's Journal app: soft cards with no hard outline, one big number at the top ("Safe to spend"), and far fewer words. The add form moved into a sheet that slides up from a round **+** button. Settings, backup, "Set a budget" and "New goal" stay closed until you tap them. There are four charts now, all drawn by hand with SVG (no more Chart.js from the internet): a donut of where the money went, a "pace" line comparing this month with last month, a calendar where darker days mean more spent, and bars for money in and out over six months. Long sentences in the app were cut to a few words (for example "$12 past the plan" instead of two sentences).

### New concepts

**SVG.** A way to draw pictures with tags, like HTML for shapes: `<circle>`, `<path>`, `<polyline>`, `<rect>`. The `viewBox` is the drawing's own grid (we draw on 320 × 150), and the browser stretches it to fit the screen, so it stays sharp at any size.

**An arc with `<path>`.** `M x y` moves the pen, `A r r 0 big 1 x y` draws a piece of circle to a new point. Each donut slice is one thick arc. `big` must be 1 when the slice is more than half the circle, or the browser takes the short way round.

**`<dialog>`.** A built-in pop-up. `showModal()` opens it on top of the page and dims the rest (`::backdrop`), `close()` hides it, and Escape closes it for free. We listen to its `close` event to forget a half-done edit.

**`<details>` and `<summary>`.** A built-in open/close box with no JavaScript at all. Good for things you need once in a while.

**`color-mix()`.** Mixes two colours in CSS: `color-mix(in srgb, var(--accent) 38%, var(--card))` is 38% navy, 62% card colour. It gives the calendar four shades of the same ink, so the theme stays navy only.

### Files changed

- `charts.js` (new): draws the donut, the pace line, the calendar and the six-month bars.
- `logic.js`: new pure functions `donutArcs`, `monthlyTrend`, `dailySpending`, `runningTotal`, `heatLevel`; shorter messages in `safeToSpendDetail`, `budgetStatusText`, `goalPlanText`, `splitRowText`.
- `tests.js`: 5 new tests for the chart data, and the message tests updated to the shorter words.
- `app.js`: draws the charts, opens and closes the sheet, shows "Saved" in a small toast, compact "▲ $12" comparison rows.
- `index.html`: new layout (hero card, chart cards, sheet, + button), Chart.js script removed, and the page's security rule (CSP) no longer allows the CDN.
- `style.css`: a "polish pass" block at the end that overrides the older look.

### Decisions

- Removed Chart.js instead of keeping it: it needed internet, and drawing four simple charts ourselves is about 150 lines and a good lesson.
- The calendar starts on Sunday (like most Quebec calendars).

### Try it yourself

In `charts.js`, change the donut's `'stroke-width': 26` to `14` and reload. Then try making the six-month chart show 12 months (hint: the last number in `monthlyTrend(entries, viewedMonth, 6)`).

### Quiz

1. Why does `donutArcs` use cents instead of the rounded `percent`?
2. What happens to the sheet when you press Escape while editing an entry?

Answers

1. Rounded percents can add up to 99 or 101, which would leave a gap or an overlap in the ring. Cents always add up exactly.
2. The browser closes the `<dialog>`, its `close` event fires, and `resetForm()` forgets the edit.

## Task 5.1: Fair vs last month (2026-12-10)

### What we built
The "vs last month" card used to compare the first few days of this month with ALL of last month, so early in the month you always looked like you'd spent much less. Now, for the current month, it compares the same days: on December 10 it says **vs November 1–10** and only counts November's entries from day 1 to 10. Looking back at an older month still compares whole months ("vs September"). The pace chart already did this; now the category list agrees with it.

### New concepts

**Filtering by a piece of the date.** Dates are text like `2026-11-25`. `entry.date.slice(8, 10)` takes characters 8 and 9, the day ("25"), and `Number(...)` turns it into 25 so we can compare it with `<=`.

**Short months take care of themselves.** On March 31 we keep February entries with day ≤ 31, which is all of February. No special case needed: the simple rule already gives the fair answer.

**`null` as "not this case".** `renderComparison` gets the day number for the current month, or `null` for a past month. One `if (dayNumber === null)` picks the whole-month comparison.

### The important lines
```js
function entriesUpToDay(entries, dayNumber) {
  return entries.filter((entry) => Number(entry.date.slice(8, 10)) <= dayNumber);
}
```
Keeps only last month's entries from day 1 up to today's day number.

### Files changed
- `logic.js`: `entriesUpToDay`, `fairCompareTitle`.
- `app.js`: `renderComparison` filters last month when you're on the current month.
- `tests.js`: 2 new tests (133 in total).

### Decisions
- Only the comparison card changed. The budget rollover still uses the whole previous month, because what's left over from a budget is about the full month.

### Quiz
1. Today is Dec 10. Last month you spent $20 on Nov 1 and $500 on Nov 25. This month, $30 so far. What does "All spending" show?
2. Why don't we need special code for March 31 vs February?

Answers

1. ▲ $10. Only the $20 from Nov 1 counts (Nov 25 is after day 10), and $30 − $20 = $10.
2. Every February day is ≤ 31, so the filter keeps the whole month, which is the fair comparison anyway.

## Task 5.2: Bills and subscriptions (2026-12-10)

### What we built
A new **Bills** card lists what comes back every month or every year: phone, Spotify, bus pass, a yearly antivirus. Each bill shows its amount and when it's due next ("Tomorrow", "In 3 days", or a date). At the top, one calm line adds them up: "About $312 a year, or $26 a month". "New bill" asks for a name, an amount, month or year, and the next due date. Bills are saved in this browser and go into your backup file too.

### New concepts

**Counting from a fixed start, not from the last answer.** A bill due on Jan 31 is due Feb 28 next (February is short). If we then added one month to Feb 28, we'd get Mar 28, and the bill would stay stuck on the 28th forever. So `nextDueDate` always counts from the date you typed: first date + 1 month, + 2 months, and so on. `addMonths` picks the same day, or the month's last day if it doesn't have that day.

**A loop with a safety limit.** `while (due < today && count < 1200)` keeps adding periods until the date reaches today. The `count < 1200` part (100 years of months) guarantees the loop ends, even with a strange date.

**Backward compatible backups.** Backups now have a `bills` part. Older backup files don't have one, so `cleanBills` treats "missing" as an empty list. Older copies of the app simply ignore the new part, which is why the backup version could stay at 2.

**Event delegation (again).** All the Remove buttons share one click listener on the list. `event.target.closest('button[data-id]')` finds which button was pressed, and `data-id` says which bill.

### The important lines
```js
while (due < todayIsoDate && count < 1200) {
  count += 1;
  due = addMonths(bill.firstDue, count * step);
}
```
`step` is 1 for a monthly bill and 12 for a yearly one. Dates like "2026-12-15" can be compared with `<` as text because they're written biggest unit first.

### Files changed
- `logic.js`: `addMonths`, `nextDueDate`, `billYearlyCents`, `upcomingBills`, `dueText`, `billsTotalText`, `validateBillInput`, `cleanBill`, `cleanBills`; bills in `buildBackup`, `parseBackup` and `importSummary`.
- `storage.js`: `loadBills`, `saveBills` (key `budget-app.v1.bills`).
- `app.js`: `renderBills`, the form and the Remove buttons, bills in export and import.
- `index.html`, `style.css`: the Bills card.
- `tests.js`: 5 new tests (138 in total).

### Decisions
- **Bills didn't change "Safe to spend" at first.** That number already counted the "Bills" budget category, and counting both would subtract bills twice. Linked in Dec 2026: see "Bills and bank import fixes".
- **Remove has no "are you sure?".** A bill takes 10 seconds to add back, unlike a goal with its savings history.
- **The total says "about"**, because monthly bills times 12 is a close estimate (prices change, you might cancel).

### Quiz
1. A monthly bill was first due on Oct 31. Today is Dec 1. When is it due next?
2. Why is it safe to compare `due < todayIsoDate` as text?

Answers

1. Dec 31: counted from Oct 31 (+2 months), not from Nov 30.
2. "YYYY-MM-DD" puts the year first, then the month, then the day, all with the same number of digits, so alphabetical order is the same as date order.

## Task 5.3: Calm month recap (2026-12-10)

### What we built
During the first week of a month, a small card appears under "Safe to spend": **November in short**. It says where most of the money went ("Most went to 🍔 Food ($120)") and then only good things that are true: what you kept, if you spent less than the month before, how many budgets you stayed within, what you put toward goals. A hard month still gets one honest, kind line: "You logged 12 entries. Keeping track is the hard part." "Got it" closes it until next month.

### New concepts

**Only true good news.** The recap never says what went badly. That isn't hiding anything: every number is still on the page. It's a choice about what the app points at. Each sentence is only added when its fact is true (`if (beforeOut > 0 && totals.outCents < beforeOut)`), so it's never fake praise.

**Remembering a dismissal.** "Got it" saves last month's key ("2026-11") in localStorage. Next month, last month becomes "2026-12", which isn't the saved key, so the new recap shows. One small value does the job of a whole "seen" list.

**Testing with a pretend clock.** The card only shows in the first week, so the browser test sets the page's clock to Dec 3 (`page.clock.setFixedTime`) instead of waiting for the 1st.

### The important lines
```js
return day <= RECAP_DAYS && lastMonthEntries.length > 0 && dismissedKey !== lastKey;
```
Three conditions for showing the card: first week, something to talk about, and not closed yet for that month.

### Files changed
- `logic.js`: `RECAP_DAYS`, `showRecap`, `monthRecap`.
- `storage.js`: `loadRecapClosed`, `saveRecapClosed` (key `budget-app.v1.recap-closed`, not in backups: it only hides a card).
- `app.js`: `renderRecap` and the "Got it" button. `index.html`, `style.css`: the card.
- `tests.js`: 3 new tests (141 in total).

### Decisions
- **First 7 days, not only the 1st.** Plenty of people won't open the app on the 1st.
- **Budgets are judged against what you set, not the rollover amounts.** Simpler to explain, and it can only make the recap more modest.

### Quiz
1. It's January 4 and you closed the recap on December 2. Does the January recap show?
2. Why does `monthRecap` add a "You logged N entries" line only when `wins` is empty?

Answers

1. Yes. You closed "2026-11" (November's recap). In January, last month is "2026-12", a different key.
2. So there's always one true, kind sentence, but it doesn't crowd out real wins when there are some.

## Task 5.4: Bank CSV import (2026-12-10)

### What we built
Settings > **From your bank**: pick the CSV file you downloaded from your bank's website. The app guesses which column is the date, the amount and the description (it knows French and English column names like "Montant", "Retrait", "Dépôt"), and you can change any guess. It handles banks with one amount column (spending as -12.50) and banks with two (withdrawals and deposits, like Desjardins). A preview shows the first lines as they'll be added, and a count: "12 new · 30 already here · 1 unreadable". Import adds the new ones as "Other"; tap one to give it a category. Importing the same file twice adds nothing the second time. The file never leaves your browser.

### New concepts

**CSV, and why "just split on commas" breaks.** A description can contain a comma: `"TIM HORTONS, MONTREAL"`. CSV puts such cells in quotes, and a quote inside quotes is written twice (`""`). `parseCsv` reads one character at a time and remembers whether it's inside quotes, so commas in quotes stay part of the text. It also picks the separator (`,` `;` or tab) by counting which appears most in the first line, because French Excel uses `;`.

**Amounts written many ways.** "-12.50", "(12.50)" (accountants' minus), "12.50-", "1 234,56 $" (French). `parseBankAmount` removes `$` and spaces, notes the sign, then treats the last `.` or `,` followed by 1 or 2 digits as the decimal point. Any other `.` or `,` separates thousands.

**Ambiguous dates.** Is 03/04/2026 March 4 or April 3? Nobody can tell from one date. `guessDateOrder` looks at several: a first part above 12 can't be a month, so it's day/month. If nothing settles it, it guesses day/month (common in Quebec) and you can switch it in the menu.

**Counting duplicates instead of just checking.** Two $3.25 Tim Hortons on the same day are two real coffees. If we only asked "is there already a $3.25 Tim Hortons that day?", the second coffee would be skipped the first time. `onlyNewItems` counts: the app has 0, the file has 2, so 2 are new. Next time the app has 2 and the file has 2, so 0 are new.

### The important lines
```js
if ((have.get(k) || 0) > 0) {
  have.set(k, have.get(k) - 1);
  alreadyHere += 1;
} else fresh.push(item);
```
Each line in the file "uses up" one matching entry already in the app. Only lines with nothing left to match are new.

### Files changed
- `logic.js`: `parseCsv`, `parseBankAmount`, `parseBankDate`, `guessDateOrder`, `guessBankColumns`, `bankRowsToItems`, `onlyNewItems`.
- `app.js`: the file picker, the column menus, the live preview and Import.
- `index.html`, `style.css`: the "From your bank" part of Settings.
- `tests.js`: 6 new tests (147 in total), including a Desjardins-style file with two amount columns.

### Decisions
- **Imported lines get the category "Other".** Guessing "Food" from "IGA" would be wrong often enough to be annoying; you fix categories in a tap.
- **Limits: 1 MB and 5,000 lines** per file, so a wrong file can't freeze the page.
- **No bank connection.** Paid bank-sync services see your login and every transaction. A CSV you download yourself shares nothing.
- **Not tested with a real bank file** (I only had made-up examples). If your bank's file doesn't read right, send me its column names (not the numbers).

### Quiz
1. Your bank writes amounts like `45,10` and the first line is `Date;Description;Montant`. Which separator does `parseCsv` choose, and what is 45,10 in cents?
2. You import a file, then download a new file from your bank that overlaps by one week. What happens to that week?

Answers

1. `;` (it appears twice in the first line, `,` doesn't appear). 4510 cents: the comma followed by two digits is the decimal point.
2. Those lines match entries already in the app, so they're counted as "already here" and skipped. Only the new days are added.

## Task 5.5: Quick add from recent (2026-12-10)

### What we built
When you open the + sheet to add an expense, your last few different expenses show as small chips under Out / In: "🍔 Coffee $3.25", "🚌 Bus $3.75". Tap one and it's logged again for today, with the same category, note and amount, and the sheet closes. A coffee now takes one tap. The chips hide when you edit an entry or switch to In.

### New concepts

**"Different" needs a definition.** Two coffees on different days are the same kind of expense. `recentExpenses` builds a key from category + note (lowercase, no extra spaces) + amount, and keeps only the first time it sees each key. Because the list is sorted newest first, the first time is the most recent one.

**A `Set` to remember what we've seen.** `seen.has(key)` answers "did we already keep one like this?" quickly. `seen.add(key)` remembers it.

**`break` to stop early.** Once 4 chips are found, `break` ends the loop. No need to look through years of entries.

**Chips that scroll sideways.** `display: flex` lines them up, `overflow-x: auto` lets a long row scroll left and right on a phone, and `white-space: nowrap` keeps "Coffee $3.25" on one line.

### The important lines
```js
const key = [entry.category, entry.note.trim().toLowerCase(), entry.amountCents].join('|');
if (seen.has(key)) continue;
```
"Coffee" and "coffee " count as the same expense, but a $4.10 coffee is a different chip from a $3.25 one.

### Files changed
- `logic.js`: `recentExpenses`, `recentLabel`.
- `app.js`: `renderRecentRow` (called from `setType`, so it follows Out / In) and the tap handler.
- `index.html`, `style.css`: the chip row.
- `tests.js`: 1 new test (148 in total).

### Decisions
- **One tap saves right away**, no "are you sure". If it was a mistake, tap the entry and Delete.
- **4 chips**, so they fit on a phone screen without scrolling most of the time.

### Quiz
1. You logged "Coffee $3.25" yesterday and "coffee $3.25" today. How many coffee chips show?
2. Why is `renderRecentRow` called inside `setType` instead of only when the sheet opens?

Answers

1. One: the key ignores capitals and extra spaces.
2. So switching to In hides the chips (and back to Out shows them) without any extra code.


## Its own look: "receipt" (2026-12-11)

Pocket Budget used to wear the same navy theme as every other app. Now it looks like a till receipt on a counter: warm paper, black print, every amount in a typewriter-style font, dashed lines, and copper buttons (the colour of an old Canadian penny). The month card at the top is the receipt itself, with a torn zigzag bottom edge. Money in stays green, and there's still no red anywhere.

### New concepts

**A monospace font for money.** In a monospace font every character is the same width, so `$12.50` and `$98.00` line up in a column, like on a real receipt. `--mono` lists fonts already on the phone or computer (`ui-monospace`, Menlo, Consolas...): the browser uses the first one it finds. Nothing to download, so it still works offline and when you open `index.html` straight from the folder.

**A CSS mask.** `mask` decides which parts of an element show. On `.card.hero`, a `conic-gradient` draws one triangle "tooth" at the bottom, and repeating it every `2 x --tooth` makes the zigzag. The card's shadow would be cut by the mask, so that card has none.

**Content from CSS.** `.safe-box::before { content: "* * *" }` adds the row of stars without touching the HTML. The second line, `content: "..." / ""`, gives it an empty text for screen readers, so they don't read "star star star". Browsers that don't understand the `/` keep the first line.

**Checking contrast.** Every text colour was checked against the page, the cards and the text boxes with the WCAG formula (4.5:1 is the minimum for normal text). The lowest is grey on the page, 5.2:1. Money-in green was darkened a little (`#1b6e3f`) so it passes on the page too, not only on cards.

### Files changed

- `style.css`: the palette at the top, then a "receipt" section at the very end (later rules win): headings and amounts in `--mono`, dashed lines, the torn edge, the stars, a press effect, the receipt "printing in", and dashed boxes for empty lists.
- `index.html`: a tab icon and the browser bar colour.
- New: `icon.svg`.

### Quiz
1. Why put the receipt rules at the END of style.css?
2. Why is no font downloaded for the receipt look?

Answers

1. When two rules are equally specific, the later one wins. Putting them last means they override the older styles without editing them.
2. The app must work by opening index.html directly, even offline. The monospace fonts are already on every phone and computer.

### Exercise
Change `--tooth` from 9px to 5px in `.card.hero`. Which looks more like a real receipt to you? Keep the one you prefer.

## Three things to start (2026-12-11)

**Why:** someone new sees "Safe to spend $0.00" and a lot of empty cards. Three steps show the order that makes the app useful: an entry, a limit, a goal.

**How it works**
- `logic.js`: `firstSteps({ entryCount, budgetCount, goalCount })` says which steps are done, and `showFirstSteps(steps, hidden)` says whether the card shows. Pure functions, tested in `tests.js`.
- `storage.js`: `loadFirstStepsHidden()` / `saveFirstStepsHidden()` remember Hide.
- `app.js`: `renderFirstSteps()` runs inside `render()`, so saving an entry, a limit or a goal ticks the step right away. "Add your first entry" just calls `addButton.click()`: the same thing as pressing +, no copy of the code.

**Exercise:** add a fourth step, "Add a bill", done when `bills.length >= 1`, and have its button scroll to `bills-title`. You'll touch logic.js, app.js and tests.js. (Then change "Three things to start" to "Four things to start"!)

## The punch card (2026-12-11)

**What you see:** under Goals, a card like a café's loyalty card with eight circles: first entry, a week in a row, a goal, goal reached, under budget, spent less, three months saving, 100 entries. Each habit you earn gets a hole punched through the card. A new one is announced once ("New punch: Under budget.").

### New concepts

**Work it out, don't save it.** No punch is ever stored. `punchCard()` looks at your entries, goals and budgets every time and decides. Delete the entries that earned a punch and the punch goes away too. Saved badges can drift away from the real data; worked-out ones can't.

**Only finished months count.** "Under budget" and "Spent less" skip the month you're in: on the 3rd, you've spent almost nothing, which would be an unfair win. Month keys like "2026-11" compare as text, so `key < todayKey` means "before this month".

**Remembering only what's needed.** The one thing saved is the list of punches you've already seen (`budget-app.v1.punches-seen`), so a new one is announced once. If that list was never saved, we save the current punches quietly instead of announcing them all.

**A hole you can see through.** A punched circle gets the page's background colour (`--background`) and an inner shadow, so it looks cut out of the card rather than coloured in.

### Files changed
`logic.js` (longestEntryStreak, punchCard, newPunches), `tests.js` (6 tests), `storage.js` (seen punches), `index.html`, `app.js` (renderPunchCard), `style.css`.

### Exercise
Add a ninth punch, "No-spend weekend": a finished Saturday and Sunday in a row with no expense on either day. Write the test first. Careful: a weekend with no entries at all might just mean you didn't open the app. Is that fair to count?

## Price watcher for bills (2026-12-11)

**What you can do now:** if you add a bill (say Spotify, $10.99) and later
log or import a payment whose note has "Spotify" in it for more ($12.99), a
small slip appears above your bills: the old price crossed out, the new one,
and what that costs you in a year. Press **Update to $12.99** to fix the bill,
or **Not a price change** to hide that slip.

**Concepts**

- **Compare what you planned with what happened.** The bill is the plan; the
  entries are what really left your account. The watcher only reads both, so
  it can't break anything.
- **Matching words, not letters.** `wordsOf` lowercases, drops accents and
  punctuation, and puts a space at each end. Then " phone " is looked for
  inside " phone bill fido ", which finds it, but not inside " headphones ".
  Without the spaces, "Phone" would match "Headphones".
- **Sanity limits.** A payment older than about one period, or over 3 times
  the bill, is ignored: it's probably not the same subscription.
- **Remember a "no".** The ids you dismiss are saved in localStorage (last 200
  only), so the same slip doesn't keep coming back. A NEW higher payment next
  month still shows, because it has a new id.
- **Text from the bank is never HTML.** The note comes from you or from a
  bank file, so it goes in with `textContent`, never `innerHTML`.

**Files changed**

- `logic.js`: `wordsOf`, `paymentMatchesBill`, `priceIncreases`, `billWithAmount` (+ 4 tests).
- `storage.js`: `loadPriceDismissed`, `savePriceDismissed`.
- `index.html`: the `#price-alerts` list in the Bills card.
- `app.js`: `renderPriceAlerts` and its click handler.
- `style.css`: the correction slip.

**Try it by hand**

1. Add a bill: Spotify, 10.99, every month.
2. Add an expense of 12.99 with the note "Spotify".
3. The slip shows above the bills. Press **Update to $12.99**: the bill now says $12.99 and the slip is gone.
4. Add another expense of 14.99 "Spotify", then press **Not a price change**: it stays hidden after a reload.

**Exercise:** right now only price INCREASES show. Add a test for a price that
went DOWN (a cheaper plan), then change `priceIncreases` (or write
`priceDecreases`) so it returns those too, with a `direction` field.


## Goal pictures (2026-12-11)

Savings goals now have a little drawing that fills up as you save.

### New concepts

**SVG paths.** An SVG `path` is a list of pen moves on a grid: `M7 3` moves the pen to (7, 3), `h10` draws 10 to the right, `v3` draws 3 down, `z` closes the shape. Every picture in `GOAL_PICTURES` is one such line on a 24 × 24 grid, so there are no image files to load.

**clipPath.** A clip path is a stencil: only the part of a drawing inside it shows. We draw the shape twice. The outline shows in full; the filled copy is clipped to a rectangle that starts at the bottom and is `goalFillHeight(percent)` units tall. At 50% the rectangle is 12 units high, so the bottom half is filled.

**createElementNS.** HTML elements come from `document.createElement`, but SVG elements live in their own "namespace". `document.createElementNS('http://www.w3.org/2000/svg', 'path')` makes a real SVG path; the plain version makes an element the browser won't draw.

**Whole words.** `guessGoalPicture` splits the name into words first, so "Scarface poster" doesn't get a car just because "car" is inside "Scarface".

### Files changed

- `logic.js`: `GOAL_PICTURES`, `guessGoalPicture`, `goalPictureFor`, `goalFillHeight`; `cleanGoal` keeps a valid `picture` (or null).
- `tests.js`: 2 new tests, and `makeGoal` now includes `picture: null`.
- `app.js`: `makeGoalPicture`, the picture choice in the goal form.
- `index.html`, `style.css`: the select and the picture's look.

### Try it yourself

Add a "concert" picture (a music note, for example) to `GOAL_PICTURES` and the words "concert" and "show" to `GOAL_PICTURE_WORDS`. Add a test line for it first.

## Leftover growth card (extra, marathon, Dec 11)

### What we built

When this month's "Left" is above zero, a small card under the totals asks "What if you set $250.00 aside every month?". It shows what putting that same amount aside at the end of every month could add up to after 1, 5, 10 and 20 years, at the same two example rates as task 4.4 (3% and 6%), next to "You put in", the plain total with no growth. The gap between the two is the growth. When "Left" is zero or below, the card simply isn't there: no message, no lecture. Like task 4.4, the numbers are examples, not predictions.

### Concept: compound growth month by month

Task 4.4 grew ONE amount once a year. Here new money arrives every month, and each month's money starts growing from the day it goes in. So the app walks through the months one by one:

```js
for (let month = 1; month <= years * 12; month += 1) {
  balance = balance * (1 + monthlyRate) + monthlyCents;
}
```

Each turn: what's already there grows by one month, then this month's amount is added (at the END of the month, so it doesn't grow yet that month).

**Which monthly rate?** 6% a year is NOT 0.5% a month: twelve months at 0.5% give 6.17%, a bit too much. The honest monthly rate is `(1 + r)^(1/12) - 1`: twelve months at that rate give exactly `1 + r`. For 12% a year that's 0.949% a month, not 1%.

**The loop vs the formula.** Maths has a shortcut that gives the same answer in one line, the future value of regular deposits:

FV = P × ((1 + i)^n − 1) / i

where P is the amount each month, i the monthly rate and n the number of months. We use the loop because you can follow it month by month (add a `console.log(balance)` inside and watch it grow). The formula is just the loop added up in advance.

**Rounding once.** `balance` keeps all its decimals until the end, then `Math.round` turns it into whole cents. Rounding every month would add 240 tiny errors over 20 years.

### Checked by hand

$100 a month at 12% a year for 1 year:

i = 1.12^(1/12) − 1 = 0.0094888

FV = 100 × (1.12 − 1) / 0.0094888

FV = 100 × 12.6465 = $1,264.65 (you put in $1,200, so $64.65 is growth)

That's the test `monthlyGrowth(10000, 12, 1) === 126465`.

### Files changed

- `logic.js`: `monthlyGrowth` and `leftoverRows`, right after task 4.4.
- `tests.js`: 5 new tests (0% equals the plain sum, the hand-checked case, rounding, bad input, the rows).
- `index.html`: the `leftover-card` section under the month totals.
- `app.js`: `renderLeftoverCard`, called at the end of `renderSummary`.

### Try it yourself

Change the loop so the money goes in at the START of each month (add it first, then grow). Will $100 a month at 12% for 1 year come out a little more or a little less than $1,264.65? Guess, then check with a test.


## UI pass (Dec 2026)

A look-and-feel pass: no money maths changed. The month card now has one number that clearly wins, each savings goal shows a stamped word for where it stands, and buttons and motion got small craft fixes.

### New concepts
- **Visual hierarchy.** The eye goes to the biggest, darkest thing first. "Safe to spend" grew (`clamp(2.8rem, 13vw, 4rem)`) and In / Out / Left lost their grey boxes, so they read as the small print under the total, like on a real receipt. `clamp(min, preferred, max)` picks a size from the screen width but never goes past the two limits.
- **A state computed in logic.js, drawn in CSS.** `goalStatus(goal, key, createdKey)` returns one of four words: `'reached'`, `'empty'` (not started), `'behind'` or `'on-track'`. It only reads the existing goal maths (`goalMonthlyPlanCents`, `goalAddedInMonth`). It judges LAST month, because on the 1st of every month nobody has added money yet and every goal would look behind. app.js puts `is-<state>` on the goal's `<li>`, and CSS sets one variable, `--state`, that colours both the stamp and the bar.
- **Never colour alone.** Each stamp also prints its word ("On track", "Catching up", "Reached", "Not started"), so someone who can't tell green from amber still knows. Amber (`--behind`) is new: #7d5a00 on paper (6.2:1) and #e6bf55 in dark mode (9.9:1). Still no red anywhere.
- **Motion tokens and `prefers-reduced-motion`.** `--dur-fast`, `--dur` and `--ease` live in `:root`, so every movement in the app has the same speed and feel. All transitions now sit inside `@media (prefers-reduced-motion: no-preference)`, so people who asked their phone for less motion get none. The bouncy punch-card easing was swapped for the calm one, and the receipt "print in" now only animates transform and opacity (the two cheap things to animate).
- **`@media (hover: hover)`.** Hover colours only apply on devices with a real mouse. On a phone, `:hover` sticks after a tap, so a row stayed highlighted.

### Files changed
- `logic.js`: `goalStatus` and `GOAL_STATUS_WORDS` (exported for tests).
- `tests.js`: 3 tests for the four goal states.
- `app.js`: `renderGoals` adds the state class and the stamp; "Reached! Nice work." became "Nice work." since the stamp already says Reached.
- `style.css`: amber token, motion tokens, bigger total, goal stamps, hover gating, focus rings on `summary` and links, 44px tabs / month arrows / recent chips.
- `index.html`: clearer empty messages for goals and budgets (they now say what to tap).

### Try it yourself
Make a goal of $300 due in three months and add nothing: it says NOT STARTED. Add $1: it says ON TRACK (it was made this month, so there's no full month to judge yet). Then, in `tests.js`, write a test for a goal made in September that got only $5 in October, seen in November. Which stamp do you expect?

### Fix: goals ahead of schedule (Dec 2026)
`goalStatus` first said "Catching up" for a goal that was well ahead but got nothing last month, because it only checked last month's share. It now first asks: is what's left per month still no bigger than the pace set when the goal was made? If yes, you're on track, whatever happened last month. Exercise: write a test where a goal falls behind its first pace and check it says "Catching up".

Follow-up: `scrollIntoView({ behavior: "smooth" })` now goes through `scrollMotion()`, which answers "auto" (an instant jump) when the device asks for reduced motion. Smooth scrolling counts as motion too.

## Bug hunt (Dec 2026)

A check of the pure logic, looking hard at dates, months, CSV files and the practice-wallet maths. Three real bugs, each shown first by a test that failed, then fixed at the root.

1. **A French CSV with every cell in quotes came in as one big column.** `parseCsv` picks the separator (`,` `;` or tab) by counting which appears most on the first line. It counted the commas INSIDE the quotes too: `"05/12/2026";"Café, croissant, jus";"-12,50"` has 3 commas (text and a decimal comma) but only 2 real `;`, so it picked the comma and the app said "This doesn't look like a CSV". Fix: remove the quoted parts before counting. And on a tie (as many `;` as `,`), `;` wins, because a file uses `;` precisely when its amounts use the comma as the decimal mark. Tests: "parseCsv: a French file with every cell in quotes still splits on ;" and "parseCsv: as many ; as , on the first line means ;".
2. **A date with a time after it was "unreadable".** Some exports write `2026-12-05T14:32:00` (the ISO format). `parseBankDate` split on `/ - . space`, so the third part was `05T14:32:00`, not a number, and the line was skipped. A space before the time already worked. Fix: drop everything from the `T` on when the text starts with a year-month-day. Test: "parseBankDate: a date with a time after it ... keeps the date".
3. **"vs February 1–30".** On March 30 the fair comparison uses ALL of February (it only has 28 days), which was already right, but the title still said "1–30". Fix: `fairCompareTitle` now takes how many days the other month has and never names a day past it. app.js passes `daysInMonth(last month)`. Test: "fairCompareTitle never names a day the other month does not have".

**Also checked and fine (now with tests):** Feb 29 yearly bills (back on Feb 28, then Feb 29 in leap years), whole "days away" across the November time change, a $0.00 bank line is skipped, importing the same file twice adds nothing, average cost after partial and full sells, a sell of more shares than owned is dropped when loading the wallet, rollover from December into January, and safe to spend on Feb 29. The tests also pass with the computer set to other time zones (`TZ=America/Toronto node tests.js`, `TZ=Pacific/Kiritimati node tests.js`).

**Concept: a "heuristic".** Guessing the separator from the first line is a heuristic: a rule of thumb that is right most of the time, not a proof. Heuristics need tests for the tricky cases (quotes, ties), because those are exactly where a rule of thumb breaks.

**Try it yourself.** Some banks print money out as `12.50 DR` and money in as `12.50 CR`. Write a test showing what `parseBankAmount('12.50 DR')` gives today. Then decide: should the app understand it? (Hint: look at how the `-` at the END of `12.50-` is handled.)

## Bug hunt 2: the screens (Dec 2026)

The first hunt checked the maths in `logic.js`. This one checked the screens and what's around them: `app.js`, `practice.js`, `prices.js` (the internet) and `storage.js` (the browser's notebook). Each bug below was shown first (a failing test, or a step-by-step story you can repeat by hand), then fixed at the root.

1. **Two open tabs could erase each other's entries.** Every tab loads the list once and later saves the WHOLE list. Open the app in tab A and tab B, add "Lunch" in A, then add "Bus" in B: B saves its old list plus "Bus", and "Lunch" is gone for good. Fix: the browser fires a `storage` event in the other tabs whenever one tab saves. `app.js` and `practice.js` now listen for it, reload from storage and redraw. `isAppStorageKey` (storage.js) decides which saves are ours. Test: "isAppStorageKey: only this app's keys...".
2. **A price request could hang forever.** `fetch` has no time limit. On a bad connection the Look up button stayed grey on "Looking up SPY..." until a reload. Fix: `getQuote` races Finnhub against a 15-second timer (`Promise.race`) and gives a calm "taking too long" message. Tests: "getQuote gives up on a request that never answers" and "...body never finishes" (both failed before: the test gave up waiting).
3. **Buying at an old price.** Look up SPY, then press "Refresh prices": your holdings showed the new price, but the Look up card and Buy still used the old one. Fix: `newestQuote` (prices.js) swaps in the newer saved price each time the tab redraws. Test: "newestQuote keeps the newer of the shown price and the saved one".
4. **"Goal deleted" when nothing was saved.** Deleting a goal, removing a budget, updating a bill from a price slip and "Start over" on the practice wallet said they worked even when the browser refused to save (storage full or blocked), so the item came back on the next visit. They now use the same "for now, but this browser would not save it" message as everything else (Start over changes nothing at all, like a trade).
5. **Bank CSV: a file that can't be read did nothing at all**, and if you picked a second file before the first finished loading, the first one could arrive last and replace it. Fix: a `try/catch` with a message, and "is this still the file you picked?" after the wait.

**Checked and fine (now with tests):** broken saved text for every key (`{not json`, `null`, a number, a list where an object goes) loads as empty or the defaults; blocked storage loads defaults and every save answers `false`; full storage keeps what was saved before; a non-JSON or 500 answer from Finnhub gets a calm message. Every bit of text you type or that comes from a file or Finnhub goes in with `textContent`, never `innerHTML` (the only `innerHTML` left is `= ''`, which just empties a list).

**Concept: the "storage" event.** localStorage is shared by every tab of the same site, but each tab's variables are its own. When one tab writes, the browser sends a `storage` event to the OTHER tabs (never to the one that wrote), with `event.key` saying which key changed. That's the signal to reload.

**Concept: `Promise.race`.** It takes several promises and settles with whichever finishes first. Racing a request against a timer is the classic way to give a request a time limit.

**Try it yourself.** Open the app in two tabs side by side. Add an entry in one and watch the other redraw. Then open `prices.js`, change `QUOTE_TIMEOUT_MS` to `1`, add a Finnhub key and look up a ticker: you should see the "taking too long" message. Put it back to `15000` after.

## Map of the code (Dec 2026)

Read the files in this order. Each line says what the file does, then the one function worth reading first.

1. `logic.js`: all the money maths as pure functions (amounts in cents, months, budgets, goals, bank CSV, punch card). Read `parseAmountToCents` first (why we never use parseFloat for money), then `safeToSpend`.
2. `storage.js`: the only file that touches localStorage; every load is checked so broken data can't blank the page. Read `loadEntries`.
3. `app.js`: the budget screens. Every change saves the whole list and redraws everything. Read `render` (the list of everything drawn), then `handleSubmit` (adding or editing an entry).
4. `charts.js`: the four charts, drawn by hand in SVG from numbers logic.js already worked out. Read `drawTrend`.
5. `prices.js`: the only file that talks to the internet (Finnhub prices, with a 15-second timeout). Read `getQuote` (Promise.race).
6. `practice.js`: the "Practice investing" tab, kept apart so app.js stays smaller. Read `priceFor` (saved price, then Finnhub, then a sample).
7. `index.html`: the page; the script tags at the bottom load the files in this order: logic, charts, storage, app, prices, practice.
8. `style.css`: the "receipt" look. Read the colour tokens at the top.
9. `tests.js`: over 200 checks, mostly for logic.js. Read the `parseAmountToCents` tests.

## Bug hunt 3: data and time (Dec 2026)

Three new questions this time: does a backup give back EXACTLY what you had, does the app hold up after a year of use, and does it notice that time passed? Two bugs, each shown first by a failing test.

1. **A page left open didn't notice the new day.** The page only redraws after you do something. Open it on Nov 30, leave the tab open on your phone, come back on Dec 1: it still said "This month" about November, with safe to spend worked out for "1 day left", and the first redraw (tapping an entry, say) showed November as "Looking back". *Why:* "which month am I showing" was decided once, when the page opened. *Fix:* `followToday` (logic.js) says which month to show after the date changed: if you were on "this month", follow today into its month; if you were looking back on purpose, stay. `render()` uses it, and `app.js` checks once a minute (and when you come back to the tab) whether the date changed, and redraws only then. Test: "bug hunt 3: a page left open follows the calendar into a new month".
2. **A long bank description didn't survive a backup exactly.** The bank CSV import cuts descriptions to 80 characters. When the cut landed just after a space, the note kept that space at the end; a backup trims notes, so the restored note was different from the one you had. When the cut landed inside an emoji, half an emoji was kept (a broken box). *Fix:* a small `cutText` (the same idea as in puzzle-grids) that never keeps half an emoji, then `trim()` after the cut. Tests: "bug hunt 3: a long bank description is cut without a space or half an emoji at the end", "...a bank-imported entry comes back from a backup exactly the same".
3. **A redraw wiped a half-typed "Add money" amount.** Found by a review of fix 1 and the two-tab fix: a redraw from another tab (even one that only refreshed practice prices) or at midnight rebuilt every goal card, so the amount you were typing and the cursor vanished. *Fix:* the `storage` listener now ignores the wallet, price and Finnhub keys (`isPracticeStorageKey` in storage.js; practice.js has its own listener for those), and `renderGoals` remembers each box's text and the cursor before rebuilding and puts them back (`depositsToKeep` in logic.js decides which). Tests: "bug hunt 3: a practice/price change in another tab does not redraw the main page", "...a redraw keeps half-typed "Add money" amounts, but not for a deleted goal".

**Checked and fine (now with tests):** export then import gives back entries, goals (pictures and deposits included), bills, budgets, settings and the wage unchanged; an old goal with no `picture` still loads; 5,000 entries over a year make a 0.7 MB backup (the limit is 5 MB) and the twelve months add up to the whole; the first visit shows zeros, never "NaN". Measured with 5,000 entries: everything `render()` works out takes about 20 ms, so nothing to speed up. 202 tests before, 212 now.

**Concept: a round trip.** Export, then import, then compare with what you started with. If anything differs (even an invisible space), the trip isn't exact, and every trip can lose a little more. A round-trip test is the cheapest way to catch it.

**Try it yourself.** In tests.js, copy the "export then import gives back every part" test and give one goal the name `'  Bike  '` (spaces around it). Run it. Does it still pass? Read `cleanGoal` to see why, then decide: is that a bug, or is trimming a name fine?

## Bug hunt 4: fuzzing (Dec 2026)

**What fuzzing is.** Instead of writing inputs by hand, a small program throws thousands of random, broken and weird ones at a function (emoji halves, right-to-left marks, null characters, 10,000-character lines, `1e400`, doubled separators) and checks that nothing crashes and every answer still makes sense. The random numbers come from `mulberry32`, a "seeded" generator: the same seed always gives the same numbers, so any failure can be repeated exactly.

Fuzzed: `parseCsv`, `parseBankAmount`, `parseBankDate`, `guessDateOrder`, `guessBankColumns`, `bankRowsToItems`, `parseAmountToCents`, `parseBackup` (random files and real backups with broken parts), plus the clean-up functions for goals, bills, budgets, settings and the practice portfolio. None of them crashed or returned `NaN`, and none took more than a millisecond or two on a 10,000-character line (some regexes can take minutes on inputs like `1,1,1,...x`; these don't).

**Bug found: a goal or bill name cut at 40 characters could end with a space or half an emoji.** `cleanGoal` and `cleanBill` did `name.trim().slice(0, 40)`. A 41-character name like 39 letters, a space and a letter was cut right after the space, so the name kept a space at the end; the next import trimmed it away, so the same goal read back as a different name each time. A cut through an emoji kept half of it (a broken box). It only happens with a backup or saved data edited by hand (the name box stops at 40 characters). Fix: the same one notes already had, `cutText(name.trim(), 40).trim()`. Tests: "bug hunt 4: a goal name cut at 40 characters...", "...a bill name...", "...goals and bills come back from a backup exactly the same".

Also added: a CSV round trip (random cells written the way a spreadsheet writes them, quotes and all, come back identical), a small seeded fuzz test, and a speed test for 10,000-character bank cells. 212 tests before, 218 now.

**Try it yourself.** In the fuzz test, change the seed `2026` to your birthday and run `node tests.js`. It should still pass. Then add `'1e5'` to `FUZZ_PIECES`: what does `parseBankAmount('1e5')` give, and is that what a bank file would mean?

## Accessibility pass 2 (Dec 2026)

The automatic checker (axe) already passed: every box had a label, every card a heading. This pass is what a person testing with only a keyboard and a screen reader would still trip on. Each fix is small; most live in app.js, the decisions that can be tested in logic.js.

- **Focus came back to nowhere.** Closing the add/edit sheet, deleting a goal, a bill or a budget, pressing Keep, Hide or Got it: each time, the button you were on vanished (the list is redrawn, or the button hides itself), so the browser dropped the focus at the top of the page. Now the sheet remembers what opened it and goes back there (finding the redrawn entry by its id), a delete lands on the next item's button (`neighbourAfterRemoval` in logic.js) or the list's heading, and Keep goes back to Delete.
- **Escape** backs out of "Delete for good?" (sheet, goals, wallet reset) like Keep, instead of closing everything.
- **Errors are tied to their box.** `showFieldError` marks the box `aria-invalid`, links the message with `aria-describedby`, and puts the cursor in it. The goal and bill checks now say which box is wrong (`field` in `validateGoalInput` / `validateBillInput`). "Pick a category" focuses the first category button.
- **Messages that were never heard.** "Goal deleted" and "budget removed" went into a box inside a closed `<details>`, which a screen reader can't read: they use the toast now. A message identical to the last one isn't read again by screen readers, so `freshMessage` adds an invisible space. The "Add money" notice is rebuilt on every redraw, so a hidden `#announcer` says it. The punch card's news line was `display: none` when empty, which takes it out of the accessibility tree; now it is only moved out of sight.
- **Tabs and arrow keys.** `role="tab"` promises Left/Right/Home/End; they work now (`tabIndexForKey`), and only the open tab is a Tab stop.
- Required boxes say so to screen readers (`aria-required`).

**Concept: focus management.** The focus is where the keyboard "is". When you remove or hide the element that has it, the browser doesn't move it somewhere useful; it gives up and starts over at the top. So whenever code hides or redraws the thing you just pressed, it should decide where the focus goes next.

**Left for you:** the big amount box in the sheet has no focus ring (`.sheet .amount-input:focus { outline: 0 }`), only its blinking cursor. That was a design choice; if you want a ring, remove that line.

**Try it yourself.** Make two goals, then with the keyboard only (Tab, Enter, Escape) delete the first one. Where does the focus land? Now read `focusAfterRemoval` in app.js and change it so it lands on the "New goal" box instead. Which do you prefer, and why?

### Review fixes

- **`CSS.escape(id)` in every `[data-id="..."]` selector.** An imported id holding `"` or `\` broke the selector, `querySelector` threw, and deleting that entry silently did nothing.
- **"Added $X" is announced after the save**, so a refused save is heard as the failure, not as success.
- **Escape only answers the question you are in** (`event.target.closest('.delete-confirm')`), not Escape typed in another goal's "Add money" box.
- **Removing a budget is said once** (the toast), not twice: two live regions with the same sentence are both read.

## Bills and bank import fixes (Dec 2026)

1. **Safe to spend ignored the Bills list.** With $600 of rent due on the 28th, it still said $100 a day. Now what is still to pay on this month's bills is set aside. An expense with the bill's name in its note takes off what you paid (half the rent leaves the other half). Without the name, category "Bills" and the exact amount also counts as the payment. One expense never pays two bills.
2. **Bank files with old accents.** Some files are Windows-1252, not UTF-8, and "Dépôt" came out broken, so its column wasn't recognised. `decodeBankText` reads UTF-8 first, and the older way only if some letters are unreadable and no accented letter came out right (one cut-off letter at the end of a UTF-8 file isn't enough).
3. **Files with no header could take the account number as the amount.** A guessed amount column must now show cents in one of the first 30 lines. If none does, the menu stays empty and says "Pick the amount column.". If the file has whole-dollar amounts and a balance with cents, the guess lands on the balance: check the preview.
4. **Look-alikes.** "coffee" typed by hand and "TIM HORTONS #123" from the bank are two different notes, so the same coffee counted twice. The preview now says "1 looks like an entry you already have (same day and amount)". It only warns: you delete the double yourself.

**Concept: two views of the same thing, take the bigger.** The Bills budget and the Bills list both describe your bills. Adding them would count the rent twice, so `safeToSpend` uses `Math.max(budget left, bills to pay)`.

**Choice: a bill stays set aside after its date, until you log the payment.** The first version dropped it the day after, so with $2,000 and an unpaid $600 rent, Dec 28 said $350 a day and Dec 29 said $666. If you never log your bills, "left" still contains the rent money all month, so keeping it aside is right for you too. The new month starts fresh.

**When it can still be too low:** a payment the app can't recognise (another amount without the name, or a category other than Bills without the name), a bill that cost less than its amount in the list (the rest looks like it's still to pay), a bill paid at the end of the month before, two bills with the same name, or a Bills budget with the rent logged under another category (imported lines start as "Other"). Putting the bill's name in the note and picking "Bills" fixes the payments the app didn't recognise. For a cheaper bill, remove it from the list and add it again with the new amount. **When it can be too high:** an expense in "Bills" that happens to cost exactly the same as an unpaid bill counts as its payment.

**Was open, done Jan 2:** files with no header and two columns (out and in) are now recognised, because no line fills both columns. Made-up files only: we still have no real one, so check the preview.

**Files:** `logic.js` (`billsDueThisMonthCents`, `safeToSpend`, `decodeBankText`, `guessBankColumns`, `lookAlikeCount`), `app.js`, `tests.js`. 222 tests before, 232 now.

**Try it yourself.** Add a bill due tomorrow and watch Safe to spend go down. Log an expense with the bill's name in the note: does the number change again? Then change that expense to half the amount: what is set aside now, and why?

## Design pass 3: order, columns, colours (Dec 2026)

A review of the real screens, filled with a month of entries, on a phone (390 wide) and a laptop (1366 wide), light and dark. Five things changed. Nothing saved changed shape.

1. **The "What if" table was cut off on a phone** ("$194,511.57" ran out of its card) and sat right under the hero. It now shows whole dollars and lives after Goals, where saving is the subject.
2. **The page was one strip about 7,000px long, even on a laptop.** Entries, the longest card, is now last (Settings sits just above it), so Plan, Goals and Bills are no longer buried under it. Because that puts Entries far down on a phone, the top card has a "See entries" link that jumps to it. On a window 960px wide or more, the cards sit in two columns. With no entry at all, "Spending days" and "Six months" stay hidden instead of showing an empty calendar and an empty chart.
3. **The donut and the Plan bars were still the old navy blues.** Three slices were too pale on the light paper and two too dark on the dark paper. They are now six stamp-ink colours (copper, teal, orchid, ochre, ink blue, warm grey), three darker and three lighter.
4. **Holes in cards.** An empty message kept a blank line under buttons; the wallet's Total had a stray dashed line beside it; "Get price" touched its text box.
5. **Words.** "You paid $12.99 on Yesterday" is now "yesterday"; the wallet says Press "Refresh" (the button's real name); a holding with no price says "not priced yet, press Refresh" instead of "worth ?"; a Plan row says "$118.10 left" (the limit is already on the line above); a goal's "What could this become?" and "Delete" share one row.

**Concept: two boxes and a grid.** In `index.html` the cards sit in two plain `<div class="column">` boxes: this month (up to Plan) and what you keep (Goals to Entries). On a phone the boxes just follow each other. From 960px, `display: grid` with `grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)` puts them side by side; `align-items: start` stops the shorter one from being stretched. The order in the HTML does not change, so a screen reader and the Tab key go through the cards exactly as on a phone. The first try was `columns: 2`, which pours cards like newspaper text. It looked the same, but the browser re-balances the two columns every time a card gets taller: opening "New bill" could throw the card you just clicked off the screen. With two fixed boxes a card never changes column.

**Concept: a media query by width.** `@media (min-width: 60rem) { ... }` only applies when the window is at least 60rem (960px) wide. Below that, the phone layout is untouched.

**Concept: one colour set for two themes, and colour-blind readers.** The category colours live in `logic.js`, not in the CSS tokens, so the same six are used in light and dark. A shape that carries meaning needs 3:1 against its background. To pass on near-white paper AND near-black paper, a colour has to be a middle tone, which leaves a narrow band of lightness. Inside that band the six still differ in lightness, not only in hue: three sit near the dark edge (Food, Transport, Bills) and three near the light edge (Fun, School, Other). About 1 person in 12 mixes up some hues, mostly red and green; to them a teal and a plum of the same lightness are the same grey-ish colour, but a darker slice next to a lighter one still reads.

**Concept: `:empty`.** `.form-message:empty` matches the paragraph only while it has no text at all. The moment app.js writes a message into it, the rule stops applying and the normal spacing comes back.

**Choice: the columns are fixed, not balanced.** The right column is usually longer (it holds Entries). That is the price for cards that stay where they are. Also in that media query: `max-width: min(66rem, calc(100% - 160px))` keeps 80px free on each side, so the round + button is never on top of a card.

**Concept: giving focus back.** `render()` rebuilds the entry list, so the button you clicked to edit an entry is thrown away and a new one is drawn. Focus that was on the old button falls back to the top of the page. `startEditing` now calls `.focus({ preventScroll: true })` on the new button right after `render()`; the sheet remembers it and returns there on Save or Escape. The `?.` before `.focus` means "only if the button was found".

**Concept: `:has()`.** `.delete-area:has(.delete-confirm)` matches the delete area only while the "Delete for good?" box is inside it. Then it takes the full row instead of being squeezed beside the link.

**Room for the amounts.** In, Out and Left side by side were too tight: the card scrolled sideways at 320px, and $12,500.00 broke in the middle on a laptop. Left now has its own row at every width. Under 400px, the tabs also drop under the title and the "What if" table uses slightly smaller text.

**Files:** `index.html` (cards moved, two ids, the two `.column` boxes on both tabs, the "See entries" link), `style.css` (the + button's place and shadow, the "Design pass 3" block at the end), `app.js` (`renderLeftoverCard`, `renderCharts`, the goal links row, the price slip sentence, focus in `startEditing`), `practice.js` (two sentences), `logic.js` (`CATEGORY_COLORS`, `budgetStatusText`), `tests.js` (one expected sentence). 232 tests before, 232 now.

**Try it yourself.** In `logic.js`, change `Fun` in `CATEGORY_COLORS` to a very pale colour like `#f3d9ea`, reload, and look at the donut in light mode: the slice almost disappears. Put the DevTools colour picker on it to read the contrast ratio, then find a pink that gets back above 3:1 in both light and dark mode. Then, in DevTools > Rendering > "Emulate vision deficiencies", pick Deuteranopia and check that you can still tell Fun from Transport.

<details><summary>Quiz: on a laptop, Goals is drawn at the top right, beside the top card. Does the Tab key go there second?</summary>

No. The grid only decides where the two boxes are drawn. The Tab key follows the order in the HTML: every card of the left box first (down to Plan), then Goals and the rest of the right box.
</details>

<details><summary>Quiz: are the new category colours written into a backup file?</summary>

No. An entry saves the category's name ("Food"). The colour is looked up in `CATEGORY_COLORS` each time the chart is drawn, so old backups show the new colours.
</details>

## Screenshot pass (Jan 2)
**The + button changed the Plan card.** Out / In and Simple / 50/30/20 share the class `.type-button` because they look the same. Opening the + sheet ran `querySelectorAll('.type-button')`, so it also switched off both Plan buttons. Now it asks for `.type-button[data-type]`: only the buttons that really have a type.

**The concept: pick elements by what they mean, not how they look.** A class shared for styling can land on a new button any day. A `data-` attribute that the code reads anyway is a safer handle.

**Files.** `app.js` (the selector), `style.css` (calendar numbers readable on the middle colours, side padding on "All spending", punch card lined up).

**Try it yourself.** In the browser console, compare `document.querySelectorAll('.type-button').length` with `document.querySelectorAll('.type-button[data-type]').length`. Which buttons make the difference?

## Price alert, Undo and six months per category (Jan 2)

**What we built.** Two bugs and two small tools. A payment noted "Phone insurance" no longer says your "Phone" bill went up. Importing a damaged backup now says when a bill was left out. After you add money to a goal, **Undo** takes it back. In "Six months", **By category** opens six tiny bars per category and a usual month.

**The concept: an average depends on what you leave out.** Half of January would pull a "usual month" down, and so would the months before you used the app, which look like $0 but really mean "no data". So `categoryTrend` only averages finished months, starting from your first entry:

```js
const counted = months.filter((month) => month.finished && month.key >= firstKey);
```

**Second concept: undo means finding the right thing again.** `undoDeposit` looks for the last deposit with the same amount and date (`findLastIndex`), so adding $20 twice and undoing once leaves one. If another tab changes the data, the Undo button goes away, because the deposit it pointed at may not be there any more.

**Files.** `logic.js` (`isBillsOwnPayment`, `undoDeposit`, `categoryTrend`, `importSummary`), `charts.js` (`drawMiniBars`), `app.js` (the Undo button, `renderCategoryTrend`), `index.html`, `style.css`, `tests.js` (4 new tests).

**Decisions.** Undo only shows right after adding. Each category's bars have their own scale: they show the shape of the habit, and the amount beside them gives the size.

**Quiz.**
1. You started the app in November. In January, which months count in the average?
2. Why does `undoDeposit` search from the end of the list?

**Answers.** 1. November and December: January isn't over, and earlier months have no data. 2. The newest matching deposit is the one you just added.

**Try it yourself.** In `charts.js`, change `0.45` in `drawMiniBars` to `1`. Can you still tell which month isn't over?

## On your phone, offline (Jan 2)

**What we built.** Almost nothing, on purpose: `tools/pages-site/build.mjs` already makes the published copy installable and offline. We tested that copy in a real browser with the internet off: it opens, adds an entry and keeps it. The one missing piece was an icon for iPhones, which don't use SVG icons on the home screen.

**The concept: a service worker.** It's a small script the browser keeps beside the page. It sits between the app and the internet: online it fetches the newest file and keeps a copy, offline it hands back the copy. It only works on a real web address, not on a double-clicked `index.html`.

```html
<link rel="apple-touch-icon" href="apple-touch-icon.png">
```

**Files.** `apple-touch-icon.png` (a PNG copy of `icon.svg`, with square corners because the phone rounds them), `index.html` (the line above).

**Decisions.** No second service worker inside this folder: two of them would fight over the same files. Your entries belong to one address in one browser, so they don't follow you to the phone: Export here, then Import there.

**Quiz.**
1. Why doesn't the offline copy work when you double-click `index.html`?
2. You add an entry on the phone. Does it show on your computer?

**Answers.** 1. Browsers only allow service workers on https (or localhost). 2. No, each browser keeps its own data until you export and import.

## Four testers (Jan 2)

**What happened.** Four testers each took a part of the app and used it like a careless person on a phone. Two others then reviewed the fixes, and found that some fixes had broken something else. The main ones:

- **Dates.** Typing "27" as the year saved an entry in the year 0027, and five digits made it vanish. The form now says "Check the date."
- **Bank files.** "Spending shows as" stayed on from the last file and could swap pay and spending. Month/day files starting early in the month were misread. Sentences above the table, dates like `20261215`, and an inch mark (`PIZZA 12"`) now work.
- **vs last month** counted rent already entered for later this month.
- **The sheet** closed when you tapped its edge, and your typing was lost.
- **Bills.** No false "went up" when you add a bill again at a cheaper price.
- **Keyboard and big text.** Focus no longer jumps to the top after a button disappears, and 200% text wraps instead of sliding sideways.

**The concept: an empty value can mean two things.** A date box with half a date in it gives `value === ''`, exactly like an empty box. The app took that as "use today". The browser knows the difference, you just have to ask:

```js
if (dateInput.validity.badInput) { /* something is typed, but it isn't a date */ }
```

**Second concept: a regression.** That's when a fix breaks something that worked. Reading every date in the bank file (instead of 30) fixed one bug, but a last line "Total for period" was then taken for a date. That's why someone else reviews, and why each fix gets a test.

**Decisions.**
- A payment logged before its bill was added never sets off "went up": the price you typed is newer.
- Paying LAST month's bill late counts as this month's payment, so Safe to spend can be too high until the next one. The app can't know which month you meant. Date the payment in the month it was for.
- The bank limit stays at 5,000 lines, but the preview now says how many are left out.

**Files.** `logic.js`, `app.js`, `practice.js`, `charts.js`, `index.html`, `style.css`, `tests.js` (9 new tests).

**Quiz.**
1. Why did "Feb 30" used to save as today?
2. What is a regression?

**Answers.** 1. The box's value was empty, and empty means today. 2. Something that worked before a change and doesn't after it.

**Try it yourself.** In `charts.js`, set the donut's font size back to a fixed `26px` and log $1,234.50. What happens to the ring?
