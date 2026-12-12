# pages-site: the plain apps on GitHub Pages

`build.mjs` copies every app in `apps/` that has its own `index.html` (today:
budget-app and workout-app; puzzle-grids, go-under and threshold-plans too once
their patches are in) into `tools/pages-site/_site/`, and writes a home page
with one card per app. The `pages` workflow publishes that folder.

The Next.js and Astro apps (media-log, study-tools, wellbeing-app,
wondered-site) are skipped: they need a server or a build with its own
settings, and their plan is Vercel.

## Try it on your computer

```
node --test tools/pages-site/build.test.mjs
node tools/pages-site/build.mjs
npx serve tools/pages-site/_site
```

Then open the address `serve` prints.

## Put it online (your call, about 5 minutes)

1. Merge `marathon` into `main` (Pages only deploys from the main branch).
2. On GitHub: Settings > Pages > Build and deployment > Source: **GitHub Actions**.
3. Actions tab > **pages** > **Run workflow** (branch: main).
4. When it's green, the site is at `https://masteneee.github.io/my-apps/`.
5. For workout-app accounts: in Supabase, Authentication > URL Configuration,
   add `https://masteneee.github.io/my-apps/workout-app/` to Redirect URLs.

The repo is public, so the site is public too. To publish again after a
change, press Run workflow again.

## On your phone

Open an app's link in Chrome, tap the ⋮ menu, then **Add to home screen**.
