import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import BlockerCounter from '../src/counter.js';
import BlockerHistory from '../src/history.js';

// Bug hunt 3 (Dec 2026): data and time. A full 60-day history, a browser
// left open for days, and the stats page / popup left open across midnight.

const { localDayKey, countsForDay, addBlocked } = BlockerCounter;
const { addToHistory, cleanHistory, lastDays, summary, dayBefore } = BlockerHistory;
const SITE_IDS = ['youtube', 'instagram', 'tiktok', 'facebook', 'snapchat'];

// chrome.storage.local gives an extension 10 MB (QUOTA_BYTES) without the
// "unlimitedStorage" permission, which this extension doesn't ask for.
const LOCAL_QUOTA_BYTES = 10 * 1024 * 1024;

/** A history where every site was blocked at every hour of each of the last `n` days. */
function fullHistory(today, n) {
  let history = {};
  for (let i = n - 1; i >= 0; i--) {
    for (const site of SITE_IDS) for (let hour = 0; hour < 24; hour++) {
      history = addToHistory(history, site, 999, dayBefore(today, i), hour);
    }
  }
  return history;
}

describe('bug hunt 3: the 60-day history at its biggest', () => {
  it('measured: 60 full days (every site, every hour) is tiny next to the storage limit', () => {
    const history = fullHistory('2026-12-19', 60);
    expect(Object.keys(history)).toHaveLength(60);
    const bytes = JSON.stringify(history).length;
    expect(bytes).toBeLessThan(30_000); // about 21 KB, less than 1 % of the 10 MB
    expect(bytes).toBeLessThan(LOCAL_QUOTA_BYTES / 100);
  });

  it('a year of blocking every day never keeps more than 60 days', () => {
    let history = {};
    for (let i = 364; i >= 0; i--) history = addToHistory(history, 'youtube', 3, dayBefore('2026-12-19', i), 21);
    const days = Object.keys(history).sort();
    expect(days).toHaveLength(60);
    expect(days[0]).toBe(dayBefore('2026-12-19', 59));
    expect(days.at(-1)).toBe('2026-12-19');
  });

  it('a block on a full history stays quick (it is cleaned on every save)', () => {
    const history = fullHistory('2026-12-19', 60);
    const start = performance.now();
    for (let i = 0; i < 1000; i++) addToHistory(history, 'tiktok', 1, '2026-12-19', 22);
    // Measured: well under 1 ms per block. A busy scroll reports a few blocks a second.
    expect((performance.now() - start) / 1000).toBeLessThan(5);
  });

  it('the 30-day stats add up the same way the days do', () => {
    const history = fullHistory('2026-12-19', 60);
    const days = lastDays(history, '2026-12-19', 30);
    const sum = summary(history, '2026-12-19', 30);
    expect(days.reduce((a, d) => a + d.total, 0)).toBe(sum.total);
    expect(sum.total).toBe(30 * 5 * 24 * 999);
  });

  it('a history saved by an older version (no "hours" part) still loads', () => {
    const old = { '2026-12-01': { sites: { youtube: 4 } } };
    expect(cleanHistory(old)).toEqual({ '2026-12-01': { sites: { youtube: 4 }, hours: {} } });
    expect(summary(old, '2026-12-19', 30)).toEqual({ total: 4, sites: [{ id: 'youtube', count: 4 }], busiestHour: null });
  });
});

describe('bug hunt 3: the browser left open for days', () => {
  const realTz = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'America/Toronto';
  });
  afterAll(() => {
    if (realTz === undefined) delete process.env.TZ;
    else process.env.TZ = realTz;
  });

  it('the counter rolls over each midnight, including the night the clocks go back', () => {
    // Blocks at 23:00 and 01:00 local time, from Oct 31 to Nov 2, 2026 (Nov 1: clocks go back).
    const times = ['2026-11-01T03:00:00Z', '2026-11-01T05:00:00Z', '2026-11-02T04:00:00Z', '2026-11-02T06:00:00Z', '2026-11-03T04:00:00Z'];
    let counts;
    const seen = [];
    for (const iso of times) {
      const day = localDayKey(new Date(iso));
      counts = addBlocked(counts, 1, day);
      seen.push([day, counts.today]);
    }
    expect(seen).toEqual([
      ['2026-10-31', 1], // 11 PM
      ['2026-11-01', 1], // 1 AM: a new day
      ['2026-11-01', 2], // 11 PM (EST now)
      ['2026-11-02', 1], // 1 AM
      ['2026-11-02', 2], // 11 PM
    ]);
    expect(counts.allTime).toBe(5);
  });

  it('evidence: what an open popup drew on Dec 18 is wrong on Dec 19', () => {
    const saved = addBlocked(undefined, 7, '2026-12-18');
    // Drawn at 23:50 on Dec 18: "7 today". Before the fix, the popup only
    // redrew when something new got blocked, so after midnight it still said 7.
    expect(countsForDay(saved, '2026-12-18').today).toBe(7);
    // What it should say on Dec 19 (the popup now redraws every second):
    expect(countsForDay(saved, '2026-12-19')).toEqual({ day: '2026-12-19', today: 0, allTime: 7 });
  });

  it('evidence: the stats page drawn on Dec 18 has Dec 18 as its "today" column', () => {
    const history = addToHistory({}, 'youtube', 7, '2026-12-18', 23);
    expect(lastDays(history, '2026-12-18', 30).at(-1)).toEqual({ day: '2026-12-18', total: 7 });
    // On Dec 19 the last column must be Dec 19, with nothing yet.
    expect(lastDays(history, '2026-12-19', 30).at(-1)).toEqual({ day: '2026-12-19', total: 0 });
  });

  it('the popup and the stats page both check the day again on a timer (the fix)', () => {
    const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    // The popup's once-a-second timer redraws the saved counts.
    expect(read('popup/popup.js')).toMatch(/setInterval\([\s\S]*showCounts\(lastCounts\)[\s\S]*\}, 1000\)/);
    // The stats page redraws when the day it drew is not today any more.
    expect(read('stats/stats.js')).toMatch(/setInterval\([\s\S]*!== drawnDay\)[\s\S]*60 \* 1000\)/);
  });
});

describe('bug hunt 3: first run', () => {
  it('nothing saved yet: 30 zero days, no busiest hour, no crash', () => {
    const days = lastDays(undefined, '2026-12-19', 30);
    expect(days).toHaveLength(30);
    expect(days.every((d) => d.total === 0)).toBe(true);
    expect(summary(undefined, '2026-12-19', 30)).toEqual({ total: 0, sites: [], busiestHour: null });
    expect(countsForDay(undefined, '2026-12-19')).toEqual({ day: '2026-12-19', today: 0, allTime: 0 });
  });
});
