# LEARNING.md: Go under

## Stage 1: indoor route + weather (Dec 11)

**What was built.** Pick From and To; the page lists the indoor steps (walk inside, or a
métro ride) and a sign says "Go under." when the next 3 hours are very cold, rainy or snowy.

**The one concept: breadth-first search (BFS).** The map is a graph: places are nodes,
indoor links and métro stops are edges. BFS explores every place 1 step away, then 2
steps away, and so on, one round at a time. The first time it reaches
the goal, no shorter route can exist, because every shorter route was checked in an
earlier round. Each route carries its own list of steps. See `findRoute` in logic.js.

**A trap worth knowing.** Open-Meteo stores the rain that falls from 18:00 to 19:00 at
19:00 (the hour *before* the time). Reading it at 18:00 would show rain that already
fell. The test "rain and snow are read one hour later" guards this.

**Try it:** in tests.js, add a walk link that makes a shortcut and predict the new
route before running `node tests.js`.

## UI pass (Dec 2026): "quai de métro"

**What changed.** The page now looks like a métro platform. The weather verdict is the
platform sign: a near-black block with big white type at the top. A thin bar along its top
edge gives the state: white for "Go under.", calm green for "fine outside", dashed grey
while loading or when the forecast fails. The route is drawn like a line map, with a thick
line, a dot at each station and a filled dot where you arrive.

**New concepts.**
- *Design tokens (CSS custom properties).* Colours like `--concrete` and `--sign` are named
  once at the top of style.css. Dark mode only swaps the values, so no rule has to be written twice.
- *Pseudo-elements (`::before`, `::after`).* CSS can draw an extra empty box before or after an
  element without touching the HTML. The sign's status bar and the station dots are drawn this way.
- *`clamp(min, preferred, max)`.* The sign's title grows with the screen width (`9vw`) but never
  goes below 2rem or above 3rem, so it stays readable on a small phone and isn't huge on a laptop.
- *Media queries for the person, not the screen.* `prefers-color-scheme` picks light or dark,
  `prefers-reduced-motion` turns the button press animation off for people who asked for less
  motion, and `hover: hover` keeps hover styles off phones, where they "stick" after a tap.
- *`:focus-visible`.* Draws a ring around the control you reached with the Tab key, but not on
  every mouse click.

**Files changed.** `style.css` (whole new look, tokens explained in its top comment),
`app.js` (the "same place" message now says what to do: pick a different To).

**Try it:** in style.css, change `--clear` to another calm colour and switch your system to dark
mode. Does the status bar still stand out on the black sign? Run the numbers with any online
contrast checker (aim for at least 3:1 for a bar).

### Browser bar colour and icon (Dec 2026)
`<meta name="theme-color">` tells a phone browser what colour to paint its own address bar, one value for light mode and one for dark (the `media` part). It now matches the page background, so the app looks like one piece on a phone. The small SVG icon is the tab icon: SVG stays sharp at any size.

## Bug hunt (Dec 2026)

No bugs found in `logic.js` this time. The search looked at: the hour key at midnight, New
Year and both clock changes (in November, 1:00 to 2:00 happens twice and both are written
"01:00"), the exact thresholds (-15 °C and 0.2 cm count, -14.9 doesn't), the last hour of the
forecast (no reading of what falls after it), broken forecast answers, and the map data
(no link listed twice, métro lines only use real stations). Each of these is now a test,
17 before, 22 now, so a later change can't quietly break them.

One thing to check by hand next November: on the night the clocks fall back, Open-Meteo may
list "01:00" twice. The app picks the first one, so for that one hour it could read the
forecast an hour late. It can't be checked from here, and it's one hour a year.

**Try it:** in tests.js, copy the "thresholds" test and change -15 to -15.4. Does it still go
under? Now look at how the reason sentence rounds the number (`Math.round`): what does it say?

## Bug hunt 2: the screens (Dec 2026)

No bugs found in app.js. Checked: route steps and weather reasons go in with textContent;
saved picks that are broken JSON, a number, or a place that no longer exists fall back to
McGill and Gare Centrale; the forecast gives up after 10 seconds, and a failed fetch, an
error status or bad JSON all show "Couldn't load the forecast" while the routes keep working.

Two things for you to decide (not changed):
- The forecast is loaded once, when the page opens. A tab left open on your phone for hours
  still says "Fine outside for the next 3 hours" about this morning. It could reload when you
  come back to the tab.
- `AbortSignal.timeout` (the 10-second limit) only exists in Safari 16 and newer. On an older
  iPhone the forecast would always say it couldn't load.

**Try it:** in the browser's DevTools, Network tab, pick "Offline", then reload. Which line
of `showWeather` decides what you see?

Follow-ups: the forecast request now works on older iPhones too (`timeoutSignal` builds the 10-second limit by hand where `AbortSignal.timeout` is missing), and coming back to the tab after 30 minutes reloads the forecast, since the verdict is about the next 3 hours.

## Map of the code (Dec 2026)

Read the files in this order. Each line says what the file does, then the one function worth reading first.

1. `data/reso.js`: the map itself, as plain lists (places, indoor walk links, métro lines), with a source for each link. Read `PLACES` and one entry of `WALK_LINKS`.
2. `logic.js`: the thinking, with no page and no network, so tests can check it. Read `findRoute` first (breadth-first search), then `weatherVerdict`.
3. `app.js`: the page. Fills the dropdowns, shows the route, loads the forecast. Read `showWeather` (fetch, timeout, then the sign).
4. `index.html`: the page's skeleton; the script tags at the bottom load the three files above in order.
5. `style.css`: the "quai de métro" look. Read the token list at the top first.
6. `tests.js`: checks for logic.js. Read the test about rain being read one hour later.

## Bug hunt 3: data and time (Dec 2026)

No bugs found. Checked: the "next 3 hours" crossing midnight and New Year (Open-Meteo is asked for 2 days, so tomorrow's first hours are there), the hour listed twice on the fall-back night (read from its first time, as noted above), and saved picks of places that no longer exist (they fall back). Two tests added to lock in midnight and the fall-back night. 22 tests before, 24 now.

One thing for you to decide (not changed): on a computer where the tab stays visible all day, the forecast reloads only when you come back to the tab, so it can be hours old. A once-every-30-minutes reload would fix it, at the cost of more requests.

**Try it yourself.** In the midnight test, change the hour to 22:00 (`2027-01-01T03:30:00Z`). Which reasons do you expect now? Run it to check.

## Bug hunt 4: fuzzing (Dec 2026)

**What fuzzing is.** A small program throws thousands of random inputs at a function and checks that nothing crashes and every answer is right. `mulberry32` makes the random numbers from a "seed", so the same seed always gives the same inputs. For routes, each answer is compared with a slow but obviously right one: grow the set of places reachable in 0, 1, 2... steps.

**Bug 1: a place with the id `__proto__` was lost.** Every plain `{}` object has a hidden parent, reachable through the special name `__proto__`. `graph['__proto__'] = []` changed that parent instead of adding a place, so `buildGraph` said "Unknown place" for a place that was in the list (and `findRoute` couldn't use it either). Today's map has no such id, but data typed by hand can. Fix: the three lookup objects (`graph`, `cameFrom`, `nameOf`) are made with `Object.create(null)`, an object with no hidden parent, where every id is a normal key. Test: "bug hunt 4: a place whose id is "__proto__" is a normal place".

**Bug 2: one broken hour in the forecast threw away the whole verdict.** If an hour in Open-Meteo's `time` list wasn't text (say `null`), `.slice()` on it threw, and the page said "Couldn't load the forecast" even when the hour we needed was fine. Fix: a broken hour ends the forecast there, the same way the end of the list does. Test: "bug hunt 4: a forecast with a broken hour in the list gives a verdict, not a crash".

Also added: a route fuzz test with odd ids (`constructor`, `toString`, `''`, emoji) and a weather fuzz test (no crash, never "NaN" or "undefined" in a reason). 24 tests before, 28 now.

**Try it yourself.** In Node, compare `const a = {}; a['__proto__'] = []; Object.keys(a)` with `const b = Object.create(null); b['__proto__'] = []; Object.keys(b)`. Which one kept the key? Then guess what `graph.hasOwnProperty(id)` would do on a place whose id is `'hasOwnProperty'`, and why the code uses `Object.hasOwn(graph, id)` instead.

## Accessibility pass 2 (Dec 2026)

- **The route was read out in full on every change.** The whole route section was `aria-live`, so changing From or To read the summary and every single step. Now only the summary line is live (`role="status"`, text from `routeSummary`); the list stays on screen for a screen reader to walk through when it wants.
- **Swap, then swap back** gave the same "3 steps, all inside." twice, and a live region doesn't repeat a text that didn't change. `freshMessage` adds an invisible no-break space so it's read again.
- Checked and fine: the métro line colours are never the only clue (each step names the line), the weather sign has words, motion only runs when the device allows it.

**Concept: polite live regions.** `role="status"` (same as `aria-live="polite"`) waits until the screen reader is done talking, then reads the new text. Keep them small: everything inside is read each time it changes.

**Try it yourself.** Make `routeSummary` also say how many métro rides the route has ("3 steps, 1 métro ride, all inside."). Write the test first in tests.js, using `describeRoute`'s `how` field to count them.

## Critic pass (Dec 2026)

- **Walking wins a tie.** Gare Windsor to Lucien-L'Allier said "take the orange line, 1 stop", although walking through Centre Bell is also 2 steps, with no ticket and no wait. 14 From/To pairs had this. `chooseRoute` (logic.js) searches twice, on the full map and on a map without the métro, and keeps the walk when it isn't longer.
- **A failed forecast is retried when you come back to the tab, or when the signal returns.** Before, a failed load counted as "loaded", so "Weather unknown" stayed for 30 minutes, even with signal again. Now a failure sets `weatherLoadedAt` back to 0 (app.js). If you come back while a load is still running, `retryWhenDone` remembers it, so a failure that arrives a second later still gets one new try.

**Concept: a tie-break.** Breadth-first search finds *a* shortest route, not *the* shortest: with two equally short ones, it keeps whichever it met first. If you prefer one, the code must say so.

**Files:** `logic.js` (`chooseRoute`), `app.js` (uses it, and the retry), `tests.js` (2 tests; 29 before, 31 now).

(Since Jan 2 this function is `chooseRoutes`, see step 2a below.)

**Try it yourself.** In `chooseRoutes`, change `extraSteps === 0` to `extraSteps === 1` and run the tests. Which ones fail, and why?

## Design pass 3 (Dec 2026)

- **The sign says one line per cause, not one per hour.** A cold, snowy evening filled it with 6 lines ("Feels like -19 °C at 23:00." three times, "Snow, 0.9 cm..." three times). Now `weatherVerdict` remembers the first and last hour each cause crosses its threshold, and writes "Feels as cold as -21 °C from 23:00 to 01:00." and "Snow, 2.7 cm from 23:00 to 02:00.". One bad hour still reads exactly as before. The snow or rain total covers every hour between the two times it gives, light hours too, and a snowy hour is left out of the rain total (its melted snow is not rain).
- **"from... to" or "between... and".** If an hour in the middle stays under the threshold (cold, milder, cold again), "from 18:00 to 20:00" would promise cold the whole way. Then the sentence says "between 18:00 and 20:00".
- **A note says how far the app looked.** Under "Go under." the first small line is "In the next 3 hours:" (the verdict's new `note`): the times in the sentences stop where the app stops looking, not where the weather does. Near the end of the forecast it says "the next 2 hours" or "the next hour".
- **"Fine outside."** is the whole title now; the note under it says "No deep cold, little or no rain or snow in the next 3 hours." "Little or no", because 0.4 mm of rain an hour is under the threshold and still rain. With no rain or snow numbers in the forecast it only says "No deep cold in the next 3 hours."
- **The route is a line map.** Each place is written once, in bold next to its dot, with how you leave it underneath ("walk inside", "green line, 4 stops"), and the place you arrive at closes the list with "you arrive". Before, each line was a sentence naming two places, so every name appeared twice. `describeRoute` now also returns `from`, `to` and `label`.
- "1000 De La Gauchetière (bus terminal)" was cut off in the picker on a phone; it is "(bus)" now, which fits at 390px wide. On the narrowest phones (320px) it is still cut: the picker can't wrap a name, and the full name is in the route just below.

**Concept: summarise, but stay true.** Shortening six lines to two is only worth it if the two are still true and still tell you what you need to decide: how bad, and from when to when. That is why the total adds the light hours between its two times, and why the tests give the exact sentence.

**Files:** `logic.js` (`weatherVerdict`, `describeRoute`), `app.js` (`showRoute`, `routeItem`, the "Fine outside." line), `style.css` (the route and the sign), `data/reso.js` (one name), `tests.js` (7 tests; 31 before, 38 now).

**Try it yourself.** Add `0.3 + 0.3 + 0.3` in Node and look at the answer. Then, in `weatherVerdict`, change `Math.round(sum * 100) / 100` to just `sum` and run `node tests.js`: which test fails, and what does its message show?

## Step 2a: four more links (Jan 2)

**What was built.** The map now knows the REM (McGill to Gare Centrale is one stop since November 2025), Gare Lucien-L'Allier, Place de la Cité internationale and Promenades Cathédrale. `findRoute` didn't change at all.

**Concept: data-driven code.** The search doesn't know what a métro is. It only reads lists of places and links, so adding a train line is one line in `METRO_LINES`. When new facts only need new data, and no new `if`, the code and the data are well separated.

**Fewest steps isn't always best.** Every step counts as 1, so adding the REM turned McGill to Gare Centrale into a ride (1 step, needs a ticket) instead of the free walk through Centre Eaton and Place Ville Marie (3 steps). `chooseRoutes` now searches twice, with and without trains, and returns both: the walk goes first when it's at most 2 steps longer (`WALK_EXTRA_STEPS`), and the other way is folded under the route ("Or take the REM, 1 stop"). Without that limit, McGill to Place-des-Arts would suggest 13 steps on foot instead of 1 stop.

**Breaking ties on purpose.** When two routes are equally short, a plain search returns whichever it met first, so the order of the data decided. Place Ville Marie to Atwater took the REM for one stop, and the way back didn't. `findRoute` now counts trains too, and the fewest wins a tie. To count them right it has to remember *how* each route arrived, because staying on the green line costs nothing and getting on it costs one train.

**A browser freebie: `<details>`.** The folded part is a plain HTML `<details>` box. The browser opens and closes it, and keyboards and screen readers already know it, so it needs no click code.

**Files:** `data/reso.js` (places and links), `logic.js` (`chooseRoutes`, `otherLabel`), `app.js` (`drawRoute`, used for both routes), `index.html` and `style.css` (the folded box, the REM's line), `tests.js` (40 in all). Complexe Les Ailes left the list: it has been part of Centre Eaton since 2018.

**Try it yourself.** Set `WALK_EXTRA_STEPS` to 20, reload the page and ask for McGill to Place-des-Arts. Then remove the REM from `METRO_LINES`, run `node tests.js`, and read which test fails and why. Then put it back.
