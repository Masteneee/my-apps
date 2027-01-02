// The stats page: reads the history that background.js saves (src/history.js)
// and draws it. It only READS storage, so it can't break the counts.
(function () {
  const { SITES } = globalThis.BlockerSettings;
  const { localDayKey } = globalThis.BlockerCounter;
  const { HISTORY_KEY, lastDays, summary, hourRange } = globalThis.BlockerHistory;

  const DAYS = 30;
  const LIGHTS = 10; // lights per column, like an old volume meter

  const meter = document.getElementById('meter');
  const lead = document.getElementById('lead');
  const channels = document.getElementById('channels');
  const peak = document.getElementById('peak');
  const peakHint = document.getElementById('peak-hint');
  const firstDay = document.getElementById('first-day');

  const labelFor = (id) => (SITES.find((site) => site.id === id) || { label: id }).label;

  // "2026-12-11" -> "Dec 11". Noon UTC avoids the date slipping a day.
  function shortDate(dayKey) {
    return new Date(dayKey + 'T12:00:00Z').toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  // How many of the 10 lights to turn on. Any day with at least one block gets
  // at least one light, so a small day never looks like a zero day.
  function litCount(total, biggest) {
    if (total === 0) return 0;
    return Math.max(1, Math.round((total / biggest) * LIGHTS));
  }

  function drawMeter(days) {
    // The busiest day fills all 10 lights; others are a share of it. The 1
    // keeps us from dividing by zero when every day is 0.
    const biggest = Math.max(1, ...days.map((d) => d.total));
    meter.replaceChildren();
    days.forEach((d, index) => {
      const column = document.createElement('li');
      column.className = 'column';
      if (index === days.length - 1) column.classList.add('is-today');
      // Screen readers read this label instead of counting lights.
      column.setAttribute('aria-label', `${shortDate(d.day)}: ${d.total} blocked`);
      column.title = `${shortDate(d.day)}: ${d.total}`;
      const lit = litCount(d.total, biggest);
      // Lights are added bottom to top; CSS (column-reverse) stacks them upward.
      for (let i = 0; i < LIGHTS; i++) {
        const light = document.createElement('span');
        light.className = i < lit ? 'light on' : 'light';
        column.appendChild(light);
      }
      meter.appendChild(column);
    });
    firstDay.textContent = shortDate(days[0].day);
  }

  function drawSites(sites, total) {
    channels.replaceChildren();
    if (sites.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'Nothing blocked yet.';
      channels.appendChild(empty);
      return;
    }
    for (const site of sites) {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = labelFor(site.id);
      const count = document.createElement('span');
      count.className = 'channel-count';
      count.textContent = site.count.toLocaleString();
      // The bar's width is this site's share of the total, set as a CSS variable.
      const bar = document.createElement('span');
      bar.className = 'channel-bar';
      bar.style.setProperty('--share', `${Math.round((site.count / total) * 100)}%`);
      row.append(name, count, bar);
      channels.appendChild(row);
    }
  }

  function draw(stored) {
    const today = localDayKey(new Date());
    const days = lastDays(stored, today, DAYS);
    const sum = summary(stored, today, DAYS);
    drawMeter(days);
    drawSites(sum.sites, sum.total);

    if (sum.total === 0) {
      lead.textContent = 'Nothing blocked in the last 30 days. Either the switches are off, or you stayed away. Nice.';
    } else {
      const quietDays = days.filter((d) => d.total === 0).length;
      const top = labelFor(sum.sites[0].id);
      lead.textContent =
        `${sum.total.toLocaleString()} blocked in the last 30 days, most of them on ${top}.` +
        // "0 of those days had none" says nothing, so skip it.
        (quietDays > 0 ? ` ${quietDays} ${quietDays === 1 ? 'day' : 'days'} had none.` : '');
    }

    if (sum.busiestHour === null) {
      peak.textContent = 'None yet';
      peakHint.textContent = '';
    } else {
      peak.textContent = hourRange(sum.busiestHour);
      peakHint.textContent = 'The hour when the most shorts got blocked. A good time to keep your phone in another room.';
    }
  }

  // What was drawn last, and for which day (see the timer below).
  let lastStored;
  let drawnDay = '';
  function drawAndRemember(stored) {
    lastStored = stored;
    drawnDay = localDayKey(new Date());
    draw(stored);
  }

  chrome.storage.local.get(HISTORY_KEY, (result) => drawAndRemember(result[HISTORY_KEY]));

  // Live: if a tab blocks something while this page is open, redraw.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[HISTORY_KEY]) drawAndRemember(changes[HISTORY_KEY].newValue);
  });

  // Left open past midnight, the page kept yesterday as its "today" column
  // until the next block (bug hunt 3). Once a minute, if the date changed,
  // draw the same history again with the new day.
  setInterval(() => {
    if (drawnDay !== '' && localDayKey(new Date()) !== drawnDay) drawAndRemember(lastStored);
  }, 60 * 1000);
})();
