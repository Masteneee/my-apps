# LEARNING.md: Threshold Plans

My study notes. One section per stage from PLAN.md, newest at the bottom.

---

## Stage 1 (Dec 11)

**What was built.** `logic.js` holds every rule of the app as pure functions: make a plan,
answer yes or no, cancel, ask what state a plan is in, decide what one person may see, and
decide who to notify. Nothing is saved and nothing is drawn on a page yet. `tests.js` checks
all of it (21 tests, run `node tests.js`). Each function returns a new plan instead of
changing the old one, so you can always compare "before" and "after".

**The concept worth understanding: secrets live in the view function, not on the screen.**
The full plan object knows everyone's answer. If the server sent that whole object to every
phone and the page simply "didn't show" the names, anyone could open the browser's developer
tools and read them. So `viewFor(plan, viewerId, now)` builds a smaller object with only what
that person is allowed to know, and later the server will send each phone only that. A name
that never leaves the server can't leak. The tests check this by turning the view into text
and making sure no other person's id appears in it.

**Other new ideas used here.**
- *Pure function:* only uses its inputs and returns a result; no clock, page or storage.
  That's why `now` is always passed in: a test can say "pretend it's 18:00" and get the same answer every time.
- *Spread (`{ ...plan, onAt }`):* copies every property into a new object, then overrides some.
  This is how we "change" a plan without touching the original.
- *`throw new Error('...')`:* stops the function and hands a clear message to whoever called it
  (later, the page will show that message to the person).

**Try it yourself.** Add a test: a plan with threshold 2, one friend says yes, then says no.
What does `status` say, and why? (Check against the "stays on" decision below.)

### Decisions
- **Time comparisons use real moments** (`Date.parse`), not text, so time zones can't mix up the order.
- **Answers close after `closesAt`:** answering exactly at `closesAt` still works; one millisecond later it throws. Same moment a plan becomes "expired".
- **Dropping out after the plan is on is allowed (until `closesAt`), and the plan stays on.** The moment it turned on is saved in `onAt`, so it can't flip back.
- **New people can still say yes after the plan is on** (until `closesAt`), and then they see the guest list. They are not "notified" because the plan didn't flip at that moment.
- **Only people who said yes see the guest list once it's on.** Someone who said no or never answered sees that it's on and how many are going, but no names. Saying yes shows them the list.
- **The yes count is shown in every state** (open, on, expired, cancelled), because a number never says who.
- **The host's id is in the view only for the host** (as `hostId`, plus `isHost: true`), and for everyone on the guest list once it's on.
- **`myAnswer` is `null`** for someone who hasn't answered yet.
- **The host can cancel while the plan is open or on**, but not after it expired or if it's already cancelled. A cancelled plan takes no more answers.
- **The host saying "yes" again is allowed** (it changes nothing); only "no" throws.
- **Threshold counts the host:** threshold 3 means the host plus 2 friends. Allowed values: whole numbers 2 to 50.
- **The title is trimmed** of spaces at both ends; there is no maximum length yet.
- **`createPlan` doesn't check that the times are in the future**, because it isn't given `now`. The page (stage 2) or server (stage 3) should check that.
- **The guest list is in the order people first said yes**, host first. Changing your answer keeps your original spot.

## Stage 2 (Dec 11)

**What was built.** `index.html`, `app.js` and `style.css`: a one-device prototype you open by double-clicking `index.html` (no server, no internet).
A "You are:" switcher plays Sam (the host) and four friends. Sam posts a plan; each person answers Yes or No; "+1 hour" and "+1 day" pretend time has passed so you can watch a plan expire.
The plan is kept in `localStorage` (the browser's small text storage) so a reload keeps it; "Start over" clears it.

**The concept: the page draws only from `viewFor`.** `drawTicket(view)` never touches the plan itself, only the object `viewFor(plan, me, now)` returns.
Think of each person as a phone that only ever receives its own view: if a name isn't in that object, the page can't show it, so the secret can't leak through the page.

**Other new ideas used here.**
- *`textContent` instead of `innerHTML`:* puts text on the page as plain text, so a title like `<b>hi</b>` shows as those characters instead of running as code.
- *`try`/`catch`:* runs code that might throw and catches the error. The `act()` helper uses it to show logic.js's error messages on the page, and `load()`/`save()` use it because `localStorage` can fail.
- *`novalidate` on the form:* turns off the browser's own pop-up checks, so the messages you see are the ones from `createPlan`.

### Decisions
- **The page checks that answers close later than now**, since `createPlan` can't know the time (see Stage 1). Because answers must close before the start, this also keeps the start in the future.
- **"Notifications sent" is a behind-the-scenes box**, outside the ticket, showing the last `whoToNotify` result. In the real app each person would just get a ping; the box is for you, not for any one friend.
- **The switcher labels Sam as host.** It's a demo control, not part of anyone's screen; the ticket itself only says "hosting" to Sam.
- **The button for your current answer is hidden** (you see "Not this time" after saying yes), so you can change your mind but not repeat yourself. The host gets only "Cancel plan".
- **Pretend time is saved too**, and "Real time" resets it.
- **The time boxes come prefilled** (starts 19:00, answers close 17:00, today or tomorrow if the page's clock is past 17:00), built from local getters since `toISOString()` is UTC; a box you already typed in is never overwritten.

## UI pass (Dec 2026)

**What changed.** Every colour in style.css is now a named custom property listed at the top.
The dark table stays the main look; phones set to light mode get a pale wooden table with
the same paper ticket. The status stamp now prints a word for every state ("waiting", "on",
"cancelled", "expired") with a double-ring rubber-stamp look. Buttons are at least 44px tall,
show a ring when you reach them with Tab, and shrink a little when pressed.

**New concepts.**
- *Custom properties inherit.* `--focus` is set on `body` (table ink) and set again on
  `.ticket` (red ink). Every button inside a ticket picks up the red, every button on the table
  the light ink, with no extra rules. That keeps the focus ring visible on both surfaces.
- *Mapping names for display.* logic.js calls a plan that's still collecting answers `open`.
  app.js keeps that name for the CSS class but prints "waiting" through a small lookup object
  (`STAMP_WORDS`). The logic and its tests don't change; only what the page shows does.
- *Never colour alone.* Some people can't tell red from green. The stamp's word carries the
  meaning; the ink colour is a bonus.
- *Motion and hover media queries.* The press animation only runs under
  `prefers-reduced-motion: no-preference`, and hover styles only under `hover: hover`, so phones
  don't keep a button looking pressed after a tap.

**Files changed.** `style.css` (palette, light mode, focus rings, press state, stamp),
`app.js` (the `STAMP_WORDS` map used by `drawTicket`).

**Try it:** add a fifth word to `STAMP_WORDS` for a state that doesn't exist yet (say `full`),
then give `.stamp.full` its own ink in style.css. Nothing shows until logic.js returns that
state: why is that a good thing?

### Browser bar colour and icon (Dec 2026)
`<meta name="theme-color">` tells a phone browser what colour to paint its own address bar, one value for light mode and one for dark (the `media` part). It now matches the page background, so the app looks like one piece on a phone. The small SVG icon is the tab icon: SVG stays sharp at any size.

## Bug hunt (Dec 2026)

A check of the rules and the page, looking hard at plan states, closing times and time zones.

**Bug: Yes/No buttons that could never work.** A plan that turned "on" stays on after `closesAt`. The page showed the Yes and No buttons whenever the status was open or on, but `respond()` refuses every answer after `closesAt`. So after closing, pressing either button only ever showed "Answers are closed for this plan." Why: the page guessed "can I answer?" from the status, but the status can't tell "on, still taking answers" from "on, answers closed". Fix: `viewFor` now returns `canAnswer`, worked out with the same two checks `respond()` makes (not cancelled, not past `closesAt`), and the page shows the buttons only when it's true. Tests: "a plan that is on but whose answers closed shows no answer buttons" and "canAnswer is false for a cancelled or expired plan".

**Checked and fine (now with tests):** times written with different time zones (`14:00-05:00` and `19:00Z` are the same moment, and the order is right even when the text would sort wrongly), the spring time change (01:50 EST is only 20 minutes before 03:10 EDT), and bad thresholds (1, 51, 2.5, NaN, the text "3"). `TZ=Asia/Kolkata node tests.js` passes too.

**Concept: one rule, one place.** The "can this person answer now?" rule already lived in `respond()`. Writing it a second time in the page, in a slightly different way, is what made the two disagree. Now the view carries the answer, worked out next to the rule itself, so the page and the rule can't drift apart again.

**Try it yourself.** Ids that look like numbers break the "host first" guest order: `Object.keys` always puts keys like `"42"` before other keys. Write a test where the host is `"host"` and a friend with id `"42"` says yes, and look at `viewFor(...).guests`. How could the plan remember the order people said yes in, without relying on `Object.keys`?

## Bug hunt 2: the screens (Dec 2026)

This time the page itself (`app.js`): what it saves, what it reads back, and what it does with your typing.

**Bug: old or broken saved data left a blank page.** `load()` took whatever was in localStorage and spread it over a fresh state. A plan without `answers`, or `notified` that wasn't a list, made `render()` throw on its first line, so nothing was drawn. Evidence: running the old `app.js` with `{"notified": null}` saved gives "Cannot read properties of null (reading 'length')"; the test "the evidence: a saved plan with no answers makes viewFor throw" shows the plan case. Fix: `cleanSaved` in `app.js` keeps each part only if it's usable (a known person, a sensible clock offset, a list of names) and asks `isUsablePlan` (new in `logic.js`, tested) about the plan. A broken part falls back to its fresh value; the rest is kept. Tests: "isUsablePlan: every plan the rules make is usable..." and "...missing, wrong or broken parts make it unusable".

**Bug: "Invalid time value".** Browsers without a date picker show a plain text box. Typing `tomorrow` there made `new Date('tomorrow').toISOString()` throw, and that raw message was shown. Now `toIso` returns `''` for a date it can't read, and `createPlan` says "The start time is not a valid date."

**Concept: never trust saved data.** localStorage outlives your code: next month's page reads what this month's page wrote. Check its shape on the way in, like typed input, and fall back calmly.

**Try it yourself.** In the browser console, run `localStorage.setItem('threshold-plans-prototype', '{"me":"zoe","offsetMs":"later"}')` and reload. Which values does `cleanSaved` keep, and which does it replace? Then write one more `isUsablePlan` test for a plan whose `answers` has a person who said `"Yes"` with a capital Y.

## Map of the code (Dec 2026)

Read the files in this order. Each line says what the file does, then the one function worth reading first.

1. `logic.js`: every rule of a plan (create, answer, cancel, status, who sees what), as pure functions. Read `viewFor` first: it is where the secret guest list is kept secret.
2. `tests.js`: proves the rules, including "no other person's id leaks into a view". Read the "viewFor (privacy)" tests.
3. `app.js`: the prototype page, where one device plays five friends and a pretend clock. Read `act` (every button goes through it), then `drawTicket`.
4. `index.html`: the controls, the create form and the ticket; the two script tags at the bottom load logic.js then app.js.
5. `style.css`: the ticket look and the rubber stamp. Read the `.stamp` rules.

## Bug hunt 3: data and time (Dec 2026)

**Bug: the page didn't notice the clock.** The rules were right (a plan past `closesAt` is "expired" and takes no answers), but the page only redrew after a button press. Leave a plan on screen until after its closing time: the stamp still said "waiting", the clock was stuck, and Yes/No were still there (pressing one only said "Answers are closed"). *Fix:* `setInterval(render, 60 * 1000)` in app.js redraws once a minute. `render()` only reads the state, so redrawing changes no data. Test (the rule the redraw relies on): "bug hunt 3: the same plan, asked again later, flips from open to expired".

**Follow-up bug: the minute redraw ate a half-typed time.** `render()` refilled every empty time box, and the browser reads a half-entered date-and-time box as empty, so within a minute your typing became 19:00 again. *Fix:* `render()` fills the default times only when the create form appears (first load, Start over, switching to the host), tracked with `createWasShown`. The clock and ticket still redraw every minute.

**Checked and fine (now with tests):** a plan saved as text and read back is the same plan, open, on or cancelled, and shows the same view; a plan closing just after midnight on New Year expires on the right side of it. There are no big lists here (one plan, five friends), so a year of use isn't a worry. 31 tests before, 34 now.

**Concept: data vs the clock.** Some answers change even when no data changes, because they depend on "now". A page that shows such an answer has to ask again from time to time.

**Try it yourself.** Change the 60 in the `setInterval` line to 5 and post a plan that closes in two minutes. Watch the stamp change without touching anything. Put it back to 60 after: why is once a minute enough for a plan?

## Bug hunt 4: fuzzing (Dec 2026)

**What fuzzing is.** A small program throws thousands of random or broken inputs at a function and checks that nothing crashes and the answers stay valid. `mulberry32` makes the random numbers from a "seed", so the same seed always gives the same inputs.

Fuzzed: `isUsablePlan` on 30,000 hand-edited-looking plans (missing parts, wrong types, `NaN`, times that aren't times, people called `constructor` or `__proto__`), then every rule (`viewFor`, `respond`, `cancel`, `whoToNotify`) on each plan it accepted, and `cleanSaved` from app.js on random saved text. No bug found: a plan that `isUsablePlan` accepts never makes the rules crash, `respond` only ever refuses with a clear message, and its result is still a usable plan after a save and reload. Two tests added. 34 tests before, 36 now.

**Concept: `__proto__`.** Every plain object `{}` has a hidden parent object, reachable through the special name `__proto__`. Writing `obj.__proto__ = x` changes that parent instead of adding a key, which can make data disappear. Here it's safe: `{ ...answers, [personId]: answer }` always adds a real key, and `JSON.parse` does too. The new test proves it.

**Try it yourself.** In the fuzz test, add `'2026-02-30T20:00:00.000Z'` to `times`. Does `isUsablePlan` accept February 30? Try `Date.parse('2026-02-30T20:00:00.000Z')` in Node to see why.

## Accessibility pass 2 (Dec 2026)

- **Errors point at their box.** `createPlan` now throws errors made by `fieldError(field, message)`, a normal Error with a `field` ('title', 'starts', 'closes', 'threshold'). The page marks that box `aria-invalid`, links it to the message (`aria-describedby="error"`) and puts the cursor in it. Required boxes say so (`aria-required`).
- **Focus after a button hides itself.** Post it, I'm in, Not this time and Cancel plan all disappear once pressed, which dropped the keyboard at the top of the page. `keepFocusVisible()` moves it to the other answer button, else the ticket's title.
- **News in words.** A hidden `#news` line (`role="status"`) says "Posted: Pho.", "Waiting: 2 of 3 in." or "It's on: 3 of 3 in." (`ticketNews`), "Plan cancelled.". The coloured meter is now `aria-hidden`: the count above it already says the same in words.

**Concept: an error that carries data.** An Error object is a normal JavaScript object, so you can add your own properties to it (`error.field = 'title'`). Code that only reads `error.message` keeps working; code that knows about `field` can do more.

**Try it yourself.** Add a test that `respond` on a cancelled plan throws an error with NO `field` (it's not about a form box). Then look at `showError`: what does it do when `field` is undefined?

## Design pass 3 (Dec 2026)

- **A plan that is over says so.** A cancelled ticket told a guest "You haven't answered." and an expired one told the host "You can't see who's in until it's on.", both under a red bar that looked in progress. The sentence now comes from `ticketNote(view)` in logic.js: "This plan was cancelled." (the host reads "You cancelled this plan."), or "Answers closed before enough people were in, so it's off.". A plan that is on with answers closed tells a guest who never answered "Answers are closed. You didn't answer." instead of "You haven't answered." The bar turns grey. It only reads the view, so it can't name anyone, and a guest is never told who the host is; a test checks every state for every viewer.
- **The stamp floats.** The title kept 110px free on its right on every line, so "Board games at Randolph then poutine at La Banquise" took four short lines. With `float: right` on the stamp, only the first line makes room.
- **The paper is light in both modes** (`color-scheme: light` on the ticket): in dark mode the calendar icon in the date boxes was drawn white on cream. The "You are" picker is drawn like the buttons next to it instead of the browser's white or grey box.
- **No plan yet** is a dashed outline where a ticket will lie, and says what to do: set "You are" to Sam.

**Concept: float.** A floated box moves to one side and the text after it wraps around it, only for as many lines as the box is tall. That is how a newspaper wraps text around a photo.

**Files:** `logic.js` (`ticketNote`), `app.js` (uses it), `style.css`, `index.html` (the empty line), `tests.js` (2 tests; 38 before, 40 now).

**Try it yourself.** In style.css, change the stamp's `float: right` to `float: left` and fix its margins so it sits in the top left corner. What happens to the title's first line?
