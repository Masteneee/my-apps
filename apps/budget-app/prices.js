// prices.js: asks Finnhub for a stock or ETF price.
// The only file in this app that talks to the internet.
//
// The key is YOURS: you type it in the Practice tab, storage.js keeps it in
// this browser, and it is never written in the code or put in a backup.
// It still travels inside the web address below (that's how Finnhub's free
// API works), so anyone looking at YOUR browser's Network tab could see it.
// That's fine for a free, read-only key; never do this with a paid one.
//
// makePriceSource gets fetch passed in, so tests.js can use a fake one.

const FINNHUB_QUOTE_URL = 'https://finnhub.io/api/v1/quote';

// How long to wait for Finnhub before giving up. Without a limit, a request
// that never answers (a bad Wi-Fi, a stuck server) kept the Look up button
// greyed out on "Looking up..." until you reloaded the page.
const QUOTE_TIMEOUT_MS = 15000;

function makePriceSource(fetchFn, nowFn, timeoutMs) {
  const now = nowFn || Date.now;
  const waitMs = timeoutMs || QUOTE_TIMEOUT_MS;

  // Always answers { ok: true, quote } or { ok: false, message }. Never throws,
  // and never waits more than waitMs.
  async function getQuote(symbol, apiKey) {
    // Promise.race: whichever finishes first wins. Either Finnhub answers, or
    // the timer does. clearTimeout in "finally" stops the timer once we have an
    // answer, so it doesn't keep running for nothing. A late Finnhub answer is
    // simply ignored: askFinnhub only returns a value, it saves nothing.
    let timer;
    const tooSlow = new Promise((resolve) => {
      timer = setTimeout(() => resolve({
        ok: false, message: 'Finnhub is taking too long to answer. Try again in a moment.',
      }), waitMs);
    });
    try {
      return await Promise.race([askFinnhub(symbol, apiKey), tooSlow]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function askFinnhub(symbol, apiKey) {
    const url = FINNHUB_QUOTE_URL + '?symbol=' + encodeURIComponent(symbol) + '&token=' + encodeURIComponent(apiKey);
    let response;
    try {
      response = await fetchFn(url, { method: 'GET' });
    } catch (error) {
      return { ok: false, offline: true, message: 'No connection right now, so no live price.' };
    }
    if (response.status === 401 || response.status === 403) {
      return { ok: false, message: 'Finnhub didn\'t accept that key. Check it in "Live prices" below.' };
    }
    if (response.status === 429) {
      return { ok: false, message: 'Finnhub\'s free limit is used up for the moment. Wait a minute and try again.' };
    }
    if (!response.ok) {
      return { ok: false, message: 'Finnhub had a problem (code ' + response.status + '). Try again later.' };
    }
    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }
    const quote = quoteFromFinnhub(data, symbol, now());
    if (!quote) {
      return { ok: false, message: 'No price found for ' + symbol + '. Check the ticker: the free plan covers US stocks and ETFs.' };
    }
    return { ok: true, quote };
  }

  return { getQuote };
}

// The "Look up" card keeps the quote it got. When "Refresh prices" (or another
// tab) saves a newer price for the same ticker, the card and Buy/Sell must use
// the newer one, or you'd buy at an old price while your holdings show the new one.
// Returns the newer of the two by time; nothing shown stays nothing.
function newestQuote(shown, savedQuotes) {
  if (!shown) return null;
  const saved = savedQuotes[shown.symbol];
  return saved && saved.at > shown.at ? saved : shown;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { makePriceSource, newestQuote, FINNHUB_QUOTE_URL };
}
