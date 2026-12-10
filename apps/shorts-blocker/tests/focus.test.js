import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import BlockerFocus from '../src/focus.js';

const { MAX_FOCUS_MS, REVISE_ORIGINS, cleanFocusUntil, isFocusActive, isReviseUrl } = BlockerFocus;
const NOW = Date.UTC(2026, 11, 4, 15, 0, 0);
const MIN = 60_000;

describe('cleanFocusUntil', () => {
  it('keeps a normal end time (a 25-minute pomodoro)', () => {
    expect(cleanFocusUntil(NOW + 25 * MIN, NOW)).toBe(NOW + 25 * MIN);
  });

  it('turns "stopped", junk and past times into null (no focus)', () => {
    expect(cleanFocusUntil(null, NOW)).toBeNull();
    expect(cleanFocusUntil('soon', NOW)).toBeNull();
    expect(cleanFocusUntil(NaN, NOW)).toBeNull();
    expect(cleanFocusUntil(Infinity, NOW)).toBeNull();
    expect(cleanFocusUntil(NOW - MIN, NOW)).toBeNull();
  });

  it('refuses anything longer than 3 hours (no "block everything for a week")', () => {
    expect(cleanFocusUntil(NOW + MAX_FOCUS_MS, NOW)).toBe(NOW + MAX_FOCUS_MS);
    expect(cleanFocusUntil(NOW + MAX_FOCUS_MS + 1, NOW)).toBeNull();
  });
});

describe('isFocusActive', () => {
  it('is on until the end time, then off by itself', () => {
    expect(isFocusActive(NOW + MIN, NOW)).toBe(true);
    expect(isFocusActive(NOW, NOW)).toBe(false);
    expect(isFocusActive(undefined, NOW)).toBe(false);
    expect(isFocusActive(null, NOW)).toBe(false);
  });
});

describe('isReviseUrl', () => {
  it('only trusts the exact Révise address', () => {
    expect(isReviseUrl('http://localhost:3002/concentration')).toBe(true);
    expect(isReviseUrl('http://localhost:3002.evil.com/')).toBe(false);
    expect(isReviseUrl('http://localhost:3000/')).toBe(false);
    expect(isReviseUrl('https://www.youtube.com/')).toBe(false);
    expect(isReviseUrl(undefined)).toBe(false);
  });

  it('matches the addresses in manifest.json', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
    const entry = manifest.content_scripts.find((e) => e.js.includes('sites/revise.js'));
    expect(entry.matches).toEqual(REVISE_ORIGINS.map((origin) => `${origin}/*`));
  });
});
