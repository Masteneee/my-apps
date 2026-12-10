// prices.js: asks Finnhub for a stock or ETF price (task 4.1).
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

function makePriceSource(fetchFn, nowFn) {
  const now = nowFn || Date.now;

  // Always answers { ok: true, quote } or { ok: false, message }. Never throws.
  async function getQuote(symbol, apiKey) {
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { makePriceSource, FINNHUB_QUOTE_URL };
}
