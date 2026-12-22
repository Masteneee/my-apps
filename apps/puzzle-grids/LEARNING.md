# LEARNING.md: Quadrillé

## Stage 1 (2026-12-11): one grid you can fill in

### Concepts
**A grid as one flat list.** The 81 boxes of a 9 × 9 grid are stored in one
list, row after row, like reading a page. The box at row `r`, column `c` is
number `r * cols + c`. Row 2, column 3 of a 9-wide grid is 2 × 9 + 3 = 21.
Going the other way: row = `Math.floor(i / cols)`, column = `i % cols`.

**The newspaper numbering rule.** A white box gets the next number if a word
starts there: going across (a wall on its left and a white box on its right)
or going down (a wall above and a white box below). A "wall" is the edge of
the grid or a black block. `clueNumbers` in logic.js checks every box in
reading order, so the numbers always come out 1, 2, 3... left to right, top to bottom.

**Functions that return a new grid.** `setText`, `toggleBlock` and `setColor`
never change the grid they are given; they copy it (`slice()` and `{ ...cell }`)
and change the copy. The old grid stays exactly as it was, which is why the
tests can compare "before" and "after", and why undo (stage 2) will be easy.

**The hidden text box trick.** A phone only opens its keyboard for a text
box, and phone keyboards don't always say which key was pressed. So the page
keeps an invisible text box holding one space. Type "a" and it holds " a";
press backspace and the space is gone. app.js reads the difference, then puts
the single space back.

**Never trust saved data.** localStorage can hold anything: an older format,
a half-written save, or something edited by hand. `cleanGrid` checks the size,
the number of boxes and every field, and fixes or refuses what's wrong, so a
bad save gives a fresh grid instead of a broken page.

### Files
- `logic.js`: grid, typing, numbering, cursor moves, `cleanGrid`.
- `storage.js`: load and save, wrapped in try/catch.
- `app.js`: draws the boxes, handles taps, typing and the tools.
- `style.css`: the "puzzle page" look, light and dark.
- `tests.js`: 21 tests for logic.js.

### Decisions
- Digits stay in the same box so 2-digit numbers work (kakuro, sudoku-style); letters move on.
- Tapping the selected box switches across/down, except on the very first tap.
- Colours are saved by name, so the dark theme can show darker versions.

### Try it yourself
Add a sixth colour, "sand". You need to change three files: the name in
`COLORS` (logic.js), a swatch button (index.html), and the colour itself
(style.css, light and dark). Then run `node tests.js`.

## Task 2.2 (2026-12-11): undo and redo

### Concept
**Undo is a list of old grids.** Because every change makes a new grid and
leaves the old one alone, undo doesn't need to know what a change did. Before
each change, `commit()` puts the old grid on the "past" list. Undo takes the
last grid off "past" and puts the current one on "future"; redo does the
opposite. Making any new change empties "future", the same as in Word or Docs.
The lists keep at most 100 grids and live only in memory, so a reload starts
a fresh history (the grid itself is still saved).

### Files
- `logic.js`: `emptyHistory`, `record`, `undo`, `redo` (3 new tests, 24 in all).
- `app.js`: `commit()` records the old grid; `stepHistory()` runs undo or redo; Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z on a computer.
- `index.html`, `style.css`: Undo and Redo buttons, faded when there's nothing to undo.

### Decisions
- Start over can be undone too, so its warning now says so.
- One burst of typing is one undo step (a phone sending a whole word at once).

### Try it yourself
Change `HISTORY_LIMIT` in logic.js to 3, run `node tests.js` (the limit test
still passes: why?), then open the page, make 5 changes and count how many
times Undo works.

## Task 2.3 (2026-12-11): share by link

### Concept
**Putting data in the link itself.** The Share button packs the whole grid
into a short line of text (`encodeGrid`) and adds it to the address after
`#g=`. Whoever opens the link gets the grid, with no server and no account.
The part after `#` (the "fragment") is never sent to the web server when the
page loads, so the grid lives only in the link. `decodeGrid` reads it back
and checks every piece, because anyone can type or cut a link.

The format is `1.rows.cols.boxes.colours`, for example
`1.3.3.A-_-*-_-_-_-_-_-_.000100000`. The first `1` is a version number: if the
format ever changes, version 2 links can be told apart from old ones.
`encodeURIComponent` turns letters like É into `%C3%89`, because a link may
only contain plain ASCII characters.

### Files
- `logic.js`: `encodeGrid`, `decodeGrid` (4 new tests, 28 in all).
- `app.js`: the Share button (phone share sheet, or copy on a computer, or the link shown on screen) and `openSharedLink()` when the page opens.
- `index.html`: the Share link button.

### Decisions
- A shared link replaces your grid, and Undo brings yours back (said on screen).
- After opening, `#g=` is removed from the address, so a reload doesn't reopen the shared grid over your changes.
- If your grid isn't empty, the page asks before a link replaces it, because Undo is lost when the tab closes.
- A link opened in a tab that already has the app open is caught by the `hashchange` event (the page doesn't reload when only the part after # changes).
- A change that changes nothing (Erase on an empty box, the same colour twice) returns the same grid, so it adds no empty Undo step.
- While the page is only a file on your computer, the link starts with `file://` and won't open on a friend's phone. It works once the app is online (GitHub Pages, like workout-app).

### Try it yourself
Make a 5 × 5 grid with one letter, press Share link, and paste the link into
a text file. Find your letter inside it. Then change one colour digit near the
end by hand, open the edited link, and see which box changed colour.

## Task 3.2 (2026-12-11): mirror blocks

### Concept
**Rotational symmetry.** Most newspaper crosswords look the same when you
turn the page upside down. Each box has a twin through the centre: in a 9 × 9
grid, the twin of row 0, column 2 is row 8, column 6, because 8 − 0 = 8 and
8 − 2 = 6. With "Mirror blocks" ticked, Block sets the box AND its twin to the
same state, both black or both white. In an odd-sized grid the centre box is
its own twin.

### Files
- `logic.js`: `setBlock`, `mirrorOf`, `toggleBlockMirrored` (3 new tests, 33 in all).
- `app.js`, `index.html`: the "Mirror blocks" box; Block uses the mirrored version when it's ticked.
- `storage.js`: remembers whether the box is ticked (off by default).

### Try it yourself
Mirror symmetry (left to right, like a face) is another kind. Write
`mirrorLeftRight(grid, row, col)` in logic.js that returns `{ row: row, col: grid.cols - 1 - col }`,
and a test for it, then run `node tests.js`.

## Task 2.4 (2026-12-11): print, with answers or blank

### Concept
**A stylesheet just for paper.** CSS inside `@media print { ... }` only applies
when the page is printed. Ours hides everything but the grid and forces black
on white, even if your phone is in dark mode. "Print blank" puts a class on
the page (`print-blank`), and one print rule hides the letters when that class
is there. When the print window closes, the browser fires `afterprint` and the
class comes off. No picture export was written: the print window's "Save as
PDF" already saves a file.

### Files
- `style.css`: the `@media print` part.
- `app.js`, `index.html`: the Print and Print blank buttons.

### Try it yourself
In the print rules, make the clue numbers bigger on paper (the `.num` font
size), then press Print blank and look at the preview.

## Task 3.1 (2026-12-11): rectangular grids

### Concept
**Code that never assumed a square.** Every function in logic.js already used
`grid.rows` and `grid.cols` separately (`r * cols + c`, the mirror twin, the
share link), so a 5 × 13 grid needed no logic change at all: only the page
got a second menu. Writing the general case from the start is what made this
task five minutes long.

### Files
- `index.html`, `app.js`: two menus (rows × columns) instead of one; `showSize()` keeps them in step after Undo or a shared link.

### Try it yourself
Find every place in logic.js that uses `grid.cols`. For each one, ask: would
it still be right if I swapped rows and columns by mistake? `mirrorOf` is a
good one to check with a 5 × 13 grid on paper.

## Task 2.1 (2026-12-11): My grids

### Concept
**A second storage key instead of changing the first.** The grid you're working
on still lives under `quadrille.v1`, exactly as before. Saved grids go under a
new key, `quadrille.shelf.v1`, as a list of `{ id, name, grid }`. Nothing old
had to be converted, so nobody's grid could be lost by the update. Each entry
gets an `id` made from the time and a few random characters, because two grids
could have similar names but must never be confused when you press Delete.

### Files
- `logic.js`: `cleanName`, `addToShelf`, `removeFromShelf`, `cleanShelf` (5 new tests, 39 in all).
- `storage.js`: `loadShelf`, `saveShelf`.
- `app.js`, `index.html`, `style.css`: the My grids list (Save this grid, Open, Delete).

### Decisions
- Saving under a name that's already there replaces that copy (capitals ignored), so there's no separate Rename yet.
- Open replaces the grid you're working on, asks first if it isn't empty, and Undo brings it back.
- At most 50 saved grids; the oldest drops off.

### Try it yourself
Add the date to each saved grid: store `saved: new Date().toISOString().slice(0, 10)`
in `addToShelf`, keep it in `cleanShelf`, and show it next to the size.

## Task 3.4 (2026-12-11): the clue list

### Concept
**Keep data by something that doesn't move.** Clue numbers change when you
add a block earlier in the grid: 7 can become 6. If clues were saved under
their number, they would jump to the wrong word. So each clue is saved under
the box where its word STARTS (`wordStarts` in logic.js gives each word's
number, start box and length), and the number shown next to it is worked out
fresh every time.

**Don't rebuild what someone is typing in.** The page redraws the grid on
every key, but if it rebuilt the clue boxes too, the one you're typing in
would vanish mid-word. `renderClues` remembers which words the list was built
for and only rebuilds it when the words change (a block added, a new grid).

### Files
- `logic.js`: `wordStarts`, `cleanClues` (2 new tests, 41 in all).
- `app.js`: `renderClues`, `fillClueList`; Ctrl+Z inside a clue box undoes the clue text, not the grid; Start over clears the clues.
- `storage.js`: clues are saved with the grid.
- `index.html`, `style.css`: the Clues section under the tools, and Across / Down side by side on paper.

### Decisions
- Clues are in share links since the next step (version 2 links, below).
- A clue whose word disappears (its start box became a block) stays saved but hidden; it comes back if the word does.

### Try it yourself
Show each clue's answer length in brackets after the clue when printing,
like a newspaper does: "Feline pet (3)". The length is already in `wordStarts`.

## Clues in share links (2026-12-11): version 2 links

### Concept
**Why the link starts with a version number.** Version 1 links hold the grid
in 5 parts. To add the clues without breaking links people already sent, the
new links start with `2.` and carry a sixth part: the clues as JSON. The
reader looks at the first character: `1.` is read the old way, `2.` the new
way. A link without clues is still written as version 1, so it stays short.
The clue part can contain dots ("Dr. Who"), so everything after the fifth dot
is treated as the clue part instead of splitting it again.

### Files
- `logic.js`: `encodeGrid(grid, clues)`, `decodeClues`, and `decodeGrid` accepts version 2 (3 new tests, 45 in all).
- `app.js`: Share link sends the clues; opening a link brings them in (Undo brings your own back).

### Try it yourself
Make a 5 × 5 grid with one clue, press Share link and paste the link
somewhere. Find the `2.` at the start and the clue near the end (it looks
odd because of the %-codes). Delete the clue and share again: the link
starts with `1.` and is shorter.

## UI pass (Dec 2026)

### Concepts
**Restraint: let the grid be the loudest thing.** Undo, Redo, Share, Print
and the Open/Delete buttons in My grids lost their box and became underlined
text buttons (class `quiet`). They're still as big to tap: the border is still
there, only see-through. The tools you use while filling in (direction, Block,
Erase) keep their frame, so your eye goes grid first, then those.

**The "Complete" stamp.** `isGridComplete(grid)` in logic.js says true when
every white box has something in it. `renderStamp()` in app.js compares that
with the last answer and only acts when it CHANGES, so the stamp lands once,
the moment you fill the last box. The app has no answer key, so it says
"Complete" (filled in), not "Solved" (right).

**A CSS animation that replays when un-hidden.** A CSS animation runs when an
element starts being drawn. Hiding the stamp (`hidden`) and showing it again
makes it land again, with no JavaScript timers. `is-quiet` switches it off
for a grid that was already full when the page opened.

**Motion tokens and "reduce motion".** `--dur-fast`, `--dur` and `--ease` at
the top of style.css set the pace of every movement. All of it sits inside
`@media (prefers-reduced-motion: no-preference)`, so a phone set to "reduce
motion" gets no animation at all: the stamp just appears.

**Hover only where there's a mouse.** `@media (hover: hover)` wraps the hover
colours. On a phone a tap counts as a hover that never ends, so without it a
button would stay lit after you tap it.

**tabular-nums.** Makes every digit the same width, so clue numbers like 9 and
12 line up and nothing shifts as numbers change.

### Files
- `logic.js`: new `isGridComplete` (1 new test in `tests.js`, 46 in all).
- `index.html`: the grid sits in a `.board-wrap` with the stamp; quiet buttons.
- `app.js`: `renderStamp()` (called from `render()`), and a status line for
  screen readers; Open and Delete use the quiet style.
- `style.css`: motion tokens, quiet tools, the stamp and its landing, press
  state (scale 0.97), hover in `(hover: hover)`, tabular-nums, focus ring on
  "How it works", stamp hidden when printing.

### Try it yourself
Change the stamp's tilt from -8deg to -14deg (it appears in three places in
style.css: find them all). Then make a 5 × 5 grid, fill it in and watch it
land. Turn on "reduce motion" in your phone's settings and do it again.

### Landmarks (accessibility check, Dec 2026)
An automated checker (axe) flagged content sitting outside any "landmark". Landmarks are the big regions a screen reader can jump between: header, nav, main, aside, footer, or a section with a label. Everything on the page should live inside one, so nothing gets skipped. Exercise: open the page with your browser's accessibility tree (DevTools, Accessibility panel) and list the landmarks you see.

### Why the board is role="group"
A real ARIA "grid" must contain "row" and "gridcell" roles. Our board is a flat list of labelled buttons, so "group" is the honest role: it says "these belong together" without promising keyboard grid behaviour.

## Bug hunt (Dec 2026)

One bug found, with a failing test first, then the fix.

**Half an emoji at the end of a long clue or name.** Clues are cut to 120 characters and grid
names to 40 with `slice`. JavaScript counts most emoji as TWO characters (a "surrogate pair":
two halves that only mean something together). A cut that lands between the halves keeps
only the first one, which shows as a broken box, and it was saved and sent in share links.
*Fix:* a small `cutText` function in logic.js cuts as before, then drops a lone first half
if one is left at the end. Test: "bug hunt: cutting a long clue or name never leaves half an
emoji".

Checked and fine: share links go there and back for 50 random grids (blocks, colours,
accents, clues with dots and quotes), bad colour digits and broken clue text don't break a
link, mirror blocks on an even grid, numbering on a rectangle, and old "My grids" entries
with no name or no clues. 46 tests before, 52 now.

**Try it:** in the node console (`node`, then `require('./logic.js')`), compare
`'🎉'.length` with `[...'🎉'].length`. Which one counts what you see on screen, and why does
`cutText` not just use the second one? (Hint: what would 120 emoji cost in a link?)

## Bug hunt 2: the screens (Dec 2026)

One bug found in app.js.

**My grids lost a grid when the app was open in two tabs.** The page reads "My grids" from
storage once, when it opens, and keeps that list in memory. Open the app in two tabs, save
grid A in the first, then save grid B in the second: the second tab still had the old list
(without A), added B to it and wrote it back. A was gone. Deleting in a stale tab did the same.
*Fix:* when one tab changes localStorage, the browser fires a `storage` event in every OTHER
tab of the same site. The page now listens for it and re-reads the shelf, so each tab builds
on the real list. It needs two browser tabs, so it has no Node test; the comment above the
listener explains it.

Checked and fine: everything typed or opened from a link goes in with textContent, a broken
or cut-short share link shows a calm message, a shared link opened in a tab that's already
open is caught by `hashchange`, Undo after Open or Start over brings your own clues back,
and saving with storage blocked says so instead of failing quietly. Still 52 tests.

**Try it:** open the app in two tabs, side by side. Save a grid in the left one and watch
the right one's "My grids". Now type letters in the left grid: does the right grid change?
Why not? (Hint: look at which key the `storage` listener checks.)

## Map of the code (Dec 2026)

Read the files in this order. Each line says what the file does, then the one function worth reading first.

1. `logic.js`: every rule of a grid as pure functions (numbering, typing, undo, share links, the shelf). Read `clueNumbers` first, then `updateCell` (why every change returns a NEW grid).
2. `storage.js`: the only file that touches localStorage; every read is cleaned before use. Read `loadSaved`.
3. `app.js`: the page. Draws the grid and turns taps and keys into logic.js calls. Read `commit` (every change goes through it), then the `typing` input listener (the hidden-space trick for phone keyboards).
4. `index.html`: the toolbar, the board and the clue lists; the script tags at the bottom load logic.js, storage.js, then app.js.
5. `style.css`: the look, the colour swatches and the `@media print` part.
6. `tests.js`: checks for logic.js. Read the share-link tests (encode, then decode, must give the same grid).

## Bug hunt 3: data and time (Dec 2026)

No bugs found. This hunt checked round trips and size, and locked them in with tests.

**Checked and fine (now with tests):** 2,000 random grids (3 x 3 to 25 x 25, letters like É and ß, clues with dots, quotes, `%`, `#` and emoji) went into a share link, through the address bar's encoding and back, identical every time (40 of them are now a test); "My grids" saved as text and read back is the same shelf; a grid saved before colours and clues existed still opens. The fullest possible shelf (50 grids of 25 x 25, a 120-character clue on every word) is about 2.5 million characters, under the roughly 5 million a browser keeps per site. The app has no dates, so midnight and time changes can't affect it. 52 tests before, 56 now.

**Concept: a seed instead of Math.random.** The new test builds its "random" grids from a number (the seed) with a fixed recipe, so every run makes the same grids. A test that changes each time it runs is very hard to fix when it fails once.

**Try it yourself.** In the share-link test, change the clue text to `'a.b.c'`. Before running it, read `decodeClues`: why don't the dots in a clue confuse the dots between the link's parts?

## Bug hunt 4: fuzzing (Dec 2026)

**What fuzzing is.** A small program throws thousands of random inputs at a function and checks that nothing crashes and the answers stay valid. `mulberry32` makes the random numbers from a "seed", so the same seed always gives the same inputs and a failure can be repeated.

Fuzzed: share links (thousands of random grids, every size from 3 to 25, with letters, blocks, colours and clues full of dots, quotes and emoji, sent through `encodeURIComponent` and back like the address bar does), the same links cut short at a random spot, made-up links, `cutText` (50,000 random cuts), `cleanName`, `cleanClues`, `cleanGrid` and `cleanShelf` on random saved data. No bug found: every link came back as exactly the same grid and clues, cut links gave `null` or a clean grid, and nothing was slow on 10,000 characters. Four tests added to keep it that way. 56 tests before, 60 now.

**Concept: a property.** A normal test checks one example ("CAT comes back as CAT"). A property is a rule that must hold for every input ("whatever the grid, decoding its link gives it back"). Fuzzing checks a property on thousands of inputs at once.

**Try it yourself.** In the share-link fuzz test, change `mulberry32(2026)` to another seed and the loop to 3000 rounds. Run it and time it (`time node tests.js`). How long did it take? Put it back to 300 so the tests stay fast.

## Accessibility pass 2 (Dec 2026)

- **One Tab stop for the whole grid, not 625.** Only the selected box has `tabIndex = 0` (`cellTabIndex` in logic.js, "roving tabindex"); the arrow keys move between boxes when a box has the focus, and Enter starts typing.
- **A screen reader now knows where the cursor is.** The hidden typing box used to say only "Type a letter or number". Now it points (`aria-describedby`) at a hidden line that always describes the selected box, and a hidden live line says the new box when the arrows or a tap move the cursor ("Row 2, column 3, number 4, A, mint, typing across", from `cursorNews`). Typing letters is not announced, so it doesn't talk on every key.
- **Colour in words.** A box's label now says its colour and its clue number (`cellLabel`), so the colour is never the only clue.
- **Undo at the end of the history** disabled the Undo button you were on, which threw the focus to the top: it now moves to Redo (and the other way round).
- **Deleting a saved grid** puts the focus on the next grid's Delete, or the "My grids" heading. Open and Delete now say which grid ("Delete Weekend puzzle").
- `.status:empty` was `display: none`: a live region that is display: none isn't in the accessibility tree, so the first message was often never read. Now it only loses its margin. Saying the same message twice ("Link copied.") is read again thanks to `freshMessage`.

**Concept: roving tabindex.** In a widget with many items (a grid, a toolbar), only one item is in the Tab order at a time (`tabindex="0"`), the rest have `-1`. Tab enters and leaves the widget in one press; the arrow keys move inside it, and the code moves the `0` along.

**Try it yourself.** In `cellLabel`, the word "block" is said for a black box. Add a test in tests.js for a block that also has a clue number (can that happen?), then try it with the keyboard: Tab to the grid and arrow onto a block.

### Review fixes

- **Enter or Space on the selected box opens typing again.** A keyboard "click" has `event.detail === 0`; only a real tap on the selected box flips across/down now (the arrow keys still switch direction).
- **Flipping direction is announced once**, not twice (`toggleDirection` no longer announces; the click handler does).
- **`CSS.escape(nextId)`** in the `[data-delete="..."]` selector, so an odd imported id can't make it throw.

## Critic pass (Dec 2026)

- **Long clues print whole.** A clue sits in a one-line text box, so on paper everything past about 45 characters was cut off. Each clue now also has a plain-text copy (`.clue-print`), hidden on screen, that replaces the box in `@media print` and wraps.
- **Messages show where you are.** "Link copied." was written more than a screen below the Share button. The status line now sticks to the bottom of the screen (`position: sticky`).
- **Share blank.** Share link always sent the answers too. Share blank sends the grid and its clues without the letters (`withoutText` in logic.js); the link format is the same. The Share link message now says "answers included".

**Concept: position: sticky.** A sticky element keeps its normal place in the page, but when that place is off screen it stops at the edge you name (`bottom: 0`). Unlike `fixed`, it goes back to its own place once you scroll there.

**Files:** `logic.js` (`withoutText`), `app.js` (clue copy, the two share buttons), `index.html`, `style.css`, `tests.js` (1 test; 65 before, 66 now).

**Try it yourself.** Change `sticky` to `fixed` in `.status:not(:empty)`, press Share link and scroll to the very bottom. What is different?

## Design review fixes (Dec 2026)

- **Clues you can read.** A clue box was a one-line `<input>`, so a long clue was cut off (after about 42 characters on a phone). It is now a `<textarea>` that grows with the clue. Enter does nothing in it and pasted line breaks become spaces (`oneLine` in app.js), so a clue is still one line of text for saving, links and the 120-character limit.
- **Clues beside the grid on a computer.** From about 960px wide, `main` becomes a two-column grid: the grid and tools on the left, the clues on the right.
- **The stamp no longer pushes the page.** It sat under the grid, in the page flow, and moved every button down 75px when it appeared. It is now `position: absolute`, just above the grid's top-right corner, and gets smaller on a narrow phone so it never covers the title, the tagline or a button.
- **Button names say what they do.** "Share blank" and "Share link" are now **Share puzzle** (no letters, comes first) and **Share with answers**; same for **Print puzzle** and **Print with answers**. An empty clue box says "Clue (5 letters)" instead of "5 letters".

**Concept: stacking two things in one grid cell.** A textarea can't size itself to its text. The trick: an invisible copy of the text (`.clue-print`, `visibility: hidden`) is given the same `grid-column` and `grid-row` as the textarea, with the same font, padding and wrapping. The copy is normal text, so it grows; the cell grows with it; the textarea fills the cell (`height: 100%`). No JavaScript measures anything. The same copy is what gets printed.

- **Pasting keeps Ctrl+Z working.** Cleaning a pasted clue by writing to `box.value` made the browser forget its undo history: paste over a clue, press Ctrl+Z, and you got a mix of both. The clue box now has a `paste` listener that stops the browser's own paste (`preventDefault`) and inserts the cleaned text with `document.execCommand('insertText', ...)`, which the browser treats like typing. Undo, the cursor and the 120-character limit all behave as for typed text. The old `box.value = ...` line stays only as a safety net for text dragged in.

**Concept: changing a box from code.** Setting `.value` replaces the whole text "behind the browser's back": the undo history is thrown away and the cursor jumps to the end. Inserting text as an edit (what `insertText` does) keeps both.

**Files:** `app.js` (textarea, `oneLine`, Enter, the paste listener), `style.css` (clue rows, stamp, wide screens, print), `index.html` (button names and order, help text), `README.md`, `logic.js` (one comment only). No change to saved data or the link format, and nothing new in logic.js to test: 66 before, 66 now. The paste and undo behaviour was checked by hand in the browser.

**Try it yourself.** In style.css, change `visibility: hidden` on `.clue-print` to `color: red`, then type a long clue. You will see the copy under your text, and how it sets the height of the row. Put it back afterwards. Second one: copy two lines of text, paste them over a clue, then press Ctrl+Z. Does the old clue come back whole?
