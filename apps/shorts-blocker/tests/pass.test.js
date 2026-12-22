import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

// Runs the REAL scripts of the TikTok page (same files, same order as
// manifest.json) with a tiny pretend page: only the few functions they call.
// Pretend time (vi.useFakeTimers) lets 10 minutes pass at once.

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const tiktok = manifest.content_scripts.find((entry) => entry.js.includes('sites/tiktok.js'));

// A pretend page element: remembers its attributes, children and click function.
function fakeElement(tag) {
  const attributes = new Set();
  const element = {
    tag,
    style: {},
    children: [],
    attachShadow: () => element, // no private bubble, so the test can look inside
    append: (...nodes) => element.children.push(...nodes),
    appendChild: (node) => { element.children.push(node); node.parent = element; },
    remove: () => { element.parent.children = element.parent.children.filter((c) => c !== element); },
    addEventListener: (type, fn) => { if (type === 'click') element.click = fn; },
    focus: () => {},
    setAttribute: (name) => attributes.add(name),
    removeAttribute: (name) => attributes.delete(name),
    hasAttribute: (name) => attributes.has(name),
    toggleAttribute: (name, on) => (on ? attributes.add(name) : attributes.delete(name)),
  };
  return element;
}

function openTikTok() {
  const html = fakeElement('html');
  const saved = {};
  const page = {
    document: { documentElement: html, createElement: fakeElement, querySelectorAll: () => [] },
    chrome: {
      runtime: { getURL: (file) => file, sendMessage: () => Promise.resolve() },
      storage: {
        sync: { get: (keys, done) => done({ blockMode: { mode: 'gentle' } }) },
        local: { get: (keys, done) => done({}) },
        onChanged: { addListener: () => {} },
      },
    },
    sessionStorage: { getItem: (key) => saved[key] ?? null, setItem: (key, value) => { saved[key] = value; } },
    MutationObserver: class { observe() {} }, // this page never changes
    requestAnimationFrame: (fn) => setTimeout(fn, 16),
    addEventListener: () => {},
    location: { href: 'https://www.tiktok.com/', replace: () => {} },
    // The pretend clock, made by vi.useFakeTimers() just before.
    Date, setTimeout, clearTimeout, setInterval, clearInterval, URL,
  };
  page.window = page;
  vm.createContext(page);
  for (const file of tiktok.js) vm.runInContext(read(file), page);

  const pause = () => html.children.find((child) => child.tag === 'shorts-blocker-pause');
  const find = (node, test) => (test(node) ? node : node.children.map((c) => find(c, test)).find(Boolean));
  return {
    pause,
    watchButton: () => find(pause(), (node) => (node.textContent || '').startsWith('Watch anyway')),
    // The same question the CSS asks, with the name read from the CSS itself.
    isHidden: () => {
      const [, on, pass] = read('sites/tiktok.css').match(/html\[([\w-]+)="on"\]:not\(\[([\w-]+)\]\) body \{/);
      return html.hasAttribute(on) && !html.hasAttribute(pass);
    },
  };
}

describe('"Watch anyway" on TikTok (gentle mode)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('shows the page at once, and hides it again when the pass ends, even if the page never changes', () => {
    const page = openTikTok();
    vi.advanceTimersByTime(11000);
    expect(page.isHidden()).toBe(true);
    expect(page.watchButton().disabled).toBe(false);

    page.watchButton().click();
    expect(page.isHidden()).toBe(false);
    expect(page.pause()).toBeUndefined();

    vi.advanceTimersByTime(9 * 60000);
    expect(page.isHidden()).toBe(false);
    vi.advanceTimersByTime(60000 + 11000); // the end, plus one 10-second check
    expect(page.isHidden()).toBe(true);
    expect(page.pause()).toBeDefined();
  });

  it('keeps the same pause screen and countdown when the 10-second check runs', () => {
    const page = openTikTok();
    vi.advanceTimersByTime(9000);
    const before = page.pause();
    expect(page.watchButton().textContent).toBe('Watch anyway in 2');
    vi.advanceTimersByTime(12000);
    expect(page.pause()).toBe(before);
    expect(page.watchButton().disabled).toBe(false);
  });
});
