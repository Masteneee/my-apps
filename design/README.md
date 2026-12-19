# Shared design: one family of crafts, not one palette

Until December 2026 every app wore the same navy theme (`theme.css` in this
folder). Now each app has its own look, because a media log, a gym tracker and
a mood journal shouldn't look like siblings. What they share is the *craft*:
the small rules below that make an interface feel finished, whatever its colours.

`theme.css` stays here as history. No app uses it anymore.

## Each app's identity

The full story of each look is in the comment at the top of the app's stylesheet.

| App | Identity | Where the colours live |
|---|---|---|
| budget-app | Receipt: warm paper, mono figures, penny copper, no red | `style.css` |
| workout-app | Plate room: chalk, iron black, 15 kg plate yellow, condensed numbers | `style.css` |
| media-log | Velvet: cinema red, posters bring the colour, Big Shoulders titles | `app/globals.css` |
| study-tools | Cahier: notebook grid, ballpoint blue, red margin, Bitter titles | `app/globals.css` |
| wellbeing-app | Window seat: linen, moss, Recursive casual headings, sky band | `app/globals.css` |
| wondered-site | Museum label: cream card, warm ink, Newsreader, one colour per category | `src/styles/global.css` |
| go-under | Métro platform: black sign, concrete, line colours only on métro rides | `style.css` |
| threshold-plans | Paper ticket on a table, rubber stamps for each state | `style.css` |
| puzzle-grids | Puzzle page: newsprint, serif masthead, fountain-pen blue | `style.css` |
| shorts-blocker | The remote: grey plastic, one tangerine pause key, small dark display | `popup/popup.css`, `blocked/blocked.css` |

Each app keeps its own copy because each one is deployed on its own: only the
files inside its folder get uploaded.

## The craft rules every app follows

1. **Colour means something.** Name colours by their job (`page`, `ink`,
   `muted`, `accent`, `danger`), never by their hue. A colour is never the only
   clue: a state also has a word or a shape.
2. **Contrast.** Text is at least 4.5:1 on every surface it sits on, in light
   and dark mode. Shapes that carry meaning (focus rings, swatches, borders of a
   picked answer) are at least 3:1. A "faint" colour is for decoration only,
   never for words. No see-through text (`text-x/80`): opacity eats contrast.
3. **No pure black or white.** Tint them toward the app's identity.
4. **Motion tokens:** `--dur-fast: 120ms` (buttons), `--dur: 200ms` (panels),
   `--ease: cubic-bezier(0.2, 0, 0, 1)`. Move only `transform` and `opacity`.
   No bounce. Every animation lives inside
   `@media (prefers-reduced-motion: no-preference)`, so it is off unless the
   person's device allows it.
5. **Press state:** buttons shrink to 0.97 while pressed.
6. **Focus:** every link, button and field shows a `:focus-visible` ring
   (2px, offset 2px) in the app's accent.
7. **Hover only for mice:** hover styles sit inside `@media (hover: hover)`
   (Tailwind v4's `hover:` already does this).
8. **Sizes:** anything important to tap is at least 44px; text fields are at
   least 16px so iPhones don't zoom in.
9. **Numbers that change** (timers, money, counts) use
   `font-variant-numeric: tabular-nums` so they don't wobble.
10. **Landmarks:** every bit of content sits inside `header`, `nav`, `main`,
    `aside`, `footer` or a labelled `section`.
11. **Empty and loading states:** an empty screen says what will appear there
    and offers the button to start; a loading screen shows grey shapes in the
    form of what's coming, not a bare "Loading...".

## Things that make a UI look generic (avoid)

Inter everywhere, purple-to-blue gradients, gradient text, glassmorphism,
identical card grids, cards inside cards, every button styled primary, a big
rounded icon above every heading, bounce easing, and vague copy.

Where these rules come from, with sources: the "Idées UI pour les apps de
my-apps" doc (December 2026).

## Checking it

`node tools/design-check.js` (from the repo root) checks rule 2 (contrast of
every colour token, light and dark), the reduced-motion rule and the focus
rule for all ten apps. GitHub runs it on every push that changes a stylesheet
(`.github/workflows/design-check.yml`), so a colour that breaks contrast turns
the check red.

The December 2026 pass was checked with axe (landmarks, labels, roles) and a
small contrast script over each app's colour tokens. You can repeat both by
hand: the free "axe DevTools" browser extension on each page, and your
browser's DevTools colour picker, which shows the contrast ratio of any text.
