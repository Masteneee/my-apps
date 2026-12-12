# pages-site: the plain apps on GitHub Pages

`build.mjs` copies every app in `apps/` that has its own `index.html` (today:
budget-app and workout-app; puzzle-grids, go-under and threshold-plans too once
their patches are in) into `tools/pages-site/_site/`, and writes a home page
with one card per app. The `pages` workflow publishes that folder.

The Next.js and Astro apps (media-log, study-tools, wellbeing-app,
wondered-site) are skipped: they need a server or a build with its own
settings, and their plan is Vercel. shorts-blocker is a Chrome extension, so
it's skipped too.

Each copy also gets three small files so it can be installed and opened with
no internet: `manifest.webmanifest` (name, icon, full screen), `sw.js` (the
service worker that keeps a copy of every file) and `sw-register.js` (starts
it). They're added to the copies only; nothing in `apps/` changes. An app that
already has its own manifest is left as it is.

Each app folder is copied whole, notes and tests included. The repo is public,
so that shows nothing new.

## Try it on your computer

```
node --test tools/pages-site/build.test.mjs
node tools/pages-site/build.mjs
npx serve tools/pages-site/_site
```

Then open the address `serve` prints.

## Put it online (your call, about 5 minutes)

1. Merge `marathon` into `main`. Two reasons: the **Run workflow** button only
   shows once the workflow file is on main, and GitHub only lets main deploy
   to Pages.
2. On GitHub: Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. Actions tab > **pages** > **Run workflow** (branch: main).
4. When it's green, the site is at `https://masteneee.github.io/my-apps/`.

The repo is public, so the site is public too. To publish again after a
change, press Run workflow again.

## On your phone

Open an app's link in Chrome. Chrome may offer **Install app** on its own;
if not, tap the ⋮ menu, then **Add to home screen** (or **Install app**).
After one visit online, the app opens offline too. A new version shows up
the next time you open it with internet.
