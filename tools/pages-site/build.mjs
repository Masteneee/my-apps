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
    <p>To keep one on your phone: open it in Chrome, tap the ⋮ menu, then Add to home screen.</p>
  </main>
</body>
</html>
`;
}

// Copy every app and write the home page. Returns the list of apps it published.
export function buildSite(appsDir, outDir) {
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
    return {
      name,
      title: readTitle(html, name),
      hasIcon: fs.existsSync(path.join(from, 'icon.svg')),
    };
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
