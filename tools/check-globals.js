#!/usr/bin/env node
// check-globals.js: finds top-level names declared twice across the plain
// <script> files of a page.
//
// Why: plain <script> files (not type="module") all share ONE global scope.
// If charts.js and app.js both say `const SVG_NS = ...` at the top level,
// the second one is a SyntaxError and the browser skips that whole file.
// Node tests don't see this because they load one file at a time.
//
// Usage:
//   node tools/check-globals.js                         (checks every app page)
//   node tools/check-globals.js apps/budget-app/index.html [more.html ...]
//
// It is a simple line-based check: it only looks at lines that START at
// column 0. A declaration indented inside a function or IIFE is missed, which
// is fine, because those names are not global anyway.

const fs = require('fs');
const path = require('path');

const repoRoot = path.join(__dirname, '..');

// With no arguments, check every apps/*/index.html plus the extension pages.
// Next.js/Astro apps have no index.html, so the exists check skips them.
function defaultPages() {
  const appsDir = path.join(repoRoot, 'apps');
  const pages = fs.readdirSync(appsDir).map((name) => path.join(appsDir, name, 'index.html'));
  for (const page of ['popup/popup.html', 'stats/stats.html', 'blocked/blocked.html']) {
    pages.push(path.join(appsDir, 'shorts-blocker', page));
  }
  return pages.filter((file) => fs.existsSync(file));
}

// Returns the local script paths of a page, in load order.
// Skips http(s) URLs and type="module" scripts (modules have their own scope).
function localScripts(htmlFile) {
  const html = fs.readFileSync(htmlFile, 'utf8');
  const scripts = [];
  for (const match of html.matchAll(/<script\b([^>]*)>/gi)) {
    const attrs = match[1];
    const src = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    if (!src || /^(https?:)?\/\//i.test(src[1])) continue;
    if (/\btype\s*=\s*["']module["']/i.test(attrs)) continue;
    scripts.push(path.join(path.dirname(htmlFile), src[1]));
  }
  return scripts;
}

// Matches `const X`, `let X`, `class X`, `function X`, `async function X`
// (and `function* X`) only at the very start of a line.
const DECLARATION = /^(?:(const|let|class)|(?:async\s+)?(function))\s*\*?\s*([A-Za-z_$][\w$]*)/;

let errorCount = 0;
let warningCount = 0;
const args = process.argv.slice(2);
const pages = args.length > 0 ? args : defaultPages();

for (const page of pages) {
  // Label like "budget-app/index.html": the folder name plus the file name.
  const label = path.basename(path.dirname(page)) + '/' + path.basename(page);
  const seen = new Map(); // name -> { kind, where } of the first declaration

  for (const script of localScripts(page)) {
    if (!fs.existsSync(script)) {
      console.log(`${label}: WARNING ${path.basename(script)} is listed but missing`);
      warningCount++;
      continue;
    }
    const lines = fs.readFileSync(script, 'utf8').split('\n');
    lines.forEach((line, i) => {
      const match = line.match(DECLARATION);
      if (!match) return;
      const kind = match[1] || match[2]; // "const", "let", "class" or "function"
      const name = match[3];
      const where = `${path.basename(script)}:${i + 1}`;
      const first = seen.get(name);
      if (!first) {
        seen.set(name, { kind, where });
        return;
      }
      // Two functions: the later one silently replaces the first (WARNING).
      // Anything involving const/let/class breaks the page (ERROR).
      const bothFunctions = kind === 'function' && first.kind === 'function';
      const level = bothFunctions ? 'WARNING' : 'ERROR';
      if (bothFunctions) warningCount++;
      else errorCount++;
      const kinds = first.kind === kind ? kind : `${first.kind} + ${kind}`;
      console.log(`${label}: ${level} ${name} declared in ${first.where} and ${where} (${kinds})`);
    });
  }
}

if (errorCount > 0) {
  console.log(`${errorCount} error(s), ${warningCount} warning(s) in ${pages.length} pages`);
  process.exit(1);
}
if (warningCount > 0) console.log(`${warningCount} warning(s)`);
console.log(`No clashes in ${pages.length} pages`);
