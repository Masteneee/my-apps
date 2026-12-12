// Tests for build.mjs. Run from the repo root: node --test tools/pages-site/build.test.mjs
// They build a tiny fake apps/ folder in a temp directory, so the real apps aren't touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findStaticApps, readTitle, escapeHtml, homePageHtml, buildSite } from './build.mjs';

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
