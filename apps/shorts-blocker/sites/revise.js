// Content script for Révise (the study app), NOT a blocker: it only listens.
// When the Révise focus timer starts or stops, the page posts a message to
// its own window. Content scripts share the page's window, so we hear it and
// pass it on to background.js (see src/focus.js for the whole path).

(function () {
  const SOURCE = 'revise-focus';

  function forward(until) {
    try {
      chrome.runtime.sendMessage({ type: 'focus', until }).catch(() => {});
    } catch {
      // The extension was reloaded and this old tab lost contact. Harmless.
    }
  }

  window.addEventListener('message', (event) => {
    // Only messages the page sent to itself, from its own address, with the
    // right label. Anything else (ads, other frames) is ignored.
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (!data || data.source !== SOURCE) return;
    // A number = "focus until then", null = "stopped". Anything else: ignored.
    if (data.until === null || typeof data.until === 'number') forward(data.until);
  });

  // The page may have started a timer before this script loaded. It also
  // writes the end time on <html data-revise-focus="...">, so read it once.
  // No attribute: Number(undefined) is NaN, and NaN > 0 is false, so
  // nothing is sent.
  const saved = Number(document.documentElement.dataset.reviseFocus);
  if (saved > 0) forward(saved);
})();
