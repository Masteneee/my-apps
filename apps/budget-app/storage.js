// storage.js: the ONLY file that touches localStorage.
// localStorage is a small notebook the browser keeps for this page. It only
// stores text, so we turn our list of entries into text with JSON.stringify
// when saving, and back into a list with JSON.parse when loading.
// Keeping it all in one file means that if we ever switch to a real database,
// this is the only file that has to change.

// The name of our "page" in the notebook. The "v1" lets us change the data
// shape later without confusing old data with new data.
const STORAGE_KEY = 'budget-app.v1.entries';

// Returns the saved entries, or an empty list if there are none (or the saved
// text is broken). isValidEntry comes from logic.js, which loads before this file.
function loadEntries() {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (text === null) return []; // first visit: nothing saved yet
    const data = JSON.parse(text);
    if (!Array.isArray(data)) return [];
    return data.filter(isValidEntry);
  } catch (error) {
    // JSON.parse throws on broken text, and some private browsing modes
    // block localStorage entirely. Either way, start with an empty list
    // instead of showing a blank page.
    console.warn('Could not load saved entries:', error);
    return [];
  }
}

// Saves the whole list. Returns true if it worked, false if the browser refused
// (storage full, or blocked), so app.js can show a calm message.
function saveEntries(entries) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch (error) {
    console.warn('Could not save entries:', error);
    return false;
  }
}

// ---------- Hourly wage ----------
// Saved separately from the entries, in cents per hour (1575 = $15.75/h),
// as a whole number like every amount in this app.
const WAGE_KEY = 'budget-app.v1.hourlyWageCents';

// Returns the saved wage in cents per hour, or null if none is set.
function loadHourlyWageCents() {
  try {
    const text = localStorage.getItem(WAGE_KEY);
    if (text === null) return null;
    const wageCents = JSON.parse(text);
    return isValidHourlyWage(wageCents) ? wageCents : null;
  } catch (error) {
    console.warn('Could not load the hourly wage:', error);
    return null;
  }
}

// Saves the wage (or removes it when wageCents is null). Returns true if it worked.
function saveHourlyWageCents(wageCents) {
  try {
    if (wageCents === null) localStorage.removeItem(WAGE_KEY);
    else localStorage.setItem(WAGE_KEY, JSON.stringify(wageCents));
    return true;
  } catch (error) {
    console.warn('Could not save the hourly wage:', error);
    return false;
  }
}

// ---------- Savings goals ----------
// Saved under their own key, like the wage, so the entries list stays only entries.
const GOALS_KEY = 'budget-app.v1.goals';

// Returns the saved goals, or an empty list. cleanGoal (logic.js) checks each
// one, so a single broken goal is dropped instead of crashing the page.
function loadGoals() {
  try {
    const text = localStorage.getItem(GOALS_KEY);
    if (text === null) return [];
    const data = JSON.parse(text);
    if (!Array.isArray(data)) return [];
    return data.map(cleanGoal).filter((goal) => goal !== null);
  } catch (error) {
    console.warn('Could not load saved goals:', error);
    return [];
  }
}

// Saves the whole list of goals. Returns true if it worked.
function saveGoals(goals) {
  try {
    localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
    return true;
  } catch (error) {
    console.warn('Could not save goals:', error);
    return false;
  }
}

// ---------- Monthly budget per category ----------
// One object, category -> limit in cents: { "Food": 20000, "Fun": 5000 }.
const BUDGETS_KEY = 'budget-app.v1.budgets';

// Returns the saved budgets, or {} if none. cleanBudgets (logic.js) drops
// anything that isn't a known category with a whole number of cents.
function loadBudgets() {
  try {
    const text = localStorage.getItem(BUDGETS_KEY);
    if (text === null) return {};
    return cleanBudgets(JSON.parse(text));
  } catch (error) {
    console.warn('Could not load budgets:', error);
    return {};
  }
}

// Saves all budgets. Returns true if it worked.
function saveBudgets(budgets) {
  try {
    localStorage.setItem(BUDGETS_KEY, JSON.stringify(budgets));
    return true;
  } catch (error) {
    console.warn('Could not save budgets:', error);
    return false;
  }
}

// ---------- Settings (budget style and rollover) ----------
const SETTINGS_KEY = 'budget-app.v1.settings';

// Always returns a full settings object: cleanSettings (logic.js) fills in a
// default for anything missing, so the first visit just gets the defaults.
function loadSettings() {
  try {
    const text = localStorage.getItem(SETTINGS_KEY);
    return cleanSettings(text === null ? {} : JSON.parse(text));
  } catch (error) {
    console.warn('Could not load settings:', error);
    return cleanSettings({});
  }
}

// Saves the settings. Returns true if it worked.
function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch (error) {
    console.warn('Could not save settings:', error);
    return false;
  }
}

// ---------- Practice investing ----------

const FINNHUB_KEY_KEY = 'budget-app.v1.finnhubKey';
const PORTFOLIO_KEY = 'budget-app.v1.practicePortfolio';
const QUOTES_KEY = 'budget-app.v1.priceCache';

// Your own Finnhub key. Kept only in this browser. buildBackup never sees it,
// so exporting or sharing a backup never shares the key.
function loadFinnhubKey() {
  try {
    return cleanApiKey(localStorage.getItem(FINNHUB_KEY_KEY));
  } catch (error) {
    return null;
  }
}

function saveFinnhubKey(key) {
  try {
    localStorage.setItem(FINNHUB_KEY_KEY, key);
    return true;
  } catch (error) {
    console.warn('Could not save the key:', error);
    return false;
  }
}

function clearFinnhubKey() {
  try {
    localStorage.removeItem(FINNHUB_KEY_KEY);
  } catch (error) {
    console.warn('Could not remove the key:', error);
  }
}

function loadPortfolio() {
  try {
    return cleanPortfolio(JSON.parse(localStorage.getItem(PORTFOLIO_KEY)));
  } catch (error) {
    return newPortfolio();
  }
}

function savePortfolio(portfolio) {
  try {
    localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(portfolio));
    return true;
  } catch (error) {
    console.warn('Could not save the practice wallet:', error);
    return false;
  }
}

// The last price seen for each ticker, so a reload doesn't spend calls.
function loadQuotes() {
  try {
    const raw = JSON.parse(localStorage.getItem(QUOTES_KEY)) || {};
    const quotes = {};
    Object.values(raw).filter(isValidQuote).forEach((quote) => { quotes[quote.symbol] = quote; });
    return quotes;
  } catch (error) {
    return {};
  }
}

function saveQuotes(quotes) {
  try {
    localStorage.setItem(QUOTES_KEY, JSON.stringify(quotes));
    return true;
  } catch (error) {
    return false;
  }
}

// ---------- Bills and subscriptions ----------
const BILLS_KEY = 'budget-app.v1.bills';

// Returns the saved bills, or an empty list. cleanBills (logic.js) drops broken ones.
function loadBills() {
  try {
    const text = localStorage.getItem(BILLS_KEY);
    if (text === null) return [];
    return cleanBills(JSON.parse(text)).bills;
  } catch (error) {
    console.warn('Could not load bills:', error);
    return [];
  }
}

// Saves the whole list of bills. Returns true if it worked.
function saveBills(bills) {
  try {
    localStorage.setItem(BILLS_KEY, JSON.stringify(bills));
    return true;
  } catch (error) {
    console.warn('Could not save bills:', error);
    return false;
  }
}

// ---------- Which month's recap you closed ----------
// Just a month key like "2026-11". Not in the backup: it only hides a card.
const RECAP_KEY = 'budget-app.v1.recap-closed';

function loadRecapClosed() {
  try {
    return localStorage.getItem(RECAP_KEY);
  } catch (error) {
    return null; // storage blocked: the card shows, which is fine
  }
}

function saveRecapClosed(key) {
  try {
    localStorage.setItem(RECAP_KEY, key);
  } catch (error) {
    // not saved: the card will show again next visit, no harm done
  }
}

// ---------- First steps: "Hide" on the three-step card ----------
// Not in the backup: it only hides a card.
const FIRST_STEPS_KEY = 'budget-app.v1.first-steps-hidden';

function loadFirstStepsHidden() {
  try {
    return localStorage.getItem(FIRST_STEPS_KEY) === 'yes';
  } catch (error) {
    return false; // storage blocked: the card shows, which is fine
  }
}

function saveFirstStepsHidden() {
  try {
    localStorage.setItem(FIRST_STEPS_KEY, 'yes');
  } catch (error) {
    // not saved: the card comes back next visit, no harm done
  }
}

// Punch card: which punches you've already seen, so a new one
// can be announced once. null = never saved (then we save the current ones
// quietly, so someone with months of data isn't greeted by eight "new" punches).
const PUNCHES_KEY = 'budget-app.v1.punches-seen';

function loadPunchesSeen() {
  try {
    const raw = localStorage.getItem(PUNCHES_KEY);
    if (raw === null) return null;
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string') : null;
  } catch (error) {
    return null; // broken or blocked: treat as never saved
  }
}

function savePunchesSeen(ids) {
  try {
    localStorage.setItem(PUNCHES_KEY, JSON.stringify(ids));
  } catch (error) {
    // not saved: the same punch may be announced again next visit, no harm done
  }
}

// ---------- Price watcher ----------
// The ids of payments you said "not a price change" to, so that warning
// doesn't come back. Not in the backup: it only hides a note.
const PRICE_DISMISSED_KEY = 'budget-app.v1.price-dismissed';

function loadPriceDismissed() {
  try {
    const list = JSON.parse(localStorage.getItem(PRICE_DISMISSED_KEY) || '[]');
    return Array.isArray(list) ? list.filter((id) => typeof id === 'string').slice(-200) : [];
  } catch (error) {
    return []; // broken or blocked: the warning just shows again
  }
}

function savePriceDismissed(ids) {
  try {
    // Keep the last 200 so the list never grows forever.
    localStorage.setItem(PRICE_DISMISSED_KEY, JSON.stringify(ids.slice(-200)));
  } catch (error) {
    // not saved: the note may come back next visit, no harm done
  }
}

// ---------- Another tab changed something ----------
// Every key this app saves starts with "budget-app.". The browser tells the
// OTHER open tabs of this page when one tab saves (the "storage" event, with
// the key that changed). key is null when a tab cleared all of localStorage.
// Without listening, two open tabs each kept their own copy of the list, and
// the second tab to save wrote over the first one's new entries for good.
function isAppStorageKey(key) {
  return key === null || (typeof key === 'string' && key.startsWith('budget-app.'));
}

// The practice wallet, the saved prices and the Finnhub key belong to
// practice.js, which has its own "storage" listener. The main page doesn't
// draw any of them, so a change there must not redraw (and wipe) the main page.
function isPracticeStorageKey(key) {
  return key === PORTFOLIO_KEY || key === QUOTES_KEY || key === FINNHUB_KEY_KEY;
}

// In Node (tests.js) "module" exists, so we share the functions for testing.
// In the browser it doesn't, and these functions are simply global.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    loadEntries, saveEntries, loadHourlyWageCents, saveHourlyWageCents,
    loadGoals, saveGoals, loadBudgets, saveBudgets, loadSettings, saveSettings,
    loadFinnhubKey, saveFinnhubKey, clearFinnhubKey, loadPortfolio, savePortfolio,
    loadQuotes, saveQuotes, loadBills, saveBills, loadRecapClosed, saveRecapClosed,
    loadFirstStepsHidden, saveFirstStepsHidden, loadPunchesSeen, savePunchesSeen,
    loadPriceDismissed, savePriceDismissed, isAppStorageKey, isPracticeStorageKey,
  };
}
