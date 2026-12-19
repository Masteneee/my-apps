// Pure history logic for the stats page: how many shorts were blocked on each
// of the last days, on which site, and at what hour.
// No chrome.* calls and no DOM, so Vitest can test it. Same globalThis /
// module.exports trick as url-logic.js.
//
// What is stored (chrome.storage.local, under HISTORY_KEY), only counts:
//   { "2026-12-11": { sites: { youtube: 3, instagram: 1 }, hours: { "22": 4 } } }
// No addresses, no titles, nothing about WHAT was blocked. Days older than
// KEEP_DAYS are dropped each time something is saved, so it stays small.

(function () {
  const HISTORY_KEY = 'blockedHistory';
  const KEEP_DAYS = 60;

  // The site ids from settings.js, matched on the end of the host name.
  // "m.youtube.com" ends with "youtube.com", so it counts as YouTube.
  const HOSTS = [
    ['youtube.com', 'youtube'],
    ['instagram.com', 'instagram'],
    ['tiktok.com', 'tiktok'],
    ['facebook.com', 'facebook'],
    ['snapchat.com', 'snapchat'],
  ];

  // "https://m.youtube.com/watch" -> "youtube". Unknown or broken -> null.
  function siteFromUrl(input) {
    let host;
    try {
      host = new URL(input).hostname;
    } catch {
      return null;
    }
    for (const [ending, id] of HOSTS) {
      if (host === ending || host.endsWith('.' + ending)) return id;
    }
    return null;
  }

  // isSafeInteger, not isInteger (bug hunt 4): 1e308 is a whole number too, and
  // two of them added up to Infinity on the stats page. Safe integers go up to
  // about 9 million billion, far more than anyone blocks.
  const isCount = (n) => Number.isSafeInteger(n) && n > 0;
  const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

  // "2026-12-11" minus n days, without time-zone surprises (UTC noon).
  function dayBefore(dayKey, n) {
    const [y, m, d] = dayKey.split('-').map(Number);
    // d - n can go to 0 or below (Dec 3 minus 5 days). Date.UTC handles that
    // by rolling back into the previous month, so we don't have to.
    const date = new Date(Date.UTC(y, m - 1, d - n, 12));
    return date.toISOString().slice(0, 10);
  }

  // Keeps only well-formed days with whole positive counts. Anything else is
  // dropped, so a bad saved value can't break the stats page.
  function cleanHistory(stored) {
    const clean = {};
    if (!stored || typeof stored !== 'object') return clean;
    for (const [day, value] of Object.entries(stored)) {
      if (!DAY_PATTERN.test(day) || !value || typeof value !== 'object') continue;
      const sites = {};
      const hours = {};
      for (const [site, n] of Object.entries(value.sites || {})) if (isCount(n)) sites[site] = n;
      for (const [hour, n] of Object.entries(value.hours || {})) {
        // String(Number(hour)) turns "07" into "7", so two spellings of the
        // same hour can't end up as two separate keys.
        if (isCount(n) && /^\d{1,2}$/.test(hour) && Number(hour) < 24) hours[String(Number(hour))] = n;
      }
      clean[day] = { sites, hours };
    }
    return clean;
  }

  // Returns a NEW history with `amount` more blocks for `siteId` at `hour`
  // (0 to 23) on `dayKey`, and days older than KEEP_DAYS removed.
  function addToHistory(stored, siteId, amount, dayKey, hour) {
    const history = cleanHistory(stored);
    if (!isCount(amount) || !siteId) return history;
    const day = history[dayKey] || { sites: {}, hours: {} };
    day.sites[siteId] = (day.sites[siteId] || 0) + amount;
    const h = String(hour);
    day.hours[h] = (day.hours[h] || 0) + amount;
    history[dayKey] = day;
    const oldest = dayBefore(dayKey, KEEP_DAYS - 1);
    // Comparing day keys as TEXT works because "YYYY-MM-DD" (with the zeros)
    // sorts in the same order as the dates themselves.
    for (const key of Object.keys(history)) if (key < oldest) delete history[key];
    return history;
  }

  const sum = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);

  // The last `count` days, oldest first, each with its total (0 if nothing).
  function lastDays(stored, todayKey, count) {
    const history = cleanHistory(stored);
    const days = [];
    for (let i = count - 1; i >= 0; i--) {
      const day = dayBefore(todayKey, i);
      days.push({ day, total: history[day] ? sum(history[day].sites) : 0 });
    }
    return days;
  }

  // Totals per site and per hour over the last `count` days.
  // sites: [{ id, count }] biggest first; busiestHour: 0-23 or null.
  function summary(stored, todayKey, count) {
    const history = cleanHistory(stored);
    const oldest = dayBefore(todayKey, count - 1);
    // Object.create(null) = an object with NO built-in names (bug hunt 4).
    // A plain {} already "has" constructor and toString, so a saved site with
    // one of those names made (sites[site] || 0) find a function, and the
    // total became text ("0function toString() ...3").
    const sites = Object.create(null);
    const hours = Object.create(null);
    for (const [day, value] of Object.entries(history)) {
      if (day < oldest || day > todayKey) continue;
      for (const [site, n] of Object.entries(value.sites)) sites[site] = (sites[site] || 0) + n;
      for (const [hour, n] of Object.entries(value.hours)) hours[hour] = (hours[hour] || 0) + n;
    }
    // Keep the hour with the biggest count. ">" (not ">=") means that on a
    // tie, the first hour found stays the answer.
    let busiestHour = null;
    for (const [hour, n] of Object.entries(hours)) {
      if (busiestHour === null || n > hours[busiestHour]) busiestHour = hour;
    }
    return {
      total: sum(sites),
      sites: Object.entries(sites).map(([id, n]) => ({ id, count: n })).sort((a, b) => b.count - a.count),
      busiestHour: busiestHour === null ? null : Number(busiestHour),
    };
  }

  // 22 -> "10 PM to 11 PM", 0 -> "12 AM to 1 AM".
  function hourRange(hour) {
    const label = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;
    return `${label(hour)} to ${label((hour + 1) % 24)}`;
  }

  const BlockerHistory = { HISTORY_KEY, siteFromUrl, cleanHistory, addToHistory, lastDays, summary, hourRange, dayBefore };

  globalThis.BlockerHistory = BlockerHistory;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BlockerHistory;
  }
})();
