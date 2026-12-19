// The popup: the "blocked today / all time" counter, and one on/off switch
// per site.
// - Switches are saved with chrome.storage.sync, which survives browser
//   restarts. Every open tab listens for changes (see src/blocker-core.js),
//   so a switch takes effect immediately, without reloading the page.
// - Counts are written by background.js into chrome.storage.local; the popup
//   only reads them.

(function () {
  const { SITES, STORAGE_KEY, withDefaults, setSiteEnabled } = globalThis.BlockerSettings;
  const { COUNTS_KEY, localDayKey, countsForDay } = globalThis.BlockerCounter;
  const { FOCUS_KEY, isFocusActive } = globalThis.BlockerFocus;
  const focusNote = document.getElementById('focus-note');
  const list = document.getElementById('site-list');
  const todayNumber = document.getElementById('count-today');
  const allTimeNumber = document.getElementById('count-all-time');

  // ---------- The cooldown (src/cooldown.js) ----------
  // Turning blocking off (or making it less strict) first needs a 60-second
  // wait. We only keep the START time of the wait, in chrome.storage.local:
  // the popup and its timers die when it closes, the saved time doesn't.
  const { COOLDOWN_KEY, cooldownStatus, cooldownMessage, cooldownAnnouncement, freshMessage } = globalThis.BlockerCooldown;
  const cooldownNote = document.getElementById('cooldown-note');
  let cooldownStartedAt = null;

  // The hidden line screen readers hear (accessibility pass 2). The note above
  // changes every second, so it is NOT a live region (it would talk non-stop);
  // this one only gets a sentence when something happens.
  const announcer = document.getElementById('announcer');
  function announce(text) {
    announcer.textContent = freshMessage(announcer.textContent, text);
  }
  let lastCooldownState = null; // null until the first drawing: opening the popup says nothing

  // Draw the note from the saved start time and the clock. Called once per
  // second by setInterval below, only to update the numbers on screen.
  function showCooldown() {
    const status = cooldownStatus(cooldownStartedAt, Date.now());
    const news = cooldownAnnouncement(lastCooldownState, status);
    if (news) announce(news);
    lastCooldownState = status.state;
    const text = cooldownMessage(status);
    cooldownNote.hidden = text === '';
    cooldownNote.textContent = text;
  }

  // Ask before any change that blocks less. Returns true if it may happen now.
  // If not, the first try starts the countdown; later tries just show it.
  function mayBlockLess() {
    const status = cooldownStatus(cooldownStartedAt, Date.now());
    if (status.state === 'unlocked') return true;
    if (status.state === 'locked') {
      cooldownStartedAt = Date.now();
      chrome.storage.local.set({ [COOLDOWN_KEY]: cooldownStartedAt });
    }
    lastCooldownState = null; // the line below says it: showCooldown mustn't say it twice
    showCooldown();
    // Every refused try is told why, even the second or third one (the switch
    // or key you just pressed was put back as it was).
    announce(cooldownMessage(cooldownStatus(cooldownStartedAt, Date.now())));
    return false;
  }

  // Build one row per site: <li><label>YouTube Shorts <input class="switch"></label></li>
  function render(settings) {
    list.textContent = ''; // clear old rows
    for (const site of SITES) {
      const item = document.createElement('li');
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'switch';
      // It looks like an on/off switch, so screen readers say "on"/"off" too.
      checkbox.setAttribute('role', 'switch');
      checkbox.checked = settings[site.id];
      checkbox.addEventListener('change', () => {
        // Switching ON is instant. Switching OFF waits for the cooldown:
        // until then we put the switch back on, so blocking never stops.
        if (!checkbox.checked && !mayBlockLess()) {
          checkbox.checked = true;
          return;
        }
        save(site.id, checkbox.checked);
      });
      label.append(site.label, checkbox);
      item.append(label);
      list.append(item);
    }
  }

  // Read the latest saved settings first, so two quick clicks on different
  // switches don't overwrite each other.
  function save(siteId, enabled) {
    chrome.storage.sync.get(STORAGE_KEY, (result) => {
      const next = setSiteEnabled(result[STORAGE_KEY], siteId, enabled);
      chrome.storage.sync.set({ [STORAGE_KEY]: next });
    });
  }

  // countsForDay shows 0 for "today" if the saved counts are from another day,
  // even before anything new gets blocked today.
  let lastCounts; // the saved counts, kept so the timer below can redraw them
  function showCounts(stored) {
    lastCounts = stored;
    const counts = countsForDay(stored, localDayKey(new Date()));
    // toLocaleString adds thousands separators: 1234 -> "1,234".
    todayNumber.textContent = counts.today.toLocaleString();
    allTimeNumber.textContent = counts.allTime.toLocaleString();
  }

  // Focus mode: say so, with the end time, so a switch that's "off" but
  // still blocking isn't a mystery.
  function showFocus(until) {
    focusUntilNow = typeof until === 'number' ? until : null;
    showMode(); // the "how strict" line says when a focus session overrides it
    if (!isFocusActive(until, Date.now())) {
      focusNote.hidden = true;
      return;
    }
    const end = new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    focusNote.textContent = `Focus session until ${end}: every site is blocked.`;
    focusNote.hidden = false;
  }

  // ---------- How strict (src/mode.js) ----------
  const { MODE_KEY, cleanMode, isLessStrict, modeSummary } = globalThis.BlockerMode;
  const modeRadios = document.querySelectorAll('input[name="mode"]');
  const scheduleBox = document.getElementById('schedule-times');
  const strictFrom = document.getElementById('strict-from');
  const strictTo = document.getElementById('strict-to');
  const modeSummaryText = document.getElementById('mode-summary');
  let modeSetting = cleanMode(undefined);
  // showFocus() (above) writes this variable even though it is declared here,
  // lower in the file. That's fine: showFocus only runs from a storage
  // callback, which fires after this whole file has finished running.
  let focusUntilNow = null;

  function showMode() {
    for (const radio of modeRadios) radio.checked = radio.value === modeSetting.mode;
    scheduleBox.hidden = modeSetting.mode !== 'schedule';
    strictFrom.value = modeSetting.strictFrom;
    strictTo.value = modeSetting.strictTo;
    modeSummaryText.textContent = modeSummary(modeSetting, new Date(), isFocusActive(focusUntilNow, Date.now()));
  }

  // cleanMode again before saving: an empty time box keeps the old time.
  // A change that blocks less (strict -> gentle, fewer strict hours...) waits
  // for the cooldown; showMode() then puts the keys and times back as saved.
  function saveMode(changes) {
    const next = cleanMode({ ...modeSetting, ...changes });
    if (isLessStrict(modeSetting, next) && !mayBlockLess()) {
      showMode();
      return;
    }
    modeSetting = next;
    chrome.storage.sync.set({ [MODE_KEY]: modeSetting });
    showMode();
  }

  for (const radio of modeRadios) {
    radio.addEventListener('change', () => saveMode({ mode: radio.value }));
  }
  strictFrom.addEventListener('change', () => saveMode({ strictFrom: strictFrom.value }));
  strictTo.addEventListener('change', () => saveMode({ strictTo: strictTo.value }));

  chrome.storage.sync.get(MODE_KEY, (result) => {
    modeSetting = cleanMode(result[MODE_KEY]);
    showMode();
  });

  // A popup closes as soon as you click away, so the stats get their own tab.
  // chrome.tabs.create needs no extra permission for our own pages.
  document.getElementById('open-stats').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('stats/stats.html') });
  });

  chrome.storage.sync.get(STORAGE_KEY, (result) => {
    render(withDefaults(result[STORAGE_KEY]));
  });
  chrome.storage.local.get(FOCUS_KEY, (result) => showFocus(result[FOCUS_KEY]));

  chrome.storage.local.get(COUNTS_KEY, (result) => showCounts(result[COUNTS_KEY]));

  chrome.storage.local.get(COOLDOWN_KEY, (result) => {
    cooldownStartedAt = result[COOLDOWN_KEY];
    showCooldown();
  });
  // Redraw only: the real state always comes from cooldownStartedAt and the clock.
  // The two lines that depend on the time are redrawn too. When a focus
  // session ends, nobody writes to storage (the end time just passes), so
  // before, an open popup kept saying "Focus session until 14:30" after
  // 14:30. Same for a schedule crossing its start or end time.
  // Only the text: showMode() would also reset a time box you're typing in.
  setInterval(() => {
    showCooldown();
    if (!focusNote.hidden && !isFocusActive(focusUntilNow, Date.now())) focusNote.hidden = true;
    modeSummaryText.textContent = modeSummary(modeSetting, new Date(), isFocusActive(focusUntilNow, Date.now()));
    // Same for "today": open across midnight, it showed yesterday's number
    // until the next block. countsForDay gives 0 once the saved day is over.
    if (lastCounts !== undefined) showCounts(lastCounts);
  }, 1000);

  // Keep the numbers live if something gets blocked while the popup is open.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[COUNTS_KEY]) showCounts(changes[COUNTS_KEY].newValue);
    if (area === 'local' && changes[FOCUS_KEY]) showFocus(changes[FOCUS_KEY].newValue);
  });
})();
