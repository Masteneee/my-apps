// practice.js: the "Practice investing" tab.
// It's its own file so app.js (the budget) stays the same size. Same rules:
// math in logic.js, saving in storage.js, internet in prices.js. Text goes
// in with textContent, never innerHTML.

// ---------- Tabs ----------
function showPanel(tabButton) {
  document.querySelectorAll('[role="tab"]').forEach((button) => {
    const isThisOne = button === tabButton;
    button.setAttribute('aria-selected', String(isThisOne));
    // "Roving tabindex": only the chosen tab is a Tab stop, the arrows reach the others.
    button.tabIndex = isThisOne ? 0 : -1;
    // Each tab button's aria-controls names the id of its panel, so this line
    // shows the pressed tab's panel and hides the others without a list of ids.
    document.getElementById(button.getAttribute('aria-controls')).hidden = !isThisOne;
  });
  window.scrollTo(0, 0);
}
const tabButtons = [...document.querySelectorAll('[role="tab"]')];
tabButtons.forEach((button) => {
  button.addEventListener('click', () => showPanel(button));
  // role="tab" promises arrow keys: Left/Right (and Home/End) move between the
  // tabs, the way screen-reader users expect. tabIndexForKey is in logic.js.
  button.addEventListener('keydown', (event) => {
    const index = tabIndexForKey(tabButtons.indexOf(button), tabButtons.length, event.key);
    if (index === null) return;
    event.preventDefault();
    showPanel(tabButtons[index]);
    tabButtons[index].focus();
  });
});

// ---------- State ----------
const practice = {
  portfolio: loadPortfolio(),
  quotes: loadQuotes(),      // last price seen per ticker
  shown: null,               // the quote in the "Look up" card, or null
  busy: false,               // a price request is on its way
};
// Why the little arrow function instead of passing fetch itself? Some browsers
// throw "Illegal invocation" when fetch is called away from `window`; the
// wrapper always calls it the normal way.
const priceSource = makePriceSource((url, options) => fetch(url, options));

function byId(id) {
  return document.getElementById(id);
}

// ---------- Getting a price ----------
// Order: a fresh saved price (under 5 minutes old), then Finnhub if you
// saved a key, then a sample price. Each answer says where it came from.
async function priceFor(symbol) {
  const saved = practice.quotes[symbol];
  const key = loadFinnhubKey();
  // (A saved sample price isn't reused once you have a key: you want the real one.)
  if (isFreshQuote(saved, Date.now()) && !(saved.sample && key)) return { ok: true, quote: saved };
  if (key) {
    const result = await priceSource.getQuote(symbol, key);
    if (result.ok) {
      practice.quotes[symbol] = result.quote;
      saveQuotes(practice.quotes);
    }
    return result;
  }
  const sample = sampleQuote(symbol, Date.now());
  if (sample) {
    practice.quotes[symbol] = sample;
    saveQuotes(practice.quotes);
    return { ok: true, quote: sample };
  }
  return { ok: false, message: 'Without a key, only the sample tickers work: SPY, VTI, QQQ, AAPL, MSFT. Add a free key below for any US stock or ETF.' };
}

// While prices are on their way, both price buttons wait, so neither tap is
// silently ignored. A greyed-out button loses the keyboard's place, so when
// we're done the button you pressed gets it back (unless you moved on).
function setBusy(busy, pressedButton) {
  practice.busy = busy;
  byId('quote-button').disabled = busy;
  byId('refresh-prices').disabled = busy;
  if (!busy && document.activeElement === document.body) pressedButton.focus({ preventScroll: true });
}

function timeText(ms) {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function sourceText(quote) {
  return quote.sample
    ? 'Sample price, made up for practice. Not a real price.'
    : 'Live price from Finnhub at ' + timeText(quote.at) + '. It may be delayed by a few minutes.';
}

byId('quote-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (practice.busy) return;
  // (The busy check just above: while a price is on its way, a second Enter or
  // tap is ignored, so two answers can't arrive out of order.)
  const symbol = cleanTicker(byId('ticker').value);
  clearFieldErrors(byId('quote-form'));
  if (!symbol) {
    showFieldError(byId('ticker'), byId('quote-message'), 'Type a ticker: letters (and maybe a dot), like SPY or BRK.B.');
    return;
  }
  setBusy(true);
  byId('quote-message').textContent = 'Looking up ' + symbol + '...';
  const result = await priceFor(symbol);
  setBusy(false, byId('quote-button'));
  if (!result.ok) {
    byId('quote-message').textContent = result.message;
    practice.shown = null;
  } else {
    byId('quote-message').textContent = '';
    practice.shown = result.quote;
    // The price isn't in a live region, so say it for screen readers.
    announce(symbol + ' ' + formatCents(result.quote.priceCents) + (result.quote.sample ? ', sample price' : ''));
    byId('trade-message').textContent = '';
  }
  renderPractice();
});

// ---------- Buy and sell ----------
function trade(side) {
  const quote = practice.shown;
  if (!quote) return;
  const shares = parseShares(byId('shares').value);
  const problem = tradeProblem(practice.portfolio, side, quote.symbol, shares, quote.priceCents);
  clearFieldErrors(byId('trade-form'));
  if (problem) {
    showFieldError(byId('shares'), byId('trade-message'), problem);
    return;
  }
  // Build the new wallet, then save it BEFORE putting it in practice.portfolio:
  // if saving fails, the screen and the saved wallet still agree.
  const next = applyTrade(practice.portfolio, {
    id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    side,
    symbol: quote.symbol,
    shares,
    priceCents: quote.priceCents,
    at: new Date().toISOString(),
  });
  if (!savePortfolio(next)) {
    byId('trade-message').textContent = 'Could not save on this browser (storage full or blocked). Nothing changed.';
    return;
  }
  practice.portfolio = next;
  byId('shares').value = '';
  byId('trade-message').textContent = (side === 'buy' ? 'Bought ' : 'Sold ') + shares + ' ' + quote.symbol +
    ' at ' + formatCents(quote.priceCents) + ' (pretend money).';
  renderPractice();
}
byId('buy-button').addEventListener('click', () => trade('buy'));
byId('sell-button').addEventListener('click', () => trade('sell'));
// Enter in the Shares box: the form can't know which button you meant.
byId('trade-form').addEventListener('submit', (event) => {
  event.preventDefault();
  byId('trade-message').textContent = 'Tap Buy or Sell.';
});

// Shows "3 shares x $500.00 = $1,500.00" while typing.
byId('shares').addEventListener('input', renderTradeCost);
function renderTradeCost() {
  const quote = practice.shown;
  const shares = parseShares(byId('shares').value);
  byId('trade-cost').textContent = quote && shares
    ? shares + ' x ' + formatCents(quote.priceCents) + ' = ' + formatCents(shares * quote.priceCents)
    : 'You have ' + formatCents(practice.portfolio.cashCents) + ' of pretend cash.';
}

// One request per ticker you own, one after another (gentle on the limit).
byId('refresh-prices').addEventListener('click', async () => {
  if (practice.busy) return;
  const symbols = holdingsFrom(practice.portfolio.trades).map((h) => h.symbol);
  if (symbols.length === 0) return;
  setBusy(true);
  byId('holdings-message').textContent = 'Getting prices...';
  const problems = [];
  for (const symbol of symbols) {
    // await inside a for...of loop waits for each answer before asking the next,
    // which is what "one after another" above means.
    const result = await priceFor(symbol);
    if (!result.ok) problems.push(result.message);
  }
  setBusy(false, byId('refresh-prices'));
  byId('holdings-message').textContent = problems.length ? problems[0] : 'Prices updated.';
  renderPractice();
});

// Reset, with the same "are you sure" box as deleting an entry.
byId('reset-wallet').addEventListener('click', () => {
  byId('reset-confirm').hidden = false;
  byId('keep-wallet').focus();
});
byId('keep-wallet').addEventListener('click', () => {
  byId('reset-confirm').hidden = true;
  byId('reset-wallet').focus(); // back where you started
});
// Escape in the question means "Keep it".
byId('reset-confirm').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') byId('keep-wallet').click();
});
byId('confirm-reset').addEventListener('click', () => {
  byId('reset-confirm').hidden = true;
  byId('reset-wallet').focus(); // the button you were on just hid itself
  // Same rule as a trade: if the browser won't save, change nothing, so the
  // screen never says "Fresh start" while the old wallet is still saved.
  if (!savePortfolio(newPortfolio())) {
    byId('holdings-message').textContent = 'Could not save on this browser (storage full or blocked). Nothing changed.';
    return;
  }
  practice.portfolio = newPortfolio();
  // The goal's money is gone too, so it may be added again.
  byId('whatif-add').disabled = false;
  byId('whatif-message').textContent = '';
  byId('holdings-message').textContent = 'Fresh start: $1,000 of pretend cash (money added from goals is removed too).';
  renderPractice();
});

// ---------- Your key ----------
byId('key-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const key = cleanApiKey(byId('finnhub-key').value);
  clearFieldErrors(byId('key-form'));
  if (!key) {
    showFieldError(byId('finnhub-key'), byId('key-message'), 'That doesn\'t look like a Finnhub key (letters and digits, no spaces).');
    return;
  }
  if (!saveFinnhubKey(key)) {
    byId('key-message').textContent = 'Could not save the key on this browser.';
    return;
  }
  byId('finnhub-key').value = ''; // don't leave it sitting in the box
  byId('key-message').textContent = 'Key saved in this browser. Look up a ticker to try it.';
});
byId('remove-key').addEventListener('click', () => {
  clearFinnhubKey();
  byId('finnhub-key').value = '';
  byId('key-message').textContent = 'Key removed. Sample prices only from now on.';
});

// ---------- What could it become? ----------
// A savings goal's "Practice investing this amount" button calls this.
let whatIf = null; // { label, cents } while the card is open

function openPracticeFor(goal) {
  whatIf = { label: goal.name, cents: goal.targetCents };
  byId('whatif-message').textContent = '';
  byId('whatif-add').disabled = false;
  showPanel(byId('tab-practice'));
  renderWhatIf();
  byId('whatif-card').scrollIntoView({ block: 'start' });
  focusHeading(byId('whatif-title')); // the button you pressed is on the hidden tab now
}

function renderWhatIf() {
  byId('whatif-card').hidden = !whatIf;
  if (!whatIf) return;
  byId('whatif-amount').textContent = formatCents(whatIf.cents);
  byId('whatif-goal').textContent = 'The amount of your goal "' + whatIf.label + '", if it were invested instead of kept as cash.';
  const body = byId('whatif-rows');
  body.textContent = '';
  projectionRows(whatIf.cents).forEach((row) => {
    const tr = document.createElement('tr');
    const when = document.createElement('th');
    when.scope = 'row';
    when.textContent = row.years + (row.years === 1 ? ' year' : ' years');
    tr.append(when);
    row.values.forEach((cents) => {
      const cell = document.createElement('td');
      cell.textContent = formatCents(cents);
      tr.append(cell);
    });
    body.append(tr);
  });
}

byId('whatif-add').addEventListener('click', () => {
  if (!whatIf) return;
  const next = addPracticeMoney(practice.portfolio, {
    id: 'd' + Date.now().toString(36),
    cents: whatIf.cents,
    label: whatIf.label,
    at: new Date().toISOString(),
  });
  if (!savePortfolio(next)) {
    byId('whatif-message').textContent = 'Could not save on this browser. Nothing changed.';
    return;
  }
  practice.portfolio = next;
  byId('whatif-close').focus(); // Add is about to grey out
  byId('whatif-add').disabled = true; // once per click on the goal, so it can't be added twice by accident
  byId('whatif-message').textContent = 'Added ' + formatCents(whatIf.cents) + ' of pretend money. Look up a ticker below to try it.';
  renderPractice();
});
byId('whatif-close').addEventListener('click', () => {
  whatIf = null;
  renderWhatIf();
  byId('tab-practice').focus(); // the card just hid itself
});

// Another tab traded or refreshed prices: reload, so this tab doesn't save
// its older wallet over the newer one (see the same listener in app.js).
window.addEventListener('storage', (event) => {
  if (event.key !== PORTFOLIO_KEY && event.key !== QUOTES_KEY && event.key !== null) return;
  practice.portfolio = loadPortfolio();
  practice.quotes = loadQuotes();
  renderPractice();
});

// ---------- Drawing ----------
function renderPractice() {
  // If a newer price for the looked-up ticker was saved since (Refresh prices,
  // or another tab), the card and Buy/Sell use it. newestQuote is in prices.js.
  practice.shown = newestQuote(practice.shown, practice.quotes);
  const totals = portfolioTotals(practice.portfolio, practice.quotes);
  byId('wallet-cash').textContent = formatCents(totals.cashCents);
  byId('wallet-invested').textContent = formatCents(totals.investedCents);
  byId('wallet-total').textContent = formatCents(totals.totalCents);
  byId('wallet-since').textContent = totals.sinceStartCents === 0
    ? 'Same as when you started.'
    : gainText(totals.sinceStartCents, null) + ' since you started with ' + formatCents(practice.portfolio.startCents) + '.';
  byId('wallet-note').textContent = totals.missingPrices
    ? 'Some holdings have no price yet, so they count at what you paid. Press "Refresh".'
    : '';

  const quote = practice.shown;
  byId('quote-result').hidden = !quote;
  if (quote) {
    byId('quote-symbol').textContent = quote.symbol;
    byId('quote-price').textContent = formatCents(quote.priceCents);
    byId('quote-change').textContent = changeText(quote.changePercent);
    byId('quote-source').textContent = sourceText(quote);
    const owned = sharesOwned(practice.portfolio, quote.symbol);
    byId('sell-button').disabled = owned === 0;
  }
  renderTradeCost();

  const list = byId('holdings-list');
  list.textContent = '';
  byId('holdings-empty').hidden = totals.rows.length > 0;
  byId('refresh-prices').hidden = totals.rows.length === 0;
  totals.rows.forEach((row) => {
    const item = document.createElement('li');
    const head = document.createElement('p');
    const name = document.createElement('strong');
    name.textContent = row.symbol;
    head.append(name, ' ' + row.shares + ' share' + (row.shares === 1 ? '' : 's'));
    const detail = document.createElement('p');
    detail.className = 'muted';
    detail.textContent = 'Paid ' + formatCents(row.avgCostCents) + ' each' +
      (row.priceCents === null ? '' : ' · now ' + formatCents(row.priceCents) + (row.sample ? ' (sample)' : '')) +
      // No price yet: say what to do, instead of "worth ?".
      (row.valueCents === null
        ? ' · not priced yet, press Refresh'
        : ' · worth ' + formatCents(row.valueCents) + ' · ' + gainText(row.gainCents, row.gainPercent));
    item.append(head, detail);
    list.append(item);
  });
}

renderPractice();
