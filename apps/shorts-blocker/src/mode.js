// How strict the blocker is. Pure logic, tested in tests/mode.test.js.
//
// Three choices, saved in chrome.storage.sync under MODE_KEY:
//   strict   - short-video pages are blocked, like before
//   gentle   - a short-video page shows a 10-second pause first, then a
//              "Watch anyway" button lets you in for 10 minutes in that tab
//   schedule - strict between strictFrom and strictTo (say 8:00 to 21:00,
//              your study hours), gentle the rest of the time
// A Révise focus session is ALWAYS strict, whatever you picked.
// Feed shelves stay hidden in every mode: the pause is about pages you open
// on purpose, not about things pushed at you.

(function () {
  const MODE_KEY = 'blockMode';
  const MODES = ['strict', 'gentle', 'schedule'];
  const DEFAULT_MODE = Object.freeze({ mode: 'strict', strictFrom: '08:00', strictTo: '21:00' });
  const WAIT_SECONDS = 10;
  const PASS_MINUTES = 10;

  const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

  // "21:30" -> 1290 (minutes after midnight), or null if it isn't a time.
  function minutesOf(time) {
    // Only text counts (bug hunt 4): exec() turns ["08:00"] into "08:00" by
    // itself, so a list saved by mistake passed as a time.
    if (typeof time !== 'string') return null;
    const match = TIME_PATTERN.exec(time);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  }

  // Whatever was saved (or nothing, or junk) -> a complete, clean setting.
  function cleanMode(stored) {
    const result = { ...DEFAULT_MODE };
    if (!stored || typeof stored !== 'object') return result;
    if (MODES.includes(stored.mode)) result.mode = stored.mode;
    if (minutesOf(stored.strictFrom) !== null) result.strictFrom = stored.strictFrom;
    if (minutesOf(stored.strictTo) !== null) result.strictTo = stored.strictTo;
    return result;
  }

  // Is `minutes` inside from..to? Handles ranges that cross midnight
  // (22:00 to 06:00). from === to means "all day".
  function inRange(minutes, from, to) {
    if (from === to) return true;
    // Normal range (8:00 to 21:00): you must be after the start AND before
    // the end. Range over midnight (22:00 to 06:00): late evening OR early
    // morning counts, because no minute is both after 22:00 and before 6:00.
    return from < to ? minutes >= from && minutes < to : minutes >= from || minutes < to;
  }

  // The rule that applies right now: 'strict' or 'gentle'.
  function effectiveMode(stored, date, focusActive) {
    if (focusActive) return 'strict';
    const setting = cleanMode(stored);
    if (setting.mode !== 'schedule') return setting.mode;
    const now = date.getHours() * 60 + date.getMinutes();
    return inRange(now, minutesOf(setting.strictFrom), minutesOf(setting.strictTo)) ? 'strict' : 'gentle';
  }

  // A pass from "Watch anyway": valid until its end time, and never longer
  // than PASS_MINUTES from now (a changed clock can't make it last a day).
  function passIsValid(until, nowMs) {
    return typeof until === 'number' && until > nowMs && until <= nowMs + PASS_MINUTES * 60000;
  }

  // How strict each choice is: a higher number blocks more.
  const STRICTNESS = { gentle: 0, schedule: 1, strict: 2 };

  // True if going from `before` to `after` blocks LESS at some moment of the
  // day. The popup uses it to decide if a change must wait for the cooldown
  // (src/cooldown.js). Making things stricter never waits.
  function isLessStrict(before, after) {
    const oldSetting = cleanMode(before);
    const newSetting = cleanMode(after);
    if (oldSetting.mode !== newSetting.mode) {
      return STRICTNESS[newSetting.mode] < STRICTNESS[oldSetting.mode];
    }
    // Same choice. Only a schedule's hours matter (strict and gentle ignore them).
    if (newSetting.mode !== 'schedule') return false;
    // Check every minute of the day: was it strict before and not anymore?
    const oldFrom = minutesOf(oldSetting.strictFrom);
    const oldTo = minutesOf(oldSetting.strictTo);
    const newFrom = minutesOf(newSetting.strictFrom);
    const newTo = minutesOf(newSetting.strictTo);
    for (let minute = 0; minute < 24 * 60; minute++) {
      if (inRange(minute, oldFrom, oldTo) && !inRange(minute, newFrom, newTo)) return true;
    }
    return false;
  }

  // "21:00" -> "9:00 PM" for the popup.
  function timeLabel(time) {
    const minutes = minutesOf(time);
    if (minutes === null) return time;
    const h = Math.floor(minutes / 60);
    const m = String(minutes % 60).padStart(2, '0');
    return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
  }

  // One line for the popup: what applies now.
  function modeSummary(stored, date, focusActive) {
    // The green note above the switches already says every site is blocked.
    // This line sits under the keys, so it says what happens to your choice.
    if (focusActive) return 'Your choice comes back after the focus session.';
    const setting = cleanMode(stored);
    const now = effectiveMode(setting, date, false);
    if (setting.mode === 'strict') return 'Strict: short-video pages are always blocked.';
    if (setting.mode === 'gentle') return `Gentle: a ${WAIT_SECONDS}-second pause, then you choose.`;
    // Same start and end means "all day" (see inRange), so there is no
    // "gentle after ..." time to promise.
    if (setting.strictFrom === setting.strictTo) return 'Strict all day (the start and end times are the same).';
    return now === 'strict'
      ? `Strict right now, gentle after ${timeLabel(setting.strictTo)}.`
      : `Gentle right now, strict from ${timeLabel(setting.strictFrom)}.`;
  }

  const BlockerMode = {
    MODE_KEY, WAIT_SECONDS, PASS_MINUTES,
    minutesOf, cleanMode, inRange, effectiveMode, passIsValid, isLessStrict, timeLabel, modeSummary,
  };

  globalThis.BlockerMode = BlockerMode;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BlockerMode;
  }
})();
