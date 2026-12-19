// The cooldown: a 60-second wait before blocking can be switched off.
// One click is too easy when you're tempted; a minute gives the urge time to
// pass. Turning blocking ON (or making it stricter) never waits.
//
// Three states:
//   locked   - nothing started. The first try to switch something off
//              starts the countdown.
//   waiting  - the countdown runs. Blocking stays on.
//   unlocked - for UNLOCK_SECONDS you can switch things off, then it locks again.
//
// We save WHEN the countdown started (chrome.storage.local), not a running
// timer: the popup and its timers die every time it closes.
// Same globalThis/module.exports trick as url-logic.js.

(function () {
  const COOLDOWN_KEY = 'cooldownStartedAt';
  const COOLDOWN_SECONDS = 60; // the wait
  const UNLOCK_SECONDS = 2 * 60; // then, how long you may switch things off

  // Where are we? `startedAt` is what was saved (a time in ms, or junk),
  // `nowMs` is Date.now(). secondsLeft = seconds until the next state.
  function cooldownStatus(startedAt, nowMs) {
    // Missing, not a number, or in the future (the computer's clock was
    // changed): we can't trust it, so we start from "locked". That is the
    // safe side: it never lets you skip the wait.
    if (typeof startedAt !== 'number' || !Number.isFinite(startedAt) || startedAt > nowMs) {
      return { state: 'locked', secondsLeft: 0 };
    }
    const elapsedMs = nowMs - startedAt;
    const waitMs = COOLDOWN_SECONDS * 1000;
    const unlockMs = UNLOCK_SECONDS * 1000;
    // Math.ceil rounds up: 44.2 seconds left shows as 0:45, and 0:00 only
    // appears when the wait is really over.
    if (elapsedMs < waitMs) {
      return { state: 'waiting', secondsLeft: Math.ceil((waitMs - elapsedMs) / 1000) };
    }
    if (elapsedMs < waitMs + unlockMs) {
      return { state: 'unlocked', secondsLeft: Math.ceil((waitMs + unlockMs - elapsedMs) / 1000) };
    }
    return { state: 'locked', secondsLeft: 0 };
  }

  // 45 -> "0:45", 112 -> "1:52" for the popup.
  function clockLabel(seconds) {
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
  }

  // The sentence under the switches for each state ('' = hide the note).
  function cooldownMessage(status) {
    if (status.state === 'waiting') {
      return `Wait ${clockLabel(status.secondsLeft)} before you can turn this off. Blocking stays on meanwhile.`;
    }
    if (status.state === 'unlocked') return `You can turn blocking off for the next ${clockLabel(status.secondsLeft)}.`;
    return '';
  }

  // What a screen reader should hear, said ONCE per change of state
  // (accessibility pass 2). The note above is redrawn every second; if it were
  // the live region, the reader would say "Wait 0:59... Wait 0:58..." non-stop.
  // Returns '' when nothing new happened (same state as last second).
  function cooldownAnnouncement(previousState, status) {
    if (previousState === status.state || previousState === null) return '';
    if (status.state === 'waiting') return cooldownMessage(status);
    if (status.state === 'unlocked') return `The wait is over. ${cooldownMessage(status)}`;
    if (previousState === 'unlocked') return 'Locked again: turning blocking off needs a new 1-minute wait.';
    return '';
  }

  // A live region (role="status") is only read when its text CHANGES. Trying
  // the same switch twice gives the same sentence: a no-break space at the end
  // makes it new for the browser and the same to the ear.
  function freshMessage(previous, next) {
    if (next === '') return '';
    return previous === next ? `${next}\u00a0` : next;
  }

  const BlockerCooldown = {
    COOLDOWN_KEY, COOLDOWN_SECONDS, UNLOCK_SECONDS, cooldownStatus, clockLabel,
    cooldownMessage, cooldownAnnouncement, freshMessage,
  };

  globalThis.BlockerCooldown = BlockerCooldown;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BlockerCooldown;
  }
})();
