// Bug hunt 4: fuzzing (Dec 2026). "Fuzzing" = throwing thousands of strange
// inputs at a function (random addresses, junk saved data...) to find the
// ones that break it. The "bug:" tests are the smallest inputs that broke
// something; each failed before its fix. The "fuzz:" tests use a SEEDED random
// generator (mulberry32), so they throw the same inputs every run.
import { describe, it, expect } from 'vitest';
import ShortsUrl from '../src/url-logic.js';
import BlockerHistory from '../src/history.js';
import BlockerCounter from '../src/counter.js';
import BlockerMode from '../src/mode.js';

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rand, list) => list[Math.floor(rand() * list.length)];

describe('bug hunt 4: fuzzing (Dec 2026)', () => {
  it('bug: a saved site named "constructor" or "toString" no longer turns the stats total into text', () => {
    // Every plain {} "inherits" a few built-in names, like constructor and
    // toString. (sites["toString"] || 0) found the built-in function, and
    // function + 3 glued them together as TEXT: the total became
    // "0function toString() { [native code] }3".
    const stored = { '2026-12-19': { sites: { toString: 3, youtube: 2 }, hours: { 22: 5 } } };
    const result = BlockerHistory.summary(stored, '2026-12-19', 30);
    expect(result.total).toBe(5);
    expect(result.sites).toEqual([
      { id: 'toString', count: 3 },
      { id: 'youtube', count: 2 },
    ]);
  });

  it('bug: schedule times saved as a list (["08:00"]) are replaced by the defaults', () => {
    // minutesOf(["08:00"]) turned the list into the text "08:00" and said yes,
    // so the "clean" setting kept a list. Two lists are never ===, so the popup
    // said "gentle after 8:00 AM" for a schedule that is strict all day.
    const setting = BlockerMode.cleanMode({ mode: 'schedule', strictFrom: ['08:00'], strictTo: ['08:00'] });
    expect(setting).toEqual({ mode: 'schedule', strictFrom: '08:00', strictTo: '21:00' });
    expect(BlockerMode.minutesOf(['08:00'])).toBeNull();
    expect(BlockerMode.minutesOf('08:00')).toBe(480);
  });

  it('bug: a saved count too big to be real (1e308) is dropped instead of making the total Infinity', () => {
    const stored = { '2026-12-18': { sites: { youtube: 1e308 }, hours: {} }, '2026-12-19': { sites: { youtube: 1e308, tiktok: 2 }, hours: { 3: 1e308 } } };
    const result = BlockerHistory.summary(stored, '2026-12-19', 30);
    expect(result.total).toBe(2);
    expect(result.busiestHour).toBeNull();
  });

  it('fuzz: random addresses never crash, and every answer is a real Short, Reel or redirect', () => {
    const rand = seeded(1);
    const starts = [
      'https://www.youtube.com/shorts/', 'https://m.youtube.com/shorts/', '/shorts/', 'https://youtube.com.evil.com/shorts/',
      'https://www.instagram.com/reel/', 'https://www.instagram.com/x/reel/', 'https://www.facebook.com/reel/',
      'https://www.snapchat.com/spotlight/', 'javascript:', 'http://[::1]/', '//www.youtube.com/shorts/', '',
    ];
    const ends = ['dQw4w9WgXcQ', 'dQw4w9WgXcQ/', 'abc', '😀', '%2F', '?x=1', '#a', '/extra', ' ', '\u0000', '..', 'a'.repeat(200)];
    for (let i = 0; i < 3000; i++) {
      const url = pick(rand, starts) + pick(rand, ends) + (rand() < 0.3 ? pick(rand, ends) : '');
      const id = ShortsUrl.getShortsId(url);
      if (id !== null) {
        expect(id).toMatch(/^[\w-]{11}$/);
        expect(new URL(ShortsUrl.shortsToWatchUrl(url)).searchParams.get('v')).toBe(id);
      }
      const redirect = ShortsUrl.instagramRedirectUrl(url);
      if (redirect !== null) expect(redirect).toMatch(/^https:\/\/www\.instagram\.com\/(p\/[\w-]+\/)?$/);
      expect(typeof ShortsUrl.isFacebookReelUrl(url)).toBe('boolean');
      expect(typeof ShortsUrl.isSnapchatSpotlightUrl(url)).toBe('boolean');
    }
    for (const junk of [null, undefined, 42, {}, []]) expect(ShortsUrl.getShortsId(junk)).toBeNull();
  });

  it('fuzz: junk saved data always gives numbers on the stats page and in the popup', () => {
    const rand = seeded(2);
    const atoms = [null, 0, -1, 3, 1.5, NaN, 1e308, '', '5', true, [], {}, 'toString', 'constructor', '__proto__'];
    const anything = (depth) => {
      if (depth > 2 || rand() < 0.4) return pick(rand, atoms);
      const obj = {};
      const keys = ['2026-12-19', '2026-12-01', 'sites', 'hours', 'youtube', 'toString', 'constructor', '22', 'day', 'today', 'allTime', 'mode', 'strictFrom', 'strictTo'];
      for (let i = 0; i < 4; i++) obj[pick(rand, keys)] = anything(depth + 1);
      return obj;
    };
    for (let i = 0; i < 2000; i++) {
      const stored = anything(0);
      const result = BlockerHistory.summary(stored, '2026-12-19', 30);
      expect(Number.isFinite(result.total)).toBe(true);
      for (const site of result.sites) expect(typeof site.count).toBe('number');
      for (const day of BlockerHistory.lastDays(stored, '2026-12-19', 30)) expect(Number.isFinite(day.total)).toBe(true);
      const counts = BlockerCounter.addBlocked(stored, 1, '2026-12-19');
      expect(Number.isInteger(counts.today) && Number.isInteger(counts.allTime)).toBe(true);
      const setting = BlockerMode.cleanMode(stored);
      expect(BlockerMode.minutesOf(setting.strictFrom)).not.toBeNull();
      expect(BlockerMode.minutesOf(setting.strictTo)).not.toBeNull();
    }
  });
});
