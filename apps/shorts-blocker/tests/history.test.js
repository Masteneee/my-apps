import { describe, it, expect } from 'vitest';
import BlockerHistory from '../src/history.js';

const { siteFromUrl, cleanHistory, addToHistory, lastDays, summary, hourRange, dayBefore } = BlockerHistory;

describe('siteFromUrl', () => {
  it('finds the site from the host, including subdomains', () => {
    expect(siteFromUrl('https://www.youtube.com/shorts/abc')).toBe('youtube');
    expect(siteFromUrl('https://m.youtube.com/')).toBe('youtube');
    expect(siteFromUrl('https://www.tiktok.com/@x')).toBe('tiktok');
  });
  it('refuses look-alikes and junk', () => {
    expect(siteFromUrl('https://notyoutube.com/')).toBeNull();
    expect(siteFromUrl('https://youtube.com.evil.example/')).toBeNull();
    expect(siteFromUrl('not a url')).toBeNull();
    expect(siteFromUrl(undefined)).toBeNull();
  });
});

describe('dayBefore', () => {
  it('goes back across month and year ends', () => {
    expect(dayBefore('2026-03-01', 1)).toBe('2026-02-28');
    expect(dayBefore('2026-01-01', 1)).toBe('2025-12-31');
    expect(dayBefore('2026-03-09', 1)).toBe('2026-03-08'); // a daylight-saving weekend
  });
});

describe('addToHistory', () => {
  it('adds to the day, the site and the hour, without changing the old object', () => {
    const before = { '2026-12-11': { sites: { youtube: 2 }, hours: { 22: 2 } } };
    const after = addToHistory(before, 'youtube', 3, '2026-12-11', 22);
    expect(after['2026-12-11']).toEqual({ sites: { youtube: 5 }, hours: { 22: 5 } });
    expect(before['2026-12-11'].sites.youtube).toBe(2);
  });
  it('drops days older than 60 days', () => {
    const after = addToHistory({ '2026-10-01': { sites: { youtube: 1 }, hours: {} } }, 'tiktok', 1, '2026-12-11', 9);
    expect(Object.keys(after)).toEqual(['2026-12-11']);
  });
  it('ignores a bad amount or unknown site', () => {
    expect(addToHistory({}, 'youtube', -1, '2026-12-11', 1)).toEqual({});
    expect(addToHistory({}, null, 2, '2026-12-11', 1)).toEqual({});
  });
});

describe('cleanHistory', () => {
  it('throws away broken days and counts', () => {
    const dirty = { 'yesterday': {}, '2026-12-11': { sites: { youtube: 'lots', tiktok: 2 }, hours: { 25: 1, 3: 2 } } };
    expect(cleanHistory(dirty)).toEqual({ '2026-12-11': { sites: { tiktok: 2 }, hours: { 3: 2 } } });
    expect(cleanHistory('nope')).toEqual({});
  });
});

describe('lastDays and summary', () => {
  const history = {
    '2026-12-09': { sites: { youtube: 4 }, hours: { 22: 4 } },
    '2026-12-11': { sites: { youtube: 1, instagram: 2 }, hours: { 8: 3 } },
    '2026-11-01': { sites: { tiktok: 9 }, hours: { 1: 9 } }, // outside a 7-day window
  };
  it('lists every day, oldest first, with zeros for quiet days', () => {
    expect(lastDays(history, '2026-12-11', 3)).toEqual([
      { day: '2026-12-09', total: 4 },
      { day: '2026-12-10', total: 0 },
      { day: '2026-12-11', total: 3 },
    ]);
  });
  it('sums sites and finds the busiest hour in the window', () => {
    expect(summary(history, '2026-12-11', 7)).toEqual({
      total: 7,
      sites: [{ id: 'youtube', count: 5 }, { id: 'instagram', count: 2 }],
      busiestHour: 22,
    });
    expect(summary({}, '2026-12-11', 7)).toEqual({ total: 0, sites: [], busiestHour: null });
  });
  it('words an hour as a range', () => {
    expect(hourRange(22)).toBe('10 PM to 11 PM');
    expect(hourRange(0)).toBe('12 AM to 1 AM');
    expect(hourRange(11)).toBe('11 AM to 12 PM');
    expect(hourRange(23)).toBe('11 PM to 12 AM');
  });
});
