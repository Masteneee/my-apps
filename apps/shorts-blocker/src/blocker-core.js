// Shared engine for every site's content script (sites/*.js).
// Each site only describes WHAT to block; this file handles the parts that are
// the same everywhere: reading the on/off switch, reacting when you flip it in
// the popup, and re-checking the page when it changes (MutationObserver).
//
// Loaded after src/url-logic.js, src/settings.js, src/hiding.js, src/focus.js
// and src/mode.js
// (see manifest.json).

(function () {
  const { STORAGE_KEY, isSiteEnabled } = globalThis.BlockerSettings;
  const { FOCUS_KEY, isFocusActive } = globalThis.BlockerFocus;
  const { MODE_KEY, WAIT_SECONDS, PASS_MINUTES, effectiveMode, passIsValid } = globalThis.BlockerMode;
  const { planHiding } = globalThis.BlockerHiding;

  // Put on <html> while blocking is on. Every rule in sites/*.css starts with
  // html[data-shorts-blocker="on"], so removing this one attribute instantly
  // un-hides everything when you switch a site off in the popup.
  const ACTIVE_ATTR = 'data-shorts-blocker';

  // Put on single elements that a site script decided to hide.
  const HIDDEN_ATTR = 'data-shorts-blocker-hidden';

  // Put on <html> while a "Watch anyway" pass is running. sites/tiktok.css
  // hides the whole page, so it needs to know when you are allowed to see it.
  const PASS_ATTR = 'data-shorts-blocker-pass';

  // The friendly "go do something else" page, packaged inside the extension.
  function blockedPageUrl() {
    return chrome.runtime.getURL('blocked/blocked.html');
  }

  // Tells background.js that `amount` more shorts were blocked, for the
  // "blocked today / all time" counter in the popup.
  function reportBlocked(amount) {
    if (amount <= 0) return;
    try {
      // .catch: if the extension was just reloaded, this old tab can't reach it
      // anymore. Missing one count is fine; crashing the page script isn't.
      chrome.runtime.sendMessage({ type: 'blocked', amount }).catch(() => {});
    } catch {
      // Same reason as above, for older Chrome versions that throw instead.
    }
  }

  // Hides every link that passes `isMatch`, or the box around it.
  // - linkSelector: a quick CSS pre-filter, e.g. 'a[href*="/reel/"]'
  // - isMatch: a tested function from url-logic.js that gives the real answer
  // - containerSelector: the "card" to hide; if none is found, hide the link
  // Only boxes hidden for the FIRST time are counted, so the same Short isn't
  // counted again every time the page changes. planHiding (src/hiding.js)
  // makes the decision; it also shows a box again when the site reused it
  // for a normal video (before, a reused card stayed hidden forever).
  function hideLinks(linkSelector, isMatch, containerSelector) {
    const links = [...document.querySelectorAll(linkSelector)].map((link) => ({
      // link.href is always the full URL, even if the HTML says "/reel/abc".
      href: link.href,
      box: (containerSelector && link.closest(containerSelector)) || link,
    }));
    const hiddenNow = document.querySelectorAll(`[${HIDDEN_ATTR}]`);
    const { hide, unhide } = planHiding(links, isMatch, hiddenNow);
    for (const box of hide) box.setAttribute(HIDDEN_ATTR, '');
    for (const box of unhide) box.removeAttribute(HIDDEN_ATTR);
    reportBlocked(hide.length);
  }

  // Leaves a short-video page (counts as one block).
  // The page keeps running for a moment after location.replace(), and the
  // MutationObserver can call check() again during that time. The flag makes
  // sure we redirect, and count, only once.
  let redirecting = false;
  function leaveTo(url) {
    if (redirecting) return;
    redirecting = true;
    reportBlocked(1);
    // replace() instead of assigning location.href, so the Back button
    // doesn't bounce you straight back into the short video.
    location.replace(url);
  }

  // ---------- Strict, gentle, schedule (src/mode.js) ----------
  // start() keeps these up to date from storage.
  let modeSetting;
  let focusIsOn = false;
  // Set to true by every redirectTo() call during one check. If a check ends
  // without asking for it (you moved to a normal page inside the same site),
  // the pause screen goes away by itself.
  let pageBlockAsked = false;

  // "Watch anyway" gives a pass for THIS tab only (sessionStorage is per tab)
  // for PASS_MINUTES. When it runs out, the next check shows the pause again.
  const PASS_KEY = 'shortsBlockerPassUntil';
  function hasPass() {
    try {
      return passIsValid(Number(sessionStorage.getItem(PASS_KEY)), Date.now());
    } catch {
      return false; // storage blocked by the site: no pass, so you get the pause
    }
  }
  function givePass() {
    try {
      sessionStorage.setItem(PASS_KEY, String(Date.now() + PASS_MINUTES * 60000));
    } catch {
      // can't save: the pause will simply show again on the next page
    }
  }

  // What the sites call when the WHOLE page is a short video.
  // strict: leave right away. gentle: show the pause screen instead.
  function redirectTo(url) {
    pageBlockAsked = true;
    const strict = effectiveMode(modeSetting, new Date(), focusIsOn) === 'strict';
    const allowed = !strict && hasPass();
    // toggleAttribute(name, true) adds it, (name, false) takes it away. Done on
    // every check (at least every 10 seconds), so the page hides again soon
    // after the pass runs out.
    document.documentElement.toggleAttribute(PASS_ATTR, allowed);
    if (allowed) return;
    if (strict) {
      hidePause();
      leaveTo(url);
      return;
    }
    showPause(url);
  }

  // ---------- The pause screen (gentle mode) ----------
  // Drawn inside a "shadow root": a private bubble of HTML and CSS that the
  // website's own styles can't reach, and that can't break the website.
  // Everything here is fixed text: no page content goes in.
  let pauseHost = null;
  let pauseTimer = null;
  let videoTimer = null;

  const PAUSE_CSS = `
    :host { all: initial; }
    .veil {
      position: fixed; inset: 0; z-index: 2147483647;
      display: grid; place-items: center; padding: 20px;
      background: rgba(22, 21, 20, 0.92);
      font-family: system-ui, sans-serif; color: #f1efea;
    }
    .box {
      width: min(380px, 100%); padding: 22px;
      background: #201f1d; border-radius: 16px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.5);
    }
    .screen {
      background: #0d0e0b; border-radius: 10px; padding: 14px 16px;
      box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.6);
      display: flex; align-items: baseline; justify-content: space-between;
    }
    .label { color: #c9c3b4; font: 11px ui-monospace, Consolas, monospace; letter-spacing: .1em; text-transform: uppercase; }
    .digits { color: #ffb35c; font: 700 44px ui-monospace, Consolas, monospace; text-shadow: 0 0 8px rgba(255, 179, 92, .4); }
    h1 { font-size: 18px; margin: 16px 0 6px; }
    p { font-size: 14px; line-height: 1.45; color: #aaa59c; margin: 0 0 16px; }
    .row { display: flex; gap: 10px; flex-wrap: wrap; }
    button {
      font: inherit; font-size: 14px; border-radius: 999px; padding: 10px 16px;
      cursor: pointer; border: 1px solid #34322e; background: transparent; color: #f1efea;
    }
    button.leave { background: #ff8a4c; color: #2a1206; border-color: #ff8a4c; font-weight: 600; }
    button:disabled { opacity: .45; cursor: default; }
    button:focus-visible { outline: 2px solid #ffb35c; outline-offset: 2px; }
  `;

  // Where "Leave this page" goes. Kept outside showPause because the site can
  // move to another short while the pause is up (YouTube's Back button or
  // arrow keys, without reloading). Before, the button kept the FIRST page's
  // address and sent you to the normal player of a different video.
  let pauseLeaveUrl = null;

  function showPause(leaveUrl) {
    pauseLeaveUrl = leaveUrl; // always the page you're on now
    if (pauseHost) return; // already showing
    pauseHost = document.createElement('shorts-blocker-pause');
    const root = pauseHost.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = PAUSE_CSS;

    const veil = document.createElement('div');
    veil.className = 'veil';
    veil.setAttribute('role', 'dialog');
    veil.setAttribute('aria-modal', 'true');
    veil.setAttribute('aria-label', 'Pause before short videos');
    const box = document.createElement('div');
    box.className = 'box';

    const screen = document.createElement('div');
    screen.className = 'screen';
    const label = document.createElement('span');
    label.className = 'label';
    label.textContent = 'Pause';
    const digits = document.createElement('span');
    digits.className = 'digits';
    digits.setAttribute('aria-hidden', 'true');
    screen.append(label, digits);

    const title = document.createElement('h1');
    title.textContent = 'Short videos ahead.';
    const text = document.createElement('p');
    text.textContent = `Take ${WAIT_SECONDS} seconds. If you still want them after that, you get ${PASS_MINUTES} minutes in this tab.`;

    const row = document.createElement('div');
    row.className = 'row';
    const leave = document.createElement('button');
    leave.className = 'leave';
    leave.textContent = 'Leave this page';
    leave.addEventListener('click', () => {
      const url = pauseLeaveUrl; // read before hidePause() clears it
      hidePause();
      leaveTo(url);
    });
    const stay = document.createElement('button');
    stay.disabled = true;
    stay.addEventListener('click', () => {
      givePass();
      // Show the page now: the next check comes when the page changes, or up to 10 seconds later.
      document.documentElement.setAttribute(PASS_ATTR, '');
      hidePause();
    });
    row.append(leave, stay);

    box.append(screen, title, text, row);
    veil.append(box);
    root.append(style, veil);
    // <body> may not exist yet at document_start, <html> always does.
    document.documentElement.appendChild(pauseHost);
    leave.focus();

    // The countdown. Counting from the start time (not "minus one each tick")
    // stays right even if the tab was in the background and ticks were late.
    const endsAt = Date.now() + WAIT_SECONDS * 1000;
    function tick() {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      digits.textContent = String(left).padStart(2, '0');
      stay.textContent = left > 0 ? `Watch anyway in ${left}` : `Watch anyway (${PASS_MINUTES} min)`;
      stay.disabled = left > 0;
      if (left === 0) clearInterval(pauseTimer);
    }
    tick();
    pauseTimer = setInterval(tick, 250);

    // Keep any video behind the pause screen paused (some sites autoplay).
    videoTimer = setInterval(() => {
      for (const video of document.querySelectorAll('video')) video.pause();
    }, 400);
  }

  function hidePause() {
    clearInterval(pauseTimer);
    clearInterval(videoTimer);
    if (pauseHost) pauseHost.remove();
    pauseHost = null;
    pauseLeaveUrl = null;
  }

  // site: an ID from settings.js ("youtube", "instagram", ...)
  // check: the site's function that redirects and hides things on the page
  function start(site, check) {
    // We don't know the saved setting yet (reading storage takes a moment),
    // so we assume ON for the CSS. That way nothing flashes on screen if the
    // site is blocked, which is the normal case. JS checks (like redirects)
    // wait until we really know.
    let enabled = null; // null = "not loaded yet"
    document.documentElement.setAttribute(ACTIVE_ATTR, 'on');

    // Two things decide: your switch for this site, and focus mode (a Révise
    // focus session turns every site on until it ends).
    let settings;
    let focusUntil = null;
    let focusTimeout = null;

    function apply() {
      enabled = isSiteEnabled(settings, site) || isFocusActive(focusUntil, Date.now());
      focusIsOn = isFocusActive(focusUntil, Date.now());
      if (enabled) {
        document.documentElement.setAttribute(ACTIVE_ATTR, 'on');
        scheduleCheck();
      } else {
        document.documentElement.removeAttribute(ACTIVE_ATTR);
        hidePause();
      }
    }

    // At most one check per animation frame, however often the page changes.
    let checkScheduled = false;
    function scheduleCheck() {
      if (!enabled || checkScheduled) return;
      checkScheduled = true;
      requestAnimationFrame(() => {
        checkScheduled = false;
        if (!enabled) return;
        // Some sites rewrite <html>'s attributes; put ours back if it vanished.
        if (!document.documentElement.hasAttribute(ACTIVE_ATTR)) {
          document.documentElement.setAttribute(ACTIVE_ATTR, 'on');
        }
        pageBlockAsked = false;
        check();
        // Not a short-video page any more (or never was): no pause screen.
        if (!pageBlockAsked) hidePause();
      });
    }

    // Read the saved switches. chrome.storage.sync keeps them after a browser
    // restart (and across your Chrome profiles if sync is on).
    // The switches and the mode are read together, so the first check
    // already knows whether to leave right away or show the pause.
    chrome.storage.sync.get([STORAGE_KEY, MODE_KEY], (result) => {
      settings = result[STORAGE_KEY];
      modeSetting = result[MODE_KEY];
      apply();
    });

    // Focus mode lives in chrome.storage.local (written by background.js).
    // When it ends, nobody writes anything, so we set an alarm clock
    // (setTimeout) to re-apply the switches at the end time.
    function setFocus(until) {
      focusUntil = typeof until === 'number' ? until : null;
      clearTimeout(focusTimeout);
      if (isFocusActive(focusUntil, Date.now())) {
        // +500 ms: wake up a moment AFTER the end, so isFocusActive() is
        // surely false by then and the switches really go back to normal.
        focusTimeout = setTimeout(apply, focusUntil - Date.now() + 500);
      }
      // Wait for the switches before the first apply (settings undefined
      // would mean "use the defaults" and could flash the wrong state).
      if (enabled !== null) apply();
    }
    chrome.storage.local.get(FOCUS_KEY, (result) => setFocus(result[FOCUS_KEY]));

    // Fires in every open tab when the popup saves a change (or focus mode
    // starts or stops), so it works right away, without reloading the page.
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'sync' && changes[STORAGE_KEY]) {
        settings = changes[STORAGE_KEY].newValue;
        apply();
      }
      if (area === 'sync' && changes[MODE_KEY]) {
        modeSetting = changes[MODE_KEY].newValue;
        apply();
      }
      if (area === 'local' && changes[FOCUS_KEY]) {
        setFocus(changes[FOCUS_KEY].newValue);
      }
    });

    const observer = new MutationObserver(scheduleCheck);
    // childList: elements added or removed. attributeFilter href: a reused
    // card that only gets a new link address (no element added) is checked
    // too. Only "href", so our own data-shorts-blocker attributes don't wake
    // the observer up again and again.
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href'],
    });
    window.addEventListener('popstate', scheduleCheck);
    // Some things change with TIME, not with the page: a "Watch anyway" pass runs
    // out, or the schedule turns strict. On a page that stays still, nothing
    // above would notice, so also look every 10 seconds (a check is quick, and
    // it does nothing if the pause screen is already up).
    setInterval(scheduleCheck, 10000);

    // Returned so a site can trigger a check from its own events.
    return { scheduleCheck };
  }

  globalThis.BlockerCore = { start, hideLinks, redirectTo, blockedPageUrl };
})();
