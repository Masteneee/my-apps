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

  // Build one row per site: <li><label>YouTube Shorts <input class="switch"></label></li>
  function render(settings) {
    list.textContent = ''; // clear old rows
    for (const site of SITES) {
      const item = document.createElement('li');
      const label = document.createElement('label');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'switch';
      checkbox.checked = settings[site.id];
      checkbox.addEventListener('change', () => save(site.id, checkbox.checked));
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
  function showCounts(stored) {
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
  const { MODE_KEY, cleanMode, modeSummary } = globalThis.BlockerMode;
  const modeRadios = document.querySelectorAll('input[name="mode"]');
  const scheduleBox = document.getElementById('schedule-times');
  const strictFrom = document.getElementById('strict-from');
  const strictTo = document.getElementById('strict-to');
  const modeSummaryText = document.getElementById('mode-summary');
  let modeSetting = cleanMode(undefined);
  let focusUntilNow = null;

  function showMode() {
    for (const radio of modeRadios) radio.checked = radio.value === modeSetting.mode;
    scheduleBox.hidden = modeSetting.mode !== 'schedule';
    strictFrom.value = modeSetting.strictFrom;
    strictTo.value = modeSetting.strictTo;
    modeSummaryText.textContent = modeSummary(modeSetting, new Date(), isFocusActive(focusUntilNow, Date.now()));
  }

  // cleanMode again before saving: an empty time box keeps the old time.
  function saveMode(changes) {
    modeSetting = cleanMode({ ...modeSetting, ...changes });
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

  // Keep the numbers live if something gets blocked while the popup is open.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[COUNTS_KEY]) showCounts(changes[COUNTS_KEY].newValue);
    if (area === 'local' && changes[FOCUS_KEY]) showFocus(changes[FOCUS_KEY].newValue);
  });
})();
