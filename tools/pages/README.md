# tools/pages

Builds the GitHub Pages site: a front page plus the three plain HTML/JS apps
(budget-app, workout-app, car-check). The Next.js apps and the Astro site need
Vercel instead (see SETUP-NEEDED.md).

- `build.sh` runs each app's tests, copies the apps into `_site/` without notes,
  tests or SQL files, and adds `index.html` (the front page).
- `.github/workflows/pages.yml` runs `build.sh` on every push to main that touches
  those apps, then publishes `_site/` to Pages.

Try it locally: `bash tools/pages/build.sh`, then open `_site/index.html`.
`_site/` is in .gitignore, so the build output is never committed.

Why GitHub Pages: the repo is public, so Pages is free, and these apps need no
server: every file is static and the data lives in the visitor's browser.
