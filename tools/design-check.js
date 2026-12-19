// tools/design-check.js: checks the shared craft rules from design/README.md
// on every app, so a future colour change can't quietly break them.
//
// Run it from the repo root:   node tools/design-check.js
// It prints one line per problem and exits with 1 if there is any (that's
// what makes the GitHub check go red). No npm packages: plain Node.
//
// What it checks, per app:
//   1. Contrast: every TEXT colour token (ink, muted, accent...) on every
//      SURFACE token (page, card, raised...) is at least 4.5:1, in light AND
//      dark mode. Category colours (wondered-site) only need 3:1: they are
//      shapes next to a label, not text.
//   2. Reduced motion: the stylesheet mentions prefers-reduced-motion.
//   3. Focus: the stylesheet has a :focus-visible rule.
//
// It only reads plain hex colours (#1f2f4a) written as CSS variables. A token
// written another way is skipped, not failed.

const fs = require('fs');
const path = require('path');

// Where each app keeps its colour tokens. Some apps split their CSS over a
// few files: the motion/focus checks look at all of them together.
const APPS = {
  'budget-app': ['style.css'],
  'workout-app': ['style.css'],
  'puzzle-grids': ['style.css'],
  'go-under': ['style.css'],
  'threshold-plans': ['style.css'],
  'shorts-blocker': ['popup/popup.css', 'blocked/blocked.css'],
  'media-log': ['app/globals.css'],
  'study-tools': ['app/globals.css'],
  'wellbeing-app': ['app/globals.css'],
  'wondered-site': ['src/styles/global.css'],
};

// Token names that hold text colours, and the surfaces text sits on.
const TEXT = ['ink', 'text', 'muted', 'accent', 'danger', 'warn', 'ok', 'money-in', 'title', 'pen', 'green'];
const SURFACES = ['page', 'background', 'card', 'paper', 'cell', 'field', 'raised', 'accent-soft'];

// Some pairs never meet on screen, so they are allowed to fail.
// Format: 'app:file:text-token:surface-token', with a reason next to each.
const NEVER_TOGETHER = new Set([
  // threshold-plans' accent is a button fill and focus ring, never text on the ticket.
  'threshold-plans:style.css:accent:paper',
]);

// ---------- Contrast maths (WCAG 2) ----------

// How bright a colour looks, from 0 (black) to 1 (white). Screens store
// colours "gamma encoded", so each channel is first turned back into light.
function luminance(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const linear = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

// The contrast ratio: 1 (same colour) to 21 (black on white).
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// ---------- Reading the tokens ----------

// All "--name: #hex" pairs in a piece of CSS.
function tokens(css) {
  const found = {};
  for (const m of css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?)\b/g)) {
    found[m[1]] = m[2];
  }
  return found;
}

// Splits a stylesheet into its light values and its dark values. Dark mode
// is written either as @media (prefers-color-scheme: dark) { :root { ... } }
// or as html.dark { ... } (wondered-site's toggle). Light = everything before.
function lightAndDark(css) {
  const match = css.match(/prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{|html\.dark\s*\{/);
  if (!match) return { light: tokens(css), dark: null };
  const light = tokens(css.slice(0, match.index));
  // The match ends with the "{" that opens the dark block; it closes at the
  // next "}" (token blocks have no nested braces).
  const open = match.index + match[0].length - 1;
  const close = css.indexOf('}', open);
  return { light, dark: { ...light, ...tokens(css.slice(open, close)) } };
}

// ---------- The checks ----------

const problems = [];
const root = path.join(__dirname, '..', 'apps');

for (const [app, files] of Object.entries(APPS)) {
  let allCss = '';
  for (const file of files) {
    const full = path.join(root, app, file);
    if (!fs.existsSync(full)) {
      problems.push(`${app}: ${file} not found (update APPS in tools/design-check.js)`);
      continue;
    }
    const css = fs.readFileSync(full, 'utf8');
    allCss += css;
    const modes = lightAndDark(css);
    for (const [mode, t] of Object.entries(modes)) {
      if (!t) continue;
      for (const name of Object.keys(t)) {
        const isCategory = name.startsWith('cat-');
        if (!TEXT.includes(name) && !isCategory) continue;
        for (const surface of SURFACES) {
          if (!(surface in t) || surface === name) continue;
          if (NEVER_TOGETHER.has(`${app}:${file}:${name}:${surface}`)) continue;
          const ratio = contrast(t[name], t[surface]);
          const needed = isCategory ? 3 : 4.5;
          if (ratio < needed) {
            problems.push(`${app}/${file} [${mode}] --${name} ${t[name]} on --${surface} ${t[surface]}: ${ratio.toFixed(2)}:1, needs ${needed}:1`);
          }
        }
      }
    }
  }
  if (!allCss.includes('prefers-reduced-motion')) problems.push(`${app}: no prefers-reduced-motion rule`);
  if (!allCss.includes(':focus-visible')) problems.push(`${app}: no :focus-visible rule`);
}

if (problems.length) {
  console.log(problems.join('\n'));
  console.log(`\n${problems.length} problem(s). See design/README.md for the rules.`);
  process.exit(1);
}
console.log(`Design check passed for ${Object.keys(APPS).length} apps.`);
