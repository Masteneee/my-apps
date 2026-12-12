// Tests for build.mjs. Run from the repo root: node --test tools/pages-site/build.test.mjs
// They build a tiny fake apps/ folder in a temp directory, so the real apps aren't touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  findStaticApps, readTitle, escapeHtml, homePageHtml, buildSite,
  listWebFiles, manifestJson, serviceWorkerJs, addOfflineTags, isOldCopy,
} from './build.mjs';

// Make a fake repo: two plain apps (one with an icon), one Next.js-style app
// and one hidden folder. The temp folder is deleted when the tests finish.
function makeFakeApps() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-site-'));
  test.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const apps = path.join(root, 'apps');
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(apps, file)), { recursive: true });
    fs.writeFileSync(path.join(apps, file), text);
  };
  write('zeta-app/index.html', '<title>Zeta</title>');
  write('alpha-app/index.html', '<html><head><title>\n  Alpha & Co\n</title></head></html>');
  write('alpha-app/icon.svg', '<svg/>');
  write('alpha-app/data/list.js', 'const list = [];');
  write('alpha-app/node_modules/big/index.js', 'junk');
  write('alpha-app/.env.local', 'SECRET=1');
  write('next-app/app/page.tsx', 'export default function Page() {}');
  write('.hidden-app/index.html', '<title>Hidden</title>');
  return { root, apps, out: path.join(root, '_site') };
}

test('findStaticApps keeps only visible folders with an index.html, sorted', () => {
  const { apps } = makeFakeApps();
  assert.deepEqual(findStaticApps(apps), ['alpha-app', 'zeta-app']);
});

test('readTitle trims the title and falls back to the folder name', () => {
  assert.equal(readTitle('<title> Gym log </title>', 'x'), 'Gym log');
  assert.equal(readTitle('<p>no title here</p>', 'workout-app'), 'workout-app');
  assert.equal(readTitle('<title></title>', 'budget-app'), 'budget-app');
});

test('a title already written as HTML is escaped only once on the home page', () => {
  const title = readTitle('<title>Sets &amp; reps</title>', 'x');
  assert.equal(title, 'Sets & reps');
  const html = homePageHtml([{ name: 'a', title, hasIcon: true }]);
  assert.match(html, /<span>Sets &amp; reps<\/span>/);
});

test('escapeHtml stops a title from breaking the page', () => {
  assert.equal(escapeHtml('<b>"Sets" & reps</b>'), '&lt;b&gt;&quot;Sets&quot; &amp; reps&lt;/b&gt;');
});

test('homePageHtml links each app with a relative link, icon or letter', () => {
  const html = homePageHtml([
    { name: 'alpha-app', title: 'Alpha', hasIcon: true },
    { name: 'zeta-app', title: 'zeta', hasIcon: false },
  ]);
  assert.match(html, /<a href="alpha-app\/"><img src="alpha-app\/icon.svg"/);
  assert.match(html, /<a href="zeta-app\/"><span class="letter">Z<\/span>/);
  assert.doesNotMatch(html, /href="\//); // no links starting at the domain root
});

test('buildSite copies the plain apps, skips the rest, and writes the home page', () => {
  const { apps, out } = makeFakeApps();
  const built = buildSite(apps, out);

  assert.deepEqual(built.map((a) => a.name), ['alpha-app', 'zeta-app']);
  assert.equal(built[0].title, 'Alpha & Co');
  assert.ok(fs.existsSync(path.join(out, 'index.html')));
  assert.ok(fs.existsSync(path.join(out, 'alpha-app', 'data', 'list.js')), 'sub-folders are copied');
  assert.ok(!fs.existsSync(path.join(out, 'alpha-app', 'node_modules')), 'node_modules is skipped');
  assert.ok(!fs.existsSync(path.join(out, 'alpha-app', '.env.local')), 'hidden files are skipped');
  assert.ok(!fs.existsSync(path.join(out, 'next-app')), 'apps without index.html are skipped');
  assert.match(fs.readFileSync(path.join(out, 'index.html'), 'utf8'), /Alpha &amp; Co/);
});

test('buildSite starts clean, so a removed app disappears from the site', () => {
  const { apps, out } = makeFakeApps();
  buildSite(apps, out);
  fs.rmSync(path.join(apps, 'zeta-app'), { recursive: true });
  buildSite(apps, out);
  assert.ok(!fs.existsSync(path.join(out, 'zeta-app')));
});

// ---------- Offline and install ----------

test('listWebFiles keeps the files a browser needs and leaves out tests and notes', () => {
  const { apps } = makeFakeApps();
  fs.writeFileSync(path.join(apps, 'alpha-app', 'tests.js'), '');
  fs.writeFileSync(path.join(apps, 'alpha-app', 'PLAN.md'), '');
  fs.writeFileSync(path.join(apps, 'alpha-app', 'logic.test.js'), '');
  fs.writeFileSync(path.join(apps, 'alpha-app', 'latest.js'), '');
  assert.deepEqual(listWebFiles(path.join(apps, 'zeta-app')), ['index.html']);
  const alpha = listWebFiles(path.join(apps, 'alpha-app'));
  assert.ok(alpha.includes('data/list.js'), 'files in sub-folders keep their folder');
  assert.ok(!alpha.includes('tests.js') && !alpha.includes('logic.test.js') && !alpha.includes('PLAN.md'));
  assert.ok(alpha.includes('latest.js'), 'a name that merely contains "test" is kept');
});

test('manifestJson names the app and adds the icon only when there is one', () => {
  const withIcon = JSON.parse(manifestJson({ title: 'Rep Book', hasIcon: true }));
  assert.equal(withIcon.name, 'Rep Book');
  assert.equal(withIcon.start_url, './'); // relative, so it works under /my-apps/<app>/
  assert.equal(withIcon.display, 'standalone');
  assert.equal(withIcon.icons[0].src, 'icon.svg');
  assert.equal(JSON.parse(manifestJson({ title: 'X', hasIcon: false })).icons, undefined);
});

test('serviceWorkerJs is valid JavaScript that lists the page and its files', () => {
  const js = serviceWorkerJs('my-apps-rep-1', ['app.js', 'data/50% off.js']);
  new Function(js); // throws if the generated code has a syntax error
  assert.match(js, /const FILES = \["\.\/","app\.js","data\/50%25%20off\.js"\];/, 'odd names are encoded');
  assert.match(js, /\/\^\\d\+\$\//, 'the build-number check keeps its backslash');
});

test('isOldCopy deletes only older builds of the same app', () => {
  const current = 'my-apps-budget-app-200';
  assert.equal(isOldCopy('my-apps-budget-app-100', current), true);
  assert.equal(isOldCopy(current, current), false, 'never the one in use');
  assert.equal(isOldCopy('my-apps-budget-app-x-100', current), false, 'another app whose name starts the same');
  assert.equal(isOldCopy('my-apps-budget-100', 'my-apps-budget-200'), true);
  assert.equal(isOldCopy('my-apps-budget-app-100', 'my-apps-budget-200'), false, 'budget must not delete budget-app');
  assert.equal(isOldCopy('someone-else-1', current), false);
});

test('addOfflineTags adds the manifest and the worker once, and respects an own manifest', () => {
  const html = '<html><HEAD><title>A</title></HEAD><body><p>hi</p></body></html>';
  const tagged = addOfflineTags(html);
  assert.match(tagged, /<link rel="manifest" href="manifest.webmanifest">\n/);
  // An outside file, not inline code, because the apps' CSP blocks inline scripts.
  assert.match(tagged, /<script src="sw-register.js" defer><\/script>\n<\/HEAD>/);
  assert.equal(addOfflineTags(tagged), tagged, 'running it twice changes nothing');
  const own = '<head><link rel="manifest" href="my.json"></head><body></body>';
  assert.equal(addOfflineTags(own), own);
  assert.equal(addOfflineTags('<title>no head end</title>'), '<title>no head end</title>');
});

test('buildSite writes the manifest and worker into the copies, never into apps/', () => {
  const { apps, out } = makeFakeApps();
  fs.writeFileSync(path.join(apps, 'zeta-app', 'index.html'), '<head><title>Zeta</title></head><body></body>');
  buildSite(apps, out, '42');
  const sw = fs.readFileSync(path.join(out, 'zeta-app', 'sw.js'), 'utf8');
  assert.match(sw, /const CACHE = "my-apps-zeta-app-42";/);
  assert.ok(fs.existsSync(path.join(out, 'zeta-app', 'manifest.webmanifest')));
  assert.ok(fs.existsSync(path.join(out, 'zeta-app', 'sw-register.js')));
  // The worker saves exactly the page and the web files of the copy (not sw.js itself).
  assert.match(sw, /const FILES = \["\.\/","index\.html","sw-register\.js"\];/);
  assert.match(fs.readFileSync(path.join(out, 'zeta-app', 'index.html'), 'utf8'), /rel="manifest"/);
  assert.ok(!fs.existsSync(path.join(apps, 'zeta-app', 'sw.js')), 'the source app is untouched');
  assert.doesNotMatch(fs.readFileSync(path.join(apps, 'zeta-app', 'index.html'), 'utf8'), /manifest/);
});
