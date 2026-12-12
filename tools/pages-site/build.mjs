// Builds the GitHub Pages site for the plain HTML/JS apps.
//
// Run it from the repo root:   node tools/pages-site/build.mjs
// It writes tools/pages-site/_site/ :
//   _site/index.html          a home page with one card per app
//   _site/<app>/...           a copy of each app folder
// The pages.yml workflow uploads that folder to GitHub Pages.
//
// Which apps? Any folder in apps/ that has an index.html at its top.
// Those run straight from their files, so GitHub Pages can host them as-is.
// The Next.js and Astro apps (media-log, study-tools, wellbeing-app,
// wondered-site) have no top-level index.html: they need a build step or a
// server, so they're skipped here and stay on Vercel.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Return the names of app folders that have their own index.html, A to Z.
export function findStaticApps(appsDir) {
  return fs
    .readdirSync(appsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !name.startsWith('.')) // hidden folders are never copied, so no card either
    .filter((name) => fs.existsSync(path.join(appsDir, name, 'index.html')))
    .sort();
}

// Pull the text between <title> and </title>. If there's none, use the folder name.
// A title may already be written as HTML ("Sets &amp; reps"), so turn it back
// into plain text here; homePageHtml escapes it again exactly once.
export function readTitle(html, fallback) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match
    ? match[1]
        .trim()
        .replaceAll('&lt;', '<')
        .replaceAll('&gt;', '>')
        .replaceAll('&quot;', '"')
        .replaceAll('&amp;', '&') // last, so "&amp;lt;" becomes "&lt;" and not "<"
    : '';
  return title || fallback;
}

// Make text safe to put inside HTML, so a title like "Sets & reps" can't break the page.
export function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

// Build the home page. `apps` is a list like [{ name, title, hasIcon }].
// Links are relative ("workout-app/"), so the site works at any address,
// including https://<user>.github.io/my-apps/.
export function homePageHtml(apps) {
  const cards = apps
    .map((app) => {
      const name = escapeHtml(app.name);
      const title = escapeHtml(app.title);
      // Use the app's own icon.svg when it has one, otherwise its first letter.
      const icon = app.hasIcon
        ? `<img src="${name}/icon.svg" alt="" width="48" height="48">`
        : `<span class="letter">${escapeHtml([...app.title][0].toUpperCase())}</span>`;
      return `      <li><a href="${name}/">${icon}<span>${title}</span></a></li>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>my-apps</title>
  <style>
    /* Colours from design/theme.css (the navy-ink palette). */
    :root { --bg: #ffffff; --ink: #1f2f4a; --line: #d9dee7; --soft: #5b6b85; }
    @media (prefers-color-scheme: dark) {
      :root { --bg: #0b0c0f; --ink: #ffffff; --line: #2a2f3a; --soft: #a9bee0; }
    }
    body { margin: 0; background: var(--bg); color: var(--ink);
           font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
    main { max-width: 34rem; margin: 0 auto; padding: 2rem 1rem 3rem; }
    h1 { font-size: 1.6rem; margin: 0 0 1.5rem; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: .75rem; }
    a { display: flex; align-items: center; gap: 1rem; padding: .75rem 1rem;
        border: 1px solid var(--line); border-radius: 12px;
        color: inherit; text-decoration: none; font-weight: 600; }
    a:hover, a:focus-visible { border-color: var(--ink); }
    img, .letter { width: 48px; height: 48px; border-radius: 10px; flex: none; }
    .letter { display: grid; place-items: center; background: var(--ink); color: var(--bg); font-size: 1.4rem; }
    p { color: var(--soft); font-size: .95rem; margin-top: 2rem; }
  </style>
</head>
<body>
  <main>
    <h1>my-apps</h1>
    <ul>
${cards}
    </ul>
    <p>To keep one on your phone: open it in Chrome, tap the ⋮ menu, then Add to home screen. After one visit, it opens with no internet too.</p>
  </main>
</body>
</html>
`;
}

// ---------- Offline and install (added to the copies only, never to apps/) ----------

// The file types a browser needs to run an app. Tests and notes are left out.
const WEB_FILE = /\.(html|js|css|svg|png|jpe?g|webp|ico|json|woff2?)$/i;
const TEST_FILE = /^tests?\.js$|\.test\./i; // tests.js, logic.test.js

// List an app's web files as paths relative to its folder ("data/splits.js").
export function listWebFiles(dir, prefix = '') {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const rel = prefix + entry.name;
      if (entry.isDirectory()) return listWebFiles(path.join(dir, entry.name), rel + '/');
      return WEB_FILE.test(entry.name) && !TEST_FILE.test(entry.name) ? [rel] : [];
    })
    .sort();
}

// The manifest tells Chrome the app's name, icon and that it opens full screen.
// With it, Chrome can offer "Install app" instead of a plain bookmark.
export function manifestJson(app) {
  const manifest = {
    name: app.title,
    short_name: app.title,
    start_url: './',
    scope: './',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1f2f4a',
  };
  // An SVG icon with sizes "any" can be drawn at every size the phone asks for.
  if (app.hasIcon) manifest.icons = [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }];
  return JSON.stringify(manifest, null, 2) + '\n';
}

// Each build saves its copies under a name like "my-apps-workout-app-1765500000000".
// Every app on the website shares one storage area, so a new build may only
// delete caches of the SAME app: same prefix, then only a build number.
// ("my-apps-budget-1" must not delete "my-apps-budget-app-1".)
// The service worker gets this exact function, copied in as text.
export function isOldCopy(key, current) {
  const prefix = current.slice(0, current.lastIndexOf('-') + 1);
  return key !== current && key.startsWith(prefix) && /^\d+$/.test(key.slice(prefix.length));
}

// A service worker is a small script the browser keeps running for the app,
// even with no internet. This one is "network first":
//   online  -> fetch the newest file as usual, and save a copy
//   offline -> hand back the last saved copy
//   weak signal -> after 3 seconds, use the saved copies instead of waiting
// So an update shows up the next time you're online, and the gym's dead zone
// still opens the app.
export function serviceWorkerJs(cacheName, files) {
  // "%" or "#" in a file name would break the download, so encode each part.
  const urls = ['./', ...files.map((f) => f.split('/').map(encodeURIComponent).join('/'))];
  return `// Made by tools/pages-site/build.mjs. Edit that file, not this one.
const CACHE = ${JSON.stringify(cacheName)};
const FILES = ${JSON.stringify(urls)};
${isOldCopy.toString()}

self.addEventListener('install', (event) => {
  // Save every file now, so the app opens offline even before you've used every screen.
  // cache: 'reload' skips the browser's own short-term copy and gets the newest file.
  const requests = FILES.map((url) => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Delete this app's copies from older builds.
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => isOldCopy(key, CACHE)).map((key) => caches.delete(key)))
    )
  );
});

// When the network gives no answer within 3 seconds, use saved copies first
// for the next 10 seconds, so a weak signal costs 3 seconds once, not once per file.
let slowUntil = 0;

self.addEventListener('fetch', (event) => {
  const request = event.request;
  // Leave other websites (Supabase, CDNs) and non-GET requests alone.
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  const saved = () => caches.match(request, { ignoreSearch: true });
  let saving = Promise.resolve();
  const network = fetch(request, { cache: 'no-cache' }).then((response) => {
    if (response.ok) {
      // Save a copy for next time. If saving fails (phone storage full), carry on.
      const copy = response.clone();
      saving = caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
    }
    return response;
  });
  // Keep the worker awake until that copy is saved, even if the page already
  // got the saved one. (waitUntil must be called right here, not later.)
  event.waitUntil(network.then(() => saving, () => {}));

  // 0 ms means "saved copy first": we're inside a weak-signal window.
  const wait = Date.now() < slowUntil ? 0 : 3000;
  const timer = new Promise((resolve) => setTimeout(resolve, wait));

  event.respondWith(
    Promise.race([network, timer])
      .then(async (response) => {
        if (response) return response; // the network answered in time
        // Start a window only after a real 3-second wait, so the network gets
        // tested again once the 10 seconds are up.
        if (wait > 0) slowUntil = Date.now() + 10000;
        // Too slow: the saved copy, or keep waiting for the network if there is none.
        return (await saved()) || network;
      })
      // No internet at all: the saved copy, or the browser's normal "offline" error.
      .catch(async () => (await saved()) || Response.error())
  );
});
`;
}

// The few lines that start the service worker. They live in their own file
// because the apps' security rules (Content-Security-Policy) block scripts
// written inside the HTML.
export const REGISTER_JS = `// Made by tools/pages-site/build.mjs: starts sw.js so the app works offline.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
`;

// Add the manifest link and the worker's starter script to a copied index.html,
// both just before </head> ("defer" runs the script once the page has loaded).
// An app that already has its own manifest, or has no </head>, is left as it is.
export function addOfflineTags(html) {
  if (/rel=["']?manifest/i.test(html) || !/<\/head>/i.test(html)) return html;
  const tags =
    '  <link rel="manifest" href="manifest.webmanifest">\n' +
    '  <script src="sw-register.js" defer></script>\n';
  return html.replace(/<\/head>/i, (end) => tags + end); // keeps </head> as it was written
}

// Copy every app and write the home page. Returns the list of apps it published.
// `version` names this build's offline copies; a new build replaces the old ones.
export function buildSite(appsDir, outDir, version = String(Date.now())) {
  fs.rmSync(outDir, { recursive: true, force: true }); // start clean every time
  fs.mkdirSync(outDir, { recursive: true });

  const apps = findStaticApps(appsDir).map((name) => {
    const from = path.join(appsDir, name);
    fs.cpSync(from, path.join(outDir, name), {
      recursive: true,
      // Skip installed packages and hidden files: the browser never needs them.
      filter: (src) => {
        const base = path.basename(src);
        return base !== 'node_modules' && !base.startsWith('.');
      },
    });
    const html = fs.readFileSync(path.join(from, 'index.html'), 'utf8');
    const app = {
      name,
      title: readTitle(html, name),
      hasIcon: fs.existsSync(path.join(from, 'icon.svg')),
    };

    // Make the copy installable and usable offline (unless it has its own manifest).
    const to = path.join(outDir, name);
    const tagged = addOfflineTags(html);
    if (tagged !== html) {
      fs.writeFileSync(path.join(to, 'index.html'), tagged);
      fs.writeFileSync(path.join(to, 'manifest.webmanifest'), manifestJson(app));
      fs.writeFileSync(path.join(to, 'sw-register.js'), REGISTER_JS);
      fs.writeFileSync(path.join(to, 'sw.js'), serviceWorkerJs(`my-apps-${name}-${version}`, listWebFiles(to)));
    }
    return app;
  });

  fs.writeFileSync(path.join(outDir, 'index.html'), homePageHtml(apps));
  return apps;
}

// Only build when this file is run directly (the tests import it without building).
// realpathSync turns a shortcut-style path (symlink) into the real one, so the
// comparison still matches when the repo is opened through one.
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const appsDir = path.join(here, '..', '..', 'apps');
  const outDir = path.join(here, '_site');
  const apps = buildSite(appsDir, outDir);
  console.log(`Built ${outDir} with ${apps.length} apps: ${apps.map((a) => a.name).join(', ')}`);
}
