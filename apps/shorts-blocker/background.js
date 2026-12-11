// Background service worker: the ONE place that writes the blocked counter.
//
// Why not let each tab write the counter itself? Saving is "read the number,
// add, write it back". If two tabs do that at the same moment, both read 10,
// both write 11, and one block is lost. Here every tab just sends a message,
// and this file handles the messages one after the other.
//
// It also helps with redirects: a tab that is about to leave the page can
// still send a message, but it might not live long enough to finish a save.

importScripts('src/counter.js', 'src/focus.js', 'src/history.js');

const { COUNTS_KEY, localDayKey, addBlocked } = globalThis.BlockerCounter;
const { FOCUS_KEY, cleanFocusUntil, isReviseUrl } = globalThis.BlockerFocus;
const { HISTORY_KEY, siteFromUrl, addToHistory } = globalThis.BlockerHistory;

// A chain of promises: each save waits for the previous one to finish.
let saveQueue = Promise.resolve();

// `siteId` comes from the sender's address (see the listener below). The
// counter and the 30-day history are saved together, in one queue step, so
// they always agree with each other.
function recordBlocked(amount, siteId) {
  saveQueue = saveQueue
    .then(async () => {
      const now = new Date();
      const dayKey = localDayKey(now);
      const result = await chrome.storage.local.get([COUNTS_KEY, HISTORY_KEY]);
      const next = addBlocked(result[COUNTS_KEY], amount, dayKey);
      const changes = { [COUNTS_KEY]: next };
      // No known site (should not happen): the counter still goes up, the
      // history just skips it.
      if (siteId) {
        changes[HISTORY_KEY] = addToHistory(result[HISTORY_KEY], siteId, amount, dayKey, now.getHours());
      }
      await chrome.storage.local.set(changes);
    })
    // Keep the queue working even if one save fails.
    .catch((error) => console.error('Short-Form Blocker: could not save count', error));
}

// Focus mode (src/focus.js): Révise says a focus session runs until `until`
// (or stopped: null). We save it where every tab can see it.
// null means "stopped". A bad time (past, junk, over 3 hours) is IGNORED,
// not treated as a stop: a broken message must not cancel a real session.
function recordFocus(until) {
  let saving;
  if (until === null) {
    saving = chrome.storage.local.remove(FOCUS_KEY);
  } else {
    const clean = cleanFocusUntil(until, Date.now());
    if (clean === null) return;
    saving = chrome.storage.local.set({ [FOCUS_KEY]: clean });
  }
  saving.catch((error) => console.error('Short-Form Blocker: could not save focus', error));
}

// sender.url is the address of the tab that sent the message, filled in by
// Chrome itself (a page can't fake it).
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message && message.type === 'blocked') {
    recordBlocked(message.amount, siteFromUrl(sender.url));
  }
  if (message && message.type === 'focus' && isReviseUrl(sender.url)) {
    recordFocus(message.until);
  }
});
