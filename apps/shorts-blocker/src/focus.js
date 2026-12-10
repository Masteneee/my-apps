// Focus mode: the link with Révise (study-tools), the study app's focus timer.
// While a Révise focus session is running, EVERY site is blocked, even the
// ones you switched off in the popup. When the timer ends, your switches
// are back to normal on their own.
//
// How the two talk (they can't call each other directly):
// 1. The Révise page posts a message to its own window:
//    { source: "revise-focus", until: <end time in ms, or null> }
// 2. sites/revise.js, a content script that runs ONLY on Révise's address,
//    hears it and passes it to background.js.
// 3. background.js checks the value with cleanFocusUntil() and saves it in
//    chrome.storage.local under "focusUntil".
// 4. Every blocking tab (src/blocker-core.js) listens to that storage and
//    re-applies its rules.
//
// Pure functions only (no chrome.*), so Vitest can test them. Same
// globalThis/module.exports trick as url-logic.js.

(function () {
  const FOCUS_KEY = 'focusUntil';

  // Révise's own focus limit is 3 hours; anything longer is a mistake (or a
  // trick), so we refuse it instead of blocking everything for a week.
  const MAX_FOCUS_MS = 3 * 60 * 60 * 1000;

  // Where Révise runs. Only pages on these addresses may turn focus mode on.
  // Same list as the "matches" of sites/revise.js in manifest.json (a test
  // checks they agree). When Révise is put online, add its address to both.
  const REVISE_ORIGINS = ['http://localhost:3002'];

  // A message's "until", checked. Returns a time in ms, or null for "no focus".
  function cleanFocusUntil(value, nowMs) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    if (value <= nowMs) return null; // already over
    if (value > nowMs + MAX_FOCUS_MS) return null; // too long to be real
    return value;
  }

  // Is a focus session running right now?
  function isFocusActive(until, nowMs) {
    return typeof until === 'number' && until > nowMs;
  }

  // True if this page address belongs to Révise (exact origin, so
  // "http://localhost:3002.evil.com" doesn't count).
  function isReviseUrl(url) {
    try {
      return REVISE_ORIGINS.includes(new URL(url).origin);
    } catch {
      return false;
    }
  }

  const BlockerFocus = { FOCUS_KEY, MAX_FOCUS_MS, REVISE_ORIGINS, cleanFocusUntil, isFocusActive, isReviseUrl };

  globalThis.BlockerFocus = BlockerFocus;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BlockerFocus;
  }
})();
