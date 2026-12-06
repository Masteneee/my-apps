# Shared design: the navy-ink palette

Every app in this repo uses the same colours, so they look like one family.

- **Light mode:** white background, navy ink (`#1f2f4a`) for text and buttons.
- **Dark mode:** near-black background (`#0b0c0f`), white text, and light navy
  (`#a9bee0`) buttons with navy ink text on them.

The full list of colours, with what each one is for, is in [`theme.css`](theme.css).
Apps switch between light and dark on their own, following the phone or
computer's setting (`prefers-color-scheme`).

## Why each app has its own copy

Each app is deployed on its own (Vercel, GitHub Pages, the Chrome Web Store), and
only the files inside its folder get uploaded. So an app can't import a file from
this folder. Instead, each app copies the values into its own stylesheet:

| App | Where the colours live |
|---|---|
| budget-app | `style.css` (top) and the chart colours in `logic.js` |
| media-log | `app/globals.css` |
| wellbeing-app | `app/globals.css`, `app/layout.tsx`, `app/manifest.ts`, `scripts/make-icons.mjs` |
| wondered-site | `src/styles/global.css` (Tailwind's "indigo" is remapped to navy) |
| shorts-blocker | `popup/popup.css`, `blocked/blocked.css`, `scripts/make-icons.js` |

To change a colour everywhere: change it in `theme.css`, then search the repo
for the old hex code and replace it. New apps (workout-app, study-tools) start
by copying `theme.css`.

## The rules

1. Text sits on `page`, `card` or `raised`. All text colours pass the WCAG
   4.5:1 readability check on all three, in both modes.
2. Navy ink is too dark to read on black, so in dark mode the accent flips to
   light navy, and the text on a button flips to navy ink.
3. The only colours that aren't blue are `danger` (red), `warn` (amber) and
   `ok` (green). They stay because an error in red means something.
