# LEARNING.md: Short-Form Blocker

## Stage 1: Skeleton + YouTube (2026-11-04)

### What we built
A Chrome extension that runs on YouTube. It hides every Shorts section you normally see (home shelf, sidebar link, search results, "up next" list, channel Shorts tab) and turns any `/shorts/ID` page into the normal video player at `/watch?v=ID`. Clicking the extension icon opens a small popup that says it is active. The URL logic lives in its own file and has 11 automated tests.

### New concepts

**Chrome extension and manifest.json.** An extension is just a folder of HTML, CSS and JavaScript files. `manifest.json` is its ID card: it tells Chrome the name, the version of the extension system (Manifest V3 is the current one), and which files to run on which websites. Chrome reads it first, so if it has a typo, nothing loads.

**Content script.** A JavaScript file Chrome injects into a web page you visit, as if the website had included it itself. It can read and change the page's HTML (the DOM), but it can't see the website's own JavaScript variables. Ours is `src/youtube.js`, and `"matches"` in the manifest limits it to YouTube.

**The DOM.** When a browser loads HTML, it turns it into a tree of objects you can work with from JavaScript, called the DOM (Document Object Model). `document.querySelectorAll('a')` finds every link in that tree, and `element.closest('ytd-video-renderer')` walks up the tree to find the box that contains an element. Changing the DOM changes what you see on screen.

**MutationObserver.** YouTube doesn't load one finished page: it keeps adding videos as you scroll and swaps content when you click, without reloading. A script that runs once at the start would miss all of that. A `MutationObserver` is a built-in browser tool that you give a function to, and it calls that function every time the HTML inside the element you're watching changes. We watch the whole page (`subtree: true`) and re-check for Shorts each time.

**Throttling (one check per frame).** While YouTube loads, the page can change hundreds of times per second, and re-scanning the page every single time would make it laggy. So we use a flag (`checkScheduled`) and `requestAnimationFrame`: the first change books one check for the next screen refresh, and all other changes before then are ignored because a check is already booked.

**CSS selectors with `:has()`.** A selector is the "address" CSS uses to find elements, like `ytd-reel-shelf-renderer` (a tag YouTube invented) or `[aria-label="Shorts"]` (an attribute). `:has(...)` means "an element that contains ...", so `ytd-guide-entry-renderer:has(a[title="Shorts"])` hides the sidebar entry holding the Shorts link. CSS applies before JavaScript runs, so these sections never flash on screen.

**Pure functions and unit tests.** A pure function only takes inputs and returns an output: no page, no network, no Chrome. `shortsToWatchUrl('/shorts/abc...')` always gives the same answer, so we can check it automatically with Vitest, which runs in Node without a browser. That's why the URL logic is separated from the DOM code.

**`globalThis` and `module.exports`.** Chrome content scripts are "classic" scripts, which can't use `import`/`export`. So `url-logic.js` puts its functions on `globalThis` (the shared global object, so `youtube.js` can use them) and also on `module.exports` (so Vitest can import them). The manifest loads `url-logic.js` before `youtube.js`, which is why the order in `"js": [...]` matters.

### New dependency
**Vitest** (dev dependency only, never shipped in the extension). It runs our tests with `npm test`. It saves real work because it gives readable failure messages and `expect(...).toBe(...)` checks for free. I installed version 5 because older versions have known security issues reported by `npm audit`.

### Files changed
- `manifest.json`: extension settings; injects `url-logic.js`, `youtube.js` and `youtube.css` on YouTube and sets the popup.
- `src/url-logic.js`: `getShortsId`, `isShortsUrl`, `shortsToWatchUrl` (pure functions).
- `src/youtube.js`: redirect plus hiding cards that link to Shorts, using a MutationObserver.
- `src/youtube.css`: hides known Shorts sections by their YouTube tag names.
- `popup/popup.html`, `popup/popup.css`: the popup window.
- `tests/url-logic.test.js`: 11 tests for the URL logic.
- `package.json`, `package-lock.json`: Vitest and the `npm test` script.
- `.gitignore`: keeps `node_modules/` out of git.
- `README.md`: how to load the extension, test it by hand, run tests.

### Most important lines
```js
const observer = new MutationObserver(scheduleCheck);
observer.observe(document.documentElement, { childList: true, subtree: true });
```
"Call `scheduleCheck` whenever elements are added or removed anywhere inside `<html>`." `childList` means "added/removed children", `subtree` means "at any depth, not only direct children".

```js
location.replace(watchUrl);
```
Goes to the normal player. `replace` (instead of `location.href = ...`) swaps the current history entry, so pressing Back doesn't drop you into the Short and redirect you again in a loop.

### Decisions
- Stage 1's popup only shows a status message; the on/off switches belong to Stage 2.
- Shorts redirect is done in the content script (not with `declarativeNetRequest` rules), because one place for all YouTube logic is simpler to understand and covers in-page navigation too.
- Hidden elements get a `data-shorts-blocker-hidden` attribute instead of being deleted, because YouTube's own code can crash or re-add elements it expects to find.

### Practice exercise
YouTube also shows a "Shorts" filter chip at the top of search results. Find it yourself: search something on YouTube, right-click the "Shorts" chip, choose **Inspect**, and look at its tag name and attributes in the Elements panel. Then add one selector for it in `src/youtube.css`, reload the extension, and check the chip is gone. Bonus: add a test in `tests/url-logic.test.js` checking that `isShortsUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ?t=5')` is `true`.

### Quiz
1. Why wouldn't hiding Shorts once, when the page first loads, be enough on YouTube?
2. Why does `url-logic.js` have to be listed before `youtube.js` in `manifest.json`?

Answers

1. YouTube adds new content as you scroll and when you navigate without a full reload, so new Shorts would appear after the first check. The MutationObserver re-checks on every change.
2. Chrome runs the files in the listed order. `youtube.js` reads `globalThis.ShortsUrl`, which only exists after `url-logic.js` has run.

## Stage 2: Other sites + settings (2026-11-04)

### What we built
The blocker now works on five sites, and the popup has one on/off switch per site. Instagram loses its Reels button and Reels posts, and a Reel link opens as a normal post. TikTok is replaced by a friendly "Nothing to swipe here." page. Facebook Reels and Snapchat Spotlight are hidden from the feed and their pages show that same friendly page. Your switches are saved with `chrome.storage.sync`, so they survive a restart, and they apply instantly to tabs that are already open. YouTube now also works when it's displayed in French. The new URL and settings logic has 18 new tests (29 in total).

### New concepts

**`chrome.storage.sync`.** A small key/value storage that Chrome gives extensions. Unlike a normal variable, it's still there after you close Chrome, and if you're signed into Chrome with sync on, it follows you to your other computers. It's asynchronous: `chrome.storage.sync.get(key, callback)` doesn't return the answer, it calls your function later with it. That's why our code "assumes on" for a split second until the answer arrives.

**Permissions.** Extensions must declare in `manifest.json` which Chrome features they use. `"permissions": ["storage"]` is what unlocks `chrome.storage`. Asking only for what you need is good practice: users (and the Chrome Web Store) are suspicious of extensions that ask for a lot.

**Events across tabs (`chrome.storage.onChanged`).** When the popup saves a setting, Chrome tells every content script that is listening, in every open tab. Our scripts react by adding or removing one attribute on `<html>`, so a switch works immediately without reloading.

**One attribute to switch all the CSS.** Content-script CSS from the manifest can't be turned off by JavaScript. So every rule starts with `html[data-shorts-blocker="on"]`: "only when `<html>` has this attribute". Removing that single attribute makes all the rules stop matching at once.

**Sharing code between sites (a small "engine").** All five sites need the same plumbing: read the switch, listen for changes, watch the page. Instead of copying it five times, it lives once in `src/blocker-core.js`, and each `sites/*.js` file only says what is special about its site (a `check` function). If Facebook changes its layout, you only open `sites/facebook.js` and `sites/facebook.css`.

**`web_accessible_resources`.** Files inside an extension are private by default: a website tab can't open them. Listing `blocked/blocked.html` there (only for TikTok, Facebook and Snapchat) lets those tabs navigate to our friendly page with `chrome.runtime.getURL(...)`, which turns a file path into its full `chrome-extension://...` address.

**Language-independent selectors.** Matching the visible word "Shorts" breaks when the page is in another language. Matching what doesn't get translated is safer: tag names (`ytd-reel-shelf-renderer`), and link addresses (`a[href^="/shorts"]`, `a[href$="/reels/"]`). `^=` means "starts with", `$=` "ends with", `*=` "contains", and an `i` before `]` makes the comparison ignore upper/lower case.

**Defaults and "cleaning" saved data.** The first time the extension runs, storage is empty, and if we add a sixth site later, old saved settings won't mention it. `withDefaults` handles both: start from the defaults, then copy over only valid saved values. Code that reads saved data should never trust it blindly.

### Files changed
- `manifest.json`: version 0.2.0, `storage` permission, one content-script entry per site, `web_accessible_resources` for the friendly page.
- `src/url-logic.js`: added `getInstagramReelCode`, `instagramRedirectUrl`, `isFacebookReelUrl`, `isSnapchatSpotlightUrl`.
- `src/settings.js` (new): the site list, `DEFAULT_SETTINGS`, `withDefaults`, `isSiteEnabled`, `setSiteEnabled`.
- `src/blocker-core.js` (new): shared engine (`start`, `hideLinks`, `blockedPageUrl`).
- `sites/youtube.js`, `sites/youtube.css` (moved from `src/`): now use the engine; CSS scoped to the on/off attribute and given language-independent selectors.
- `sites/instagram.*`, `sites/tiktok.*`, `sites/facebook.*`, `sites/snapchat.*` (new): each site's rules.
- `blocked/blocked.html`, `blocked/blocked.css` (new): the friendly page.
- `popup/popup.html`, `popup/popup.js` (new), `popup/popup.css`: the switches.
- `tests/url-logic.test.js`: tests for the new URL functions. `tests/settings.test.js` (new): tests for settings.
- `README.md`: new sites, hand tests for switches and French YouTube, new file list.

### Most important lines
```js
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes[STORAGE_KEY]) {
    apply(changes[STORAGE_KEY].newValue);
  }
});
```
"Whenever saved settings change, re-apply them on this page." `changes` only contains the keys that changed, and `newValue` is what was just saved. This is why flipping a switch in the popup works instantly.

```js
if (!isMatch(link.href)) continue;
const box = (containerSelector && link.closest(containerSelector)) || link;
```
The CSS selector is a fast but rough filter; `isMatch` is the precise, tested answer. Then `||` means "use the post around the link if there is one, otherwise the link itself".

```css
html[data-shorts-blocker="on"] a[href$="/reels/"] { display: none !important; }
```
Hide every link ending in `/reels/`, but only while the switch is on.

### Decisions
- **French YouTube:** YouTube keeps the name "Shorts" untranslated in French, so Stage 1 already worked there. To be safe in every language, I added address-based rules (`a[href^="/shorts"]`, `a[href$="/shorts"]`) and kept the label rules as backups, now case-insensitive.
- **Instagram Reels open as posts** (`/p/CODE/`), like YouTube Shorts open in the normal player: you can still watch what a friend sent, without the endless swipe. **Facebook and Snapchat** don't have a reliable "normal" address for a Reel/Spotlight, so those pages show the friendly page instead.
- **One friendly page for every blocked site**, with no JavaScript, because it's simpler and MV3 doesn't allow inline scripts anyway.
- **All settings are stored under one key** (`enabledSites`) as one object, which is simpler to read and save than five separate keys.
- **Snapchat:** only `www.snapchat.com` (where Spotlight is). `web.snapchat.com` is for chatting and is left alone.
- **TikTok switched off later:** the friendly page can't bring TikTok back by itself; you turn off the switch and open TikTok again (the page says so).
- I couldn't test on the real sites from here: the selectors for Instagram, Facebook and Snapchat are based on their link addresses, which change less often than their layout, but check them by hand with the README steps.

### Practice exercise
Add a sixth site yourself, for example X/Twitter videos or another site you scroll too much. Add it to `SITES` in `src/settings.js`, create `sites/<name>.js` and `sites/<name>.css` by copying `sites/snapchat.*`, and add a content-script entry in `manifest.json`. Run `npm test`: the `DEFAULT_SETTINGS` test will fail because the list changed. Read the error and update the test. Then reload the extension and check the new switch appears in the popup.

### Quiz
1. Why does every CSS rule in `sites/` start with `html[data-shorts-blocker="on"]`?
2. Why is `a[href$="/reels/"]` better than looking for a button with the text "Reels"?

Answers

1. CSS injected by the manifest can't be switched off by JavaScript. Scoping every rule to that attribute means `blocker-core.js` can turn all the hiding on or off by adding or removing one attribute on `<html>`.
2. The text changes with the language (and Instagram can rename the button), but the link address stays the same in every language.

## Stage 3: Polish + tests (2026-11-04)

### What we built
The popup now shows two numbers, **blocked today** and **all time**, above a cleaner list of real toggle switches. Every Short card hidden for the first time counts as one, and so does every redirect (a Short opened in the normal player, TikTok replaced by the friendly page, and so on). "Today" goes back to 0 at midnight on your computer's clock. The extension has its own icon (a green square with a "paused" short-video frame) in four sizes, drawn by a small script with no library. There are 26 new tests (55 in total), including checks that `manifest.json` only points to files that exist. GitHub Actions now runs the tests automatically when you push changes to this app.

### New concepts

**Background service worker.** A script that belongs to the extension itself, not to any website tab (`background.js`, declared under `"background"` in the manifest). Chrome starts it when something needs it, like a message, and stops it when it's idle. We use it as the one place that saves the counter.

**Messages (`chrome.runtime.sendMessage`).** Content scripts in different tabs can't talk to each other directly, but they can send a small object to the extension, like `{ type: 'blocked', amount: 3 }`. `chrome.runtime.onMessage.addListener` in `background.js` receives it. It's like dropping a note in one shared mailbox instead of everyone editing the same paper at once.

**Race condition.** Saving the counter is three steps: read the number, add, write. If two tabs do it at the same moment, both read 10 and both write 11, so one block is lost. Letting only `background.js` save, one message after the other, avoids that.

**Promise chain as a queue.** `saveQueue = saveQueue.then(...)` means "do this after whatever is already waiting". Each save waits for the previous one, so they can't overlap. The `.catch` keeps the queue working even if one save fails.

**`chrome.storage.local` vs `sync`.** `sync` follows you to other computers but has a small limit on how often you can write. Counts change constantly, so they go in `local` (this computer only, no write limit worth worrying about). Settings, which change rarely, stay in `sync`.

**Local date vs UTC.** `new Date().toISOString()` gives the date in UTC (London time, roughly). In Montreal that changes at 7 or 8 PM, so "today" would reset in the evening. `localDayKey` builds the date from `getFullYear()`, `getMonth()` and `getDate()`, which use your computer's time zone. Note that `getMonth()` counts from 0 (January is 0).

**A toggle switch made from a checkbox.** `appearance: none` tells Chrome not to draw its usual box. We draw a pill shape, a white knob with `::before` (an extra box CSS can add inside an element), and move the knob when the box is `:checked`. It's still a real checkbox, so the keyboard and screen readers keep working.

**What a PNG file is.** A PNG is a fixed 8-byte signature followed by "chunks": `IHDR` (width, height, color type), `IDAT` (the pixels, compressed with zlib) and `IEND`. Each chunk ends with a checksum (CRC-32) so a broken file can be detected. Node has zlib built in, which is why the icon script needs no library.

**Continuous integration (GitHub Actions).** A YAML file in `.github/workflows/` tells GitHub to rent a fresh computer, install your dependencies with `npm ci`, and run `npm test` each time you push or open a pull request. `paths:` limits it to changes in this app, so editing another app doesn't run these tests. A red X on GitHub means a test failed on that commit.

### Files changed
- `src/counter.js` (new): `localDayKey`, `countsForDay`, `addBlocked`, all pure.
- `background.js` (new): receives "blocked" messages and saves the counts one at a time.
- `src/blocker-core.js`: `hideLinks` now counts boxes hidden for the first time; new `reportBlocked` and `redirectTo` (redirect once and count it once).
- `sites/*.js`: use `redirectTo(...)` instead of `location.replace(...)`, so redirects are counted.
- `popup/popup.html`, `popup/popup.css`, `popup/popup.js`: header with icon, the two counter tiles, toggle switches.
- `icons/icon-16.png`, `icon-32.png`, `icon-48.png`, `icon-128.png` (new) and `scripts/make-icons.js` (new, the generator).
- `manifest.json`: version 0.3.0, `icons`, `action.default_icon`, `background.service_worker`.
- `tests/counter.test.js`, `tests/manifest.test.js` (new); `tests/url-logic.test.js`: more edge cases (lookalike hosts, relative links, bad input).
- `.github/workflows/shorts-blocker.yml` (new, at the repo root): runs the tests on GitHub.
- `package.json`, `package-lock.json`: version 0.3.0. No new dependency.
- `README.md`: counter and icon hand tests, new files.

### Most important lines
```js
const sameDay = safe.day === todayKey;
today: sameDay ? cleanCount(safe.today) : 0,
```
The whole daily reset in two lines: we save the date next to today's count, and if that date isn't today, today's count is treated as 0. Nothing has to run at midnight.

```js
saveQueue = saveQueue.then(async () => { ... })
```
Each save is added to the end of a waiting line, so two saves never read the same old number.

```js
if (!box.hasAttribute(HIDDEN_ATTR)) {
  box.setAttribute(HIDDEN_ATTR, '');
  newlyHidden++;
}
```
The MutationObserver re-checks the page constantly. Only counting boxes that weren't marked yet means each Short card is counted once, not once per check.

### Decisions
- **What counts as "one short blocked":** each card or link hidden for the first time, plus each redirect away from a short-video page. Sections hidden only by CSS (like the whole Shorts shelf) aren't counted, because CSS hides them without JavaScript knowing how many videos were inside. So the number is a "at least this many" count, which is fine for motivation.
- **Opening TikTok counts as 1**, even though the whole site is blocked, because it's one "visit avoided".
- **Turning a site off and on again doesn't recount** cards that were already hidden on that page.
- **Counts are in `chrome.storage.local`** (see the concept above): they don't follow you to other computers.
- **The background worker saves the counts**, not the tabs, to avoid lost counts between tabs and lost saves right before a redirect.
- **Icon design:** "short video on pause" (a calm idea) instead of a red forbidden sign, matching the no-guilt tone. The generator script is committed (it has no dependencies), so you can change the colors and run it again.
- **The workflow also runs when the workflow file itself changes**, so a mistake in it shows up right away.

### When a site changes its layout and the blocker breaks
Websites change their HTML often, and our rules are written for the HTML they had when we wrote them. When that happens, Shorts or Reels come back on one site. It's not a bug in your logic, just an outdated "address". Here's how to fix it yourself.

1. **Find which site and what came back.** Example: the Shorts shelf is back on the YouTube home page. Only that site's two files need fixing: `sites/youtube.css` (things hidden by CSS) and `sites/youtube.js` (links and redirects).
2. **Check it's not just a setting.** Open the popup: is the switch on? Then go to `chrome://extensions`, click reload on the extension, and refresh the tab. If the card shows an **Errors** button, read it first.
3. **Inspect the element.** Right-click on the thing that came back and choose **Inspect**. The DevTools open on the Elements panel with that element highlighted. Move up the tree (click the lines above it) until the highlight covers the whole section you want gone. Hovering a line highlights it on the page, which helps.
4. **Pick a stable selector.** Look at the tag name and attributes of that section. Good choices, from most to least stable: a custom tag name (`ytd-reel-shelf-renderer`), a link address (`a[href^="/shorts"]`), a meaningful attribute (`[is-shorts]`, `[role="article"]`, `[data-pagelet^="FeedUnit"]`). Avoid random-looking class names like `x1lliihq`: Facebook and Instagram generate them and change them often. Avoid visible text: it changes with the language.
5. **Test the selector in the Console before editing files.** In the DevTools Console, type `document.querySelectorAll('your-selector-here')`. It shows how many elements match. You want exactly the section you saw, not half the page. You can try hiding them live: `document.querySelectorAll('your-selector').forEach(el => el.style.display = 'none')`.
6. **Add it to the site's file.** In `sites/<site>.css`, add a line that starts with `html[data-shorts-blocker="on"]` (so the switch still works), followed by your selector, and keep the comma rules of the list. If it's a link or a card type, update `VIDEO_CARD_SELECTOR` or `POST_SELECTOR` in `sites/<site>.js` instead. Keep the old selector unless you're sure it's dead: some users still get the old layout.
7. **If the address format changed** (for example Instagram Reels moving from `/reel/CODE` to something new), the fix goes in `src/url-logic.js`. Add a test for the new address in `tests/url-logic.test.js` first, run `npm test` and watch it fail, then fix the function until it passes.
8. **Reload and check.** Reload the extension, refresh the site, check the section is gone and normal content still shows. Turn the switch off: the section must come back. Then commit with a message like "Fix YouTube Shorts shelf after layout change".

### Practice exercise
Add a third tile to the popup showing "since install" days, or simpler: make "blocked today" say "Nothing blocked yet today" when it's 0. Start with a pure function in `src/counter.js` (for example `todayMessage(count)`), write two tests for it in `tests/counter.test.js`, run `npm test`, then use it in `popup/popup.js`. Bonus: change the green in `scripts/make-icons.js`, run `node scripts/make-icons.js`, and reload the extension to see your new icon.

### Quiz
1. Why does the counter save the date (`day`) next to today's number, instead of resetting the number with a timer at midnight?
2. Why do the tabs send a message to `background.js` instead of saving the counter themselves?

Answers

1. The extension isn't always running at midnight (Chrome might be closed, the background worker sleeps). Saving the date means any code that reads the counts can tell they're from another day and treat "today" as 0, whenever it runs.
2. Two tabs saving at the same time can both read the same old number and one block gets lost (a race condition). The background worker handles messages one after another. It also keeps working when a tab is about to redirect and might close before finishing a save.

## Focus mode: the link with Révise (2026-12-04)

### What we built
The study app Révise (apps/study-tools) has a focus timer. While one runs, this extension now blocks every site it knows, even the ones you switched off in the popup, and the popup says "Focus session until 14:25: every site is blocked." When the timer ends (or you press "Arrêter"), your own switches are back, without reloading anything.

### How the two talk
They are separate programs: a web page can't call an extension, and the extension can't read the page's data. Here is the path, step by step:
1. Révise posts a message to its own window: `{ source: "revise-focus", until: <end time in ms> }` (or `until: null` when it stops).
2. `sites/revise.js` is a content script that runs only on Révise's address (`http://localhost:3002` for now). Content scripts share the page's window, so it hears the message. It checks the message came from the page itself (`event.source === window`, same origin, right label) and passes it to the extension with `chrome.runtime.sendMessage`.
3. `background.js` gets it, checks that the tab is really Révise (`sender.url` is filled in by Chrome, a page can't fake it), cleans the time with `cleanFocusUntil`, and saves it in `chrome.storage.local` as `focusUntil`.
4. Every blocking tab (`src/blocker-core.js`) listens to storage. When `focusUntil` changes, it re-applies its rules: a site is blocked if its switch is on OR focus is active.
5. Nobody writes anything when the timer simply runs out, so each tab sets a `setTimeout` for the end time and re-applies then.

### New concepts

**Ignore bad input, don't treat it as "stop".** The first version turned any bad time into `null`, which meant "stop focus". Testing in a real Chrome showed the problem: a bogus message (a week-long session) wiped the real session. Now only an explicit `null` stops; a bad time is just ignored. Lesson: "I don't understand this message" and "the user said stop" are different answers, so they need different code paths.

**Limits on what a page can make you do.** Any page on Révise's address could post the message. The worst it can do is block more sites for at most 3 hours (`MAX_FOCUS_MS`), which is harmless, and it never unblocks anything you switched on. That's why it's OK to trust the message without a password.

**Exact origins.** `isReviseUrl` compares the whole origin (`new URL(url).origin`), not "starts with". With "starts with", `http://localhost:3002.evil.com` would pass.

### Files
- `src/focus.js` (new): `FOCUS_KEY`, the 3-hour limit, `REVISE_ORIGINS`, `cleanFocusUntil`, `isFocusActive`, `isReviseUrl`. Pure, tested in `tests/focus.test.js`.
- `sites/revise.js` (new): the listener on Révise's page.
- `background.js`: saves or clears `focusUntil`.
- `src/blocker-core.js`: switch OR focus, plus the end-of-focus timeout.
- `popup/`: the focus notice.
- `manifest.json`: the Révise content script and `src/focus.js` in every site's list (version 0.4.0). `tests/manifest.test.js` checks the order, and that the Révise script only runs on Révise.
- When Révise is online, its address must be added to `REVISE_ORIGINS` and to the manifest (a test checks they match).

### Quiz
1. YouTube is switched off in the popup. A focus session ends at 14:25. At 14:26, nothing was written to storage. Why are Shorts visible again?
2. Why does `background.js` check `sender.url` instead of a field inside the message?

Answers

1. Each tab set a `setTimeout` for 14:25 (plus half a second). It re-ran `apply()`, `isFocusActive` was now false, and the switch (off) decided.
2. The message is written by the page, so a page could put anything in it. `sender.url` is filled in by Chrome itself.

### Exercise
Make focus mode optional: add a switch "Block everything during focus sessions" to the popup (saved in `chrome.storage.sync` like the others), and make `blocker-core.js` ignore `focusUntil` when it's off. Start with a test for a pure helper in `src/focus.js`.


## Navy-ink theme (2026-12-01)

All the apps now share one palette: white + navy ink in light mode, black + navy ink in dark mode. The source of truth is `design/theme.css` at the root of the repo (see `design/README.md` for why each app keeps its own copy).

### New concepts

**CSS variables (custom properties).** A name like `--accent` that holds a colour. Every rule that says `var(--accent)` uses it, so changing one line changes the colour everywhere.

**prefers-color-scheme.** A media query that asks "is this phone or computer set to dark mode?". Inside `@media (prefers-color-scheme: dark)` we give the same variables darker values, so the whole app flips without touching any other rule.

**Contrast ratio.** How much a text colour stands out from its background, from 1 (invisible) to 21 (black on white). 4.5 or more is the WCAG rule for readable text. Navy ink on black is about 1.6, which is why dark mode uses light navy buttons instead.

### Files changed

- `popup/popup.css`: the green variables became navy (`--accent`), with a dark-mode block. The switch's "off" colour is now a variable too.
- `blocked/blocked.css`: the "nice try" page uses the same palette, light and dark.
- `scripts/make-icons.js` + `icons/*`: the extension icon is navy instead of green (regenerated with `node scripts/make-icons.js`).

### Try it yourself

Open the popup with your computer in dark mode, then light mode. Find the one line in `popup.css` that decides the switch colour when it is on.

## Its own look: "the remote" (2026-12-11)

**Why:** every app used the same navy theme, so they all looked like one template. The blocker now looks like what it does: the pause button on an old TV remote. (The "Navy-ink theme" section above is now history.)

**What changed**
- `popup/popup.css`: soft grey plastic, one tangerine colour for switches that are on, and the two numbers inside a little dark "display" with amber digits in a monospace font.
- `blocked/blocked.css`: the same colours, a big pause sign drawn with one CSS gradient, and the ideas shown as small cards.
- `scripts/make-icons.js`: tangerine icon with charcoal pause bars. Run `node scripts/make-icons.js` to redraw the PNGs.
- Fixed a small bug: the focus-mode note used `--green` and `--green-soft`, which were never defined, so it showed with no colour. They exist now.

**New ideas**
- **inset box-shadow** draws the shadow inside the box, so the display looks sunk into the plastic.
- **One element, two bars:** `linear-gradient(90deg, accent 0 36%, transparent 36% 64%, accent 64% 100%)` paints colour, a gap, then colour again. Hard stops (two positions per colour) make sharp edges instead of a fade.
- **`content: "" / ""`**: the part after the slash is the text a screen reader says. Empty means "this is decoration, skip it".
- **Contrast:** every text colour was checked against its background (WCAG AA, at least 4.5 to 1). The switch's "off" grey is at least 3 to 1, the rule for parts of the page that aren't text.

**Exercise:** the pause sign on the blocked page "breathes" (fades in and out). Find the rule that stops it when the computer asks for less motion, and try turning on "Reduce motion" in your computer's settings to see it stop.

## The last 30 days page (2026-12-11)

**What you can do now:** click "See the last 30 days" in the popup. A new tab
shows one column of amber lights per day, which sites you got blocked on most,
and the hour when it happens most.

**Concepts**

- **Saving two things in one step.** `background.js` now saves the counter and
  the history in the same queue step, with one `chrome.storage.local.set`. If
  they were saved separately, a crash between the two saves could leave them
  disagreeing.
- **Trust what Chrome tells you, not the message.** The site comes from
  `sender.url`, which Chrome fills in. A page could lie in its message, but it
  can't change `sender.url`. `siteFromUrl` also refuses look-alikes like
  `youtube.com.evil.example` by checking the END of the host name.
- **Keep only what you need.** The history holds numbers per day, per site and
  per hour. No addresses, no titles. Days older than 60 are deleted each save,
  so the data never grows forever. This is called data minimisation.
- **Clean what you read.** `cleanHistory` throws away anything odd (a day that
  isn't a date, a count that isn't a whole number) before using it. Old or
  broken data then can't crash the page.
- **An extension page is just HTML.** `stats/stats.html` is a normal page that
  lives inside the extension. `chrome.tabs.create` with
  `chrome.runtime.getURL(...)` opens it in a tab, with no new permission.

**Files changed**

- `src/history.js` (new): the pure logic. Tests in `tests/history.test.js`.
- `background.js`: loads `history.js` and saves the history with the counter.
- `stats/stats.html`, `stats/stats.js`, `stats/stats.css` (new): the page.
- `popup/popup.html`, `popup/popup.js`, `popup/popup.css`: the link button.
- `tests/manifest.test.js`: checks every file an extension page loads exists.
- `manifest.json`: version 0.5.0.

**Try it by hand**

1. `chrome://extensions`, press the reload arrow on Short-Form Blocker.
2. Open YouTube and scroll the home page until a Shorts shelf gets hidden.
3. Open the popup and click "See the last 30 days". Today's column has lights
   and YouTube Shorts is listed.
4. Leave the tab open, block something on another site: the page updates by itself.

**Exercise:** `summary` finds the busiest HOUR. Write `busiestWeekday(stored,
todayKey, count)` that returns which day of the week (0 = Sunday) had the most
blocks. Hint: `new Date(day + 'T12:00:00Z').getUTCDay()`. Add two tests first.

## Strict, gentle and a schedule (2026-12-11)

**What you can do now:** under "How strict" in the popup, pick:

- **Strict:** short-video pages are blocked right away, like before.
- **Gentle:** a short-video page shows a pause screen with a 10-second
  countdown. Then you choose: **Leave this page**, or **Watch anyway**, which
  lets you in for 10 minutes in that tab only.
- **Schedule:** strict between two times you set (8:00 AM to 9:00 PM to start),
  gentle the rest of the time.

A Révise focus session is always strict, whatever you picked. Shorts mixed
into feeds stay hidden in every mode: the pause is for pages you open on purpose.

**Concepts**

- **One rule, decided in one place.** `effectiveMode` in `src/mode.js` answers
  "strict or gentle right now?". Every site goes through `redirectTo` in
  `blocker-core.js`, which asks that question, so no site file had to change.
- **Times that cross midnight.** A range like 22:00 to 06:00 is "after 22:00
  OR before 06:00", not "between". `inRange` handles both kinds; the tests
  check each.
- **Shadow DOM.** The pause screen sits inside a shadow root: its own little
  bubble of HTML and CSS. YouTube's styles can't change how it looks, and our
  styles can't break YouTube.
- **A timer that can't be cheated by lag.** The countdown compares the clock
  with the end time on every tick instead of subtracting 1. If Chrome slows the
  timer in a background tab, the number is still right when you come back.
- **sessionStorage is per tab.** The 10-minute pass is saved there, so it
  only opens the tab where you chose it, and it's gone when the tab closes.
  `passIsValid` also refuses a pass that claims to last longer than 10 minutes.
- **Only "Leave this page" counts as a block** in gentle mode. If you chose to
  watch, the counter doesn't pretend it stopped you.

**Files changed**

- `src/mode.js` (new) and `tests/mode.test.js` (new).
- `src/blocker-core.js`: `redirectTo` now picks strict or gentle; the pause screen.
- `manifest.json`: loads `src/mode.js` before the engine; version 0.6.0.
- `popup/popup.html`, `popup/popup.js`, `popup/popup.css`: the three keys and the times.
- `tests/manifest.test.js`: checks `mode.js` loads before `blocker-core.js`.

**Try it by hand**

1. `chrome://extensions`, reload Short-Form Blocker.
2. Popup > How strict > **Gentle**. Open `https://www.youtube.com/shorts/` plus any Short id.
3. The pause screen counts down from 10. "Watch anyway" unlocks at 0.
4. Pick **Schedule** and set times around the current hour: the line under the keys says which one applies now.

**Exercise:** add a fourth choice, **Weekdays**: strict on school days during
the schedule hours, gentle all weekend. Start in `tests/mode.test.js` with
`new Date(2026, 11, 12, 10)` (a Saturday) and `getDay()`.

## A 1-minute wait before blocking can be switched off (2026-12-11)

**What you can do now:** turning a switch off in the popup (or picking a less
strict choice under "How strict", or giving a schedule fewer strict hours)
no longer happens on the first click. It starts a countdown: "Wait 0:45
before you can turn this off." Blocking stays on while you wait. When it
reaches 0, you have 2 minutes to switch things off; after that it locks again
and the next try starts a new countdown. Turning blocking ON (or stricter) is
always instant. The urge to watch "just one" usually fades in that minute.

**The concept: store a timestamp, not a timer.**

A popup is a tiny web page that Chrome throws away the moment you click
outside it. Everything inside dies with it, including a `setInterval` that was
counting down. If the countdown lived only in a timer, closing and reopening
the popup would start it over (annoying) or forget it (a way to cheat).

So we save one number: the moment the countdown started (`Date.now()`, in
milliseconds since 1970), in `chrome.storage.local` under `cooldownStartedAt`.
Whenever we need to know where we are, we work it out from the clock:

```js
const elapsedMs = Date.now() - startedAt;              // how long since the start
const secondsLeft = Math.ceil((60000 - elapsedMs) / 1000); // 44.2 s -> 45
```

The popup still has a `setInterval`, but it only redraws the text every
second. If it dies, nothing is lost: the next popup reads the same saved
number and gets the same answer. Same idea as the gentle-mode pause screen.

A saved value we can't trust (missing, not a number, or in the future because
the computer's clock was changed) counts as "locked". That's the safe side:
it can make you start the wait again, but never lets you skip it.

**Files changed**

- `src/cooldown.js` (new): `cooldownStatus(startedAt, now)` returns
  `{ state: 'locked' | 'waiting' | 'unlocked', secondsLeft }`, plus
  `clockLabel(45)` -> `"0:45"`. `COOLDOWN_SECONDS` and `UNLOCK_SECONDS` are
  at the top. No `chrome.*`, so it's tested.
- `tests/cooldown.test.js` (new): each state, the edges, and the bad values.
- `src/mode.js`: `isLessStrict(before, after)` says if a "How strict" change
  blocks less (strict > schedule > gentle; for two schedules, it checks every
  minute of the day). Tested in `tests/mode.test.js`.
- `popup/popup.js`: `mayBlockLess()` is asked before any change that blocks
  less; `showCooldown()` draws the note.
- `popup/popup.html`, `popup/popup.css`: the note (same shape as the focus
  note, in the soft tangerine) and the new hint under the switches.

Not covered on purpose: a Révise focus session can't be stopped from the
popup at all, and the gentle "Watch anyway" button already has its own
10-second pause.

**Try it by hand**

1. `chrome://extensions`, reload Short-Form Blocker, open the popup.
2. Turn off **YouTube Shorts**: the switch stays on and "Wait 1:00..." appears.
3. Close the popup, wait 20 seconds, open it: it says about 0:40, not 1:00.
4. When it says "You can turn blocking off for the next 1:59", turn it off: it works.
5. Turn it back on: instant, no wait.

**Exercise:** make the unlock window 5 minutes instead of 2. Change
`UNLOCK_SECONDS` in `src/cooldown.js`, run `npm test`, and fix the tests that
now fail in `tests/cooldown.test.js` (hint: the "2 minutes" numbers, 120 and
180, become 300 and 360).

## UI pass (Dec 2026)

### Concepts
**A one-time CSS animation.** The block page's circle uses
`animation: breathe 4s ease-in-out 1 both`. The `1` means "play once" (the old
pause sign pulsed forever), and `both` keeps the first frame before it starts
and the last frame after it ends, so nothing jumps. No JavaScript is needed,
which also means nothing to worry about with Chrome's no-inline-script rule.

**Two words in the same spot.** "Breathe in…" and "breathe out." are put in
the same grid cell (`grid-area: 1 / 1`), so they sit on top of each other. One
fades out at the halfway point while the other fades in, in time with the
circle. With "reduce motion" on, they're shown side by side and nothing moves.

**Motion tokens.** `--dur-fast`, `--dur` and `--ease` at the top of popup.css
set the pace of every movement (the switch knob, the keys, the display turning
on). All movement sits in `@media (prefers-reduced-motion: no-preference)`
and moves only `transform` or `opacity`, which the browser can animate
smoothly without redrawing the page.

**Hover only where there's a mouse.** `@media (hover: hover)` wraps the hover
styles, so a touch screen doesn't keep a key looking lit after a tap.

### Files
- `blocked/blocked.html`: the breath block (circle + two words) above the title.
- `blocked/blocked.css`: the circle with the pause sign inside it, the one-time
  breath, the reduce-motion version; the old forever-pulsing pause sign is gone.
- `popup/popup.css`: motion tokens; switch and key movement only with motion on;
  the display fades in with opacity only (no brightness filter); press state
  (scale 0.97); hover in `(hover: hover)`; site rows and "How strict" keys are
  44px tall; focus ring and tabular digits on the time boxes.
- `stats/stats.css`: tabular digits for the per-site counts and the peak.
- `README.md`: a hand test for the breath.

Not changed: the popup's dark display already showed "blocked today", and the
block page has no "continue anyway" button, so the breath is only a calm
pause, not a lock.

### Try it yourself
In blocked.css, change `--breath: 4s` to `8s` and reload the block page
(open `tiktok.com`). Then try a 3-part breath: in, hold, out. Hint: in the
`breathe` keyframes, keep `scale(1.15)` from 33% to 66%.

### Landmarks (accessibility check, Dec 2026)
An automated checker (axe) flagged content sitting outside any "landmark". Landmarks are the big regions a screen reader can jump between: header, nav, main, aside, footer, or a section with a label. Everything on the page should live inside one, so nothing gets skipped. Exercise: open the page with your browser's accessibility tree (DevTools, Accessibility panel) and list the landmarks you see.

## Bug hunt (Dec 2026)

Two bugs found, each shown first by a test that failed, then fixed with the smallest change.

**1. "Gentle after 8:00 AM" when it never gets gentle.** In schedule mode, if the start and end times are the same (say 8:00 to 8:00), `inRange` treats it as "strict all day", which is right. But the popup's sentence still said "Strict right now, gentle after 8:00 AM.", a promise that never comes true. Why: `modeSummary` only had two sentences, one for "strict now" and one for "gentle now", and no case for "always". Fix: one more line in `modeSummary` that says "Strict all day (the start and end times are the same)." when the two times match. Test: `tests/mode.test.js`, "does not promise a gentle time when the schedule is strict all day".

**2. Instagram Reels written as `/reels/CODE/` were never hidden in the feed.** `hideLinks()` works in two steps: a quick CSS filter (`a[href*="/reel/"]`) picks candidate links, then the tested `getInstagramReelCode()` decides. The filter needed the text `/reel/`, but `/reels/CODE/` contains `/reels/`, so those links were skipped before the real check ever saw them, even though `getInstagramReelCode()` says they are Reels. Fix: the filter now looks for `/reel` (no final slash), which matches both. Test: `tests/url-logic.test.js`, "Instagram link filter in sites/instagram.js" (it reads the filter out of `sites/instagram.js` and checks it against all three Reel address shapes).

**Tests added (96 -> 127).** Address variants for every site (query strings like `?si=` and `?igsh=`, `#parts`, trailing slashes, upper-case hosts, m. and web. subdomains, all TikTok hosts), schedule edges (exactly at the start and end time, across midnight, junk saved times), the cooldown's exact edges (59.999 s, 60 s, 180 s, NaN), the history's 60-day limit and Feb 29, and the daily counter in Montreal's time zone, including the two nights a year when the clocks change.

**How the time-zone test works.** The tests usually run in the computer's own time zone (a GitHub Actions server is in UTC). `tests/counter.test.js` sets `process.env.TZ = 'America/Toronto'` before its Montreal tests and puts it back after. Node reads that variable again when it changes, so `getHours()` and `getDate()` answer in Montreal time inside those tests only.

### Try it yourself
Write a test in `tests/mode.test.js` for a night schedule that starts at 23:30 and ends at 00:30: what should `effectiveMode` say at 23:29, 23:30, 00:00 and 00:30? Write your guesses first, then run `npm test` and see if you were right.

## Bug hunt 2: the screens (Dec 2026)

This time the hunt was in the parts that touch the page: `src/blocker-core.js`, the popup and the stats page. Three bugs found. The extension can't run inside the tests (no Chrome there), so where possible the decision was moved into a pure function and tested; the rest is explained in a comment next to the fix.

**1. A card hidden once stayed hidden forever, even after YouTube reused it for a normal video.** Infinite feeds don't build a new element for every video: YouTube fills the same card elements with new videos when you click a filter chip ("Music", "Gaming") or come back to Home. `hideLinks()` could only ever ADD the hidden mark, never take it off, so a card that once held a Short could come back holding a normal video and still be invisible (a gap in your feed you'd never notice). The MutationObserver also missed it, because a reused card often only gets a new `href` (no element added), and it only listened for added or removed elements. Fix: the decision moved to a new pure file, `src/hiding.js` (`planHiding`), which returns both the boxes to hide and the hidden boxes that no longer hold a short-video link, and the observer now also wakes up when an `href` changes (only `href`, so our own attributes don't wake it). A box shown again and later re-used for another Short is counted again, which is right: it's a different Short. Tests: `tests/hiding.test.js`, "shows a reused card again once it no longer links to a Short" and 7 more.

**2. "Leave this page" could go to the wrong video.** In gentle mode the pause screen is built once. Its button remembered the address it was built with. If the page moved to another Short while the pause was up (YouTube's Back button or arrow keys change the page without reloading), the button still sent you to the normal player of the FIRST Short. Fix: the address lives in one variable (`pauseLeaveUrl`) that every check updates, and the button reads it when you click. Checked by reasoning (no browser in the tests); see the comment above `showPause`.

**3. An open popup kept saying "Focus session until 14:30" after 14:30.** When a focus session ends, nothing is written to storage: the end time just passes. The content scripts handle that with a timer (`setTimeout(apply, ...)`), but the popup only redrew the focus line when storage changed, so it never did. The "how strict" sentence had the same problem when a schedule crossed its start or end time. Fix: the popup's existing once-a-second timer now also hides an expired focus note and redraws that sentence. It redraws only the text, not the radio buttons and time boxes, so it can't undo a time you're typing.

**Tests added (127 -> 135).** 8 for `planHiding` (first hide counted once, two links in one card counted once, already hidden not counted again, reused card shown again, link gone, one Short link among normal links keeps the card hidden, hide and show in the same check) and one more manifest check that `src/hiding.js` loads before `src/blocker-core.js` on every site.

**Looked at, nothing to fix.** Every piece of text put on the page uses `textContent`, never `innerHTML`, so a site can't inject anything (the pause screen is also inside a closed shadow root). Double clicks on the pause buttons can't count twice (`redirecting` flag). The background worker's save queue keeps counting right when several tabs report at once. Bad saved values (old versions, junk) are already cleaned by the pure files.

### Try it yourself
In `tests/hiding.test.js`, write a test with three cards: card A holds a link to a Short, card B holds a normal link and is already hidden, card C holds both kinds of link and is not hidden yet. Write down what `hide` and `unhide` should contain before you run `npm test`.

## Map of the code (Dec 2026)

Read the files in this order. The function in brackets is the one to read first.

1. `manifest.json`: tells Chrome which scripts run on which site, and in what order (the `content_scripts` list).
2. `src/url-logic.js`: pure checks like "is this address a Short?" (`getShortsId`).
3. `src/settings.js`: the list of sites and their on/off switches (`withDefaults`).
4. `src/mode.js`: strict, gentle and schedule, and which one applies right now (`effectiveMode`).
5. `src/hiding.js`: decides which boxes to hide and which to show again (`planHiding`).
6. `src/blocker-core.js`: the engine every site script shares: storage, the pause screen, the page watcher (`start`).
7. `sites/youtube.js`: one site script, the shortest way to see the engine in use (`check`). The other `sites/*.js` follow the same shape.
8. `src/counter.js`: the "blocked today / all time" numbers (`addBlocked`).
9. `background.js`: the one place that saves counts, one save after the other (`recordBlocked`).
10. `src/history.js`: the 30-day history behind the stats page (`addToHistory`).
11. `src/cooldown.js`: the 60-second wait before blocking can be switched off (`cooldownStatus`).
12. `popup/popup.js`: the popup's switches, mode buttons and counter (`mayBlockLess`).
13. `stats/stats.js`: draws the stats page (`draw`).
14. `src/focus.js` and `sites/revise.js`: how a Révise focus session turns every site on (`cleanFocusUntil`).
15. `scripts/make-icons.js`: draws the icon PNGs by hand, only run when the design changes (`colorAt`).

## Bug hunt 3: data and time (Dec 2026)

Third pass, with three new questions: what happens when the 60-day history is as big as it can get, what happens when the browser stays open for days, and what do the pages show when midnight passes while they're open? Tests: `tests/data-time.test.js`.

**1. The popup and the stats page kept yesterday as "today" after midnight (`popup/popup.js`, `stats/stats.js`).** The counter itself was right: `background.js` works out the date at every save. But the popup and the stats page only redrew when something new got blocked. Left open past midnight, the popup still said "7 today" (yesterday's 7), and the stats page's last column, the one marked as today, was still yesterday, until the next Short got blocked. Why: they asked "what day is it?" only when they drew, and nothing made them draw. Fix: they keep the last saved value. The popup's once-a-second timer (already there for the cooldown and focus lines) now also redraws the counts, and the stats page checks once a minute whether the day changed and draws again if it did. The tests show what the old drawing said against what the new day needs, and check that both timers are there.

Checked and fine (tests added): the history at its biggest (every site blocked at every hour for 60 days) is about 21 KB, under 1 % of the 10 MB that `chrome.storage.local` allows, and a block on it still takes well under 1 ms; a year of daily blocks never keeps more than 60 days; the 30-day total is the same whether you add up the days or the sites; a history saved before hours were counted still loads; the counter rolls over at each local midnight, also the night the clocks go back (Nov 1, 2026); the first run shows 30 empty days and no busiest hour.

Tests: 135 before, 145 after.

### Try it yourself
Open the stats page, then in its DevTools console type `new Date().toString()`. Now imagine it is 23:59:30. Using the code in `stats/stats.js`, how many seconds at most can the page show the wrong "today" column after midnight? Why did we pick 60 seconds and not 1 second for this page, when the popup uses 1 second?

## Bug hunt 4: fuzzing (Dec 2026)

Fourth pass, with a new tool: **fuzzing**. Instead of writing each test input by hand, a small program makes thousands of strange ones (random addresses, emoji, `%2F`, null characters, saved data full of junk like `NaN`, `1e308`, lists where text should be, keys named `toString`) and checks simple rules on every answer: never crash, a count is always a number, a Short's id is always 11 characters, a redirect always goes to the right site. The random numbers come from a **seeded** generator (mulberry32, the same one Révise uses for its exercises), so every run throws the same inputs and a failure can be replayed. Tests: `tests/fuzz.test.js`.

The address logic in `src/url-logic.js` passed everything (20,000 random addresses, look-alike hosts, `javascript:` links, IPv6, `user:pass@`, encoded slashes). What broke was saved data read back from storage.

**1. A saved site named "toString" turned the stats total into text (`src/history.js`).** Every plain `{}` in JavaScript quietly "has" a few built-in names: `constructor`, `toString`... So `(sites['toString'] || 0) + 3` found the built-in function instead of 0, and a function plus a number glues them together as TEXT: the total became `"0function toString() { [native code] }3"`. The extension never saves such a name itself, but the history is supposed to survive any junk. Fix: `summary` adds up into `Object.create(null)`, an object with no built-in names at all.

**2. A count of 1e308 made the stats total "Infinity" (`src/history.js`).** `1e308` IS a whole number for `Number.isInteger`, and two of them add up past the biggest number JavaScript has. Fix: a count must be a "safe" integer (`Number.isSafeInteger`, up to about 9 million billion), so absurd counts are dropped like other junk.

**3. Schedule times saved as a list were kept (`src/mode.js`).** `minutesOf(["08:00"])` said yes because the regex's `exec` turns the list into the text `"08:00"` by itself. `cleanMode` then kept a list, and since two lists are never `===`, a schedule from 8:00 to 8:00 (strict all day) showed "gentle after 8:00 AM" in the popup. The mode lives in `chrome.storage.sync`, which another computer's copy of the extension can also write. Fix: only text can be a time.

Checked and fine: settings, cooldown and focus times from junk, counters from junk, 20,000 random addresses on every site check, a 10 KB address (fast).

Tests: 145 before, 150 after.

### Try it yourself
In the DevTools console, type `({}).toString` and then `Object.create(null).toString`. What does each one give? Then type `({})['constructor'] || 0` and explain why that's not 0. Bonus: why does `JSON.parse('{"__proto__": 5}')` not cause the same problem?

## Accessibility pass 2 (Dec 2026)

- **The cooldown talked every second.** The "Wait 0:59 before you can turn this off" note was a live region and is redrawn every second, so a screen reader said "Wait 0:59... Wait 0:58..." non-stop. The note is now plain text; a hidden `#announcer` speaks once when the state changes (`cooldownAnnouncement` in src/cooldown.js: waiting, "The wait is over", "Locked again") and each time a switch or key you pressed is put back ("Wait 0:42 before..."), with `freshMessage` so the same sentence twice is still read.
- **Switches say on and off.** Each site checkbox has `role="switch"`, so it's read as "on"/"off", matching how it looks. It's still a real checkbox (Space toggles it).
- Checked and fine: the strict/gentle/schedule keys are real radio buttons (arrow keys work), the breathing circle on the blocked page and the popup's fade only run when the computer allows motion, and the stats chart has a sentence and a label per day.

**Concept: say changes, not ticks.** A countdown that updates every second is great to look at and awful to listen to. Show the clock; announce the moments that matter (start, end, a refused action).

**Try it yourself.** In tests/cooldown.test.js, add a case: what should `cooldownAnnouncement('waiting', { state: 'locked', secondsLeft: 0 })` say (can that even happen)? Decide, write the test, then make `cooldownAnnouncement` agree.

## "Watch anyway" on TikTok showed an empty page (Dec 2026)

In gentle mode, after the 10 seconds, **Watch anyway** closed the pause screen but TikTok stayed blank. `sites/tiktok.css` hides the whole `<body>` while the switch is on, and nothing told the CSS that you now had a pass.

**Concept: an attribute as a message from JavaScript to CSS.** CSS can't read `sessionStorage`, but it can read attributes. So `blocker-core.js` puts `data-shorts-blocker-pass` on `<html>` while the pass lasts, and takes it away at the first check after it ends. Checks used to run only when the page changed, so a still page stayed visible after the 10 minutes; now there is also one every 10 seconds. The rule says `:not([data-shorts-blocker-pass])`. We don't remove the main `data-shorts-blocker="on"`, because YouTube and Instagram need it to keep hiding their Shorts shelves during a pass.

**Files:** `src/blocker-core.js` (`redirectTo`, the button, `start`), `sites/tiktok.css`, `tests/pass.test.js`. That test runs the real scripts with a tiny pretend page (only the few functions they call) and pretend time, so 10 minutes pass at once. Tests: 154 before, 156 after.

**Try it yourself.** Set gentle mode, open TikTok, press Watch anyway, then look at `<html>` in DevTools. Delete `data-shorts-blocker-pass` by hand: what happens to the page, and why does it come back by itself within 10 seconds?

## Design review fixes (Dec 2026)

- **Blocked page: a list, not five cards.** The five ideas were identical boxes with a coloured stripe on the left, a look every template has. They are now plain lines with a thin rule between them. The breathing circle and its words are unchanged, except that the word left on screen at the end reads "Breathe out." with a capital (CSS only, and only when the animation runs).
- **Popup: the hint belongs to the switches.** "On is instant. Off takes a 1-minute wait." was closer to the next title ("How strict") than to the list it explains. The title now has 16px above it.
- **Popup: "See the last 30 days" is easier to click** (32px tall instead of 20px).
- **Popup: a focus session is said once.** The green note says every site is blocked; the line under the keys used to repeat it. It now says "Your choice comes back after the focus session."

**Concept: `::first-letter` and the `+` selector.** `.breath-out::first-letter` styles only the first letter of that element, so the text in the HTML stays as it is. `.hint + h2` means "an h2 that comes right after a .hint": one rule for one spot, without adding a class to the HTML.

**Files:** `blocked/blocked.css`, `popup/popup.css`, `src/mode.js` (`modeSummary`), `tests/mode.test.js` (one expected sentence changed). Tests: 156 before, 156 after.

**Try it yourself.** In popup.css, change `.hint + h2` to `.hint ~ h2` and reload the popup. Nothing changes here, but look up what `~` means: when would the two give different results?
