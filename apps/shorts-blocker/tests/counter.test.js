import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import BlockerCounter from '../src/counter.js';

const { localDayKey, countsForDay, addBlocked } = BlockerCounter;

describe('localDayKey', () => {
  it('formats the local date as YYYY-MM-DD with leading zeros', () => {
    // new Date(year, monthIndex, day) uses LOCAL time; months start at 0.
    expect(localDayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(localDayKey(new Date(2026, 10, 4))).toBe('2026-11-04');
  });

  it('uses the local day even late at night (no UTC jump to tomorrow)', () => {
    expect(localDayKey(new Date(2026, 10, 4, 23, 59))).toBe('2026-11-04');
    expect(localDayKey(new Date(2026, 10, 5, 0, 0))).toBe('2026-11-05');
  });
});

describe('countsForDay', () => {
  it('starts at zero when nothing is saved yet (first run)', () => {
    expect(countsForDay(undefined, '2026-11-04')).toEqual({
      day: '2026-11-04',
      today: 0,
      allTime: 0,
    });
  });

  it('keeps both counts on the same day', () => {
    const saved = { day: '2026-11-04', today: 3, allTime: 50 };
    expect(countsForDay(saved, '2026-11-04')).toEqual(saved);
  });

  it('resets "today" on a new day but keeps "all time"', () => {
    const saved = { day: '2026-11-03', today: 7, allTime: 50 };
    expect(countsForDay(saved, '2026-11-04')).toEqual({
      day: '2026-11-04',
      today: 0,
      allTime: 50,
    });
  });

  it('turns broken saved values into 0 instead of crashing', () => {
    const junk = { day: '2026-11-04', today: 'lots', allTime: -5 };
    expect(countsForDay(junk, '2026-11-04')).toEqual({ day: '2026-11-04', today: 0, allTime: 0 });
    expect(countsForDay('not an object', '2026-11-04').allTime).toBe(0);
    expect(countsForDay({ day: '2026-11-04', today: 2.5, allTime: NaN }, '2026-11-04').today).toBe(0);
  });
});

describe('addBlocked', () => {
  it('adds to both counts', () => {
    const saved = { day: '2026-11-04', today: 3, allTime: 50 };
    expect(addBlocked(saved, 2, '2026-11-04')).toEqual({
      day: '2026-11-04',
      today: 5,
      allTime: 52,
    });
  });

  it('starts "today" from zero on a new day', () => {
    const saved = { day: '2026-11-03', today: 9, allTime: 50 };
    expect(addBlocked(saved, 1, '2026-11-04')).toEqual({
      day: '2026-11-04',
      today: 1,
      allTime: 51,
    });
  });

  it('works on the very first block', () => {
    expect(addBlocked(undefined, 1, '2026-11-04')).toEqual({
      day: '2026-11-04',
      today: 1,
      allTime: 1,
    });
  });

  it('ignores amounts that are not a positive whole number', () => {
    const saved = { day: '2026-11-04', today: 3, allTime: 50 };
    expect(addBlocked(saved, -4, '2026-11-04').allTime).toBe(50);
    expect(addBlocked(saved, 'x', '2026-11-04').allTime).toBe(50);
    expect(addBlocked(saved, 1.5, '2026-11-04').allTime).toBe(50);
  });

  it('returns a new object instead of changing the saved one', () => {
    const saved = { day: '2026-11-04', today: 3, allTime: 50 };
    addBlocked(saved, 1, '2026-11-04');
    expect(saved).toEqual({ day: '2026-11-04', today: 3, allTime: 50 });
  });
});

// --- Bug hunt (Dec 2026): midnight in Montreal ------------------------------
// The tests normally run in the computer's own time zone. Here we switch Node
// to Montreal's zone (America/Toronto) for a moment, because that's where the
// counter is used: "today" must restart at local midnight, also on the two
// nights a year when the clocks change.

describe('daily reset in Montreal time', () => {
  const realTz = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'America/Toronto';
  });
  afterAll(() => {
    if (realTz === undefined) delete process.env.TZ;
    else process.env.TZ = realTz;
  });

  it('keeps the same day at 8 PM, when it is already tomorrow in UTC', () => {
    // 2026-12-19 20:00 in Montreal is 2026-12-20 01:00 UTC.
    const evening = new Date('2026-12-20T01:00:00Z');
    expect(localDayKey(evening)).toBe('2026-12-19');
  });

  it('resets "today" at local midnight, not before', () => {
    const before = new Date('2026-12-20T04:59:59Z'); // 23:59:59 in Montreal
    const after = new Date('2026-12-20T05:00:00Z'); // 00:00:00 in Montreal
    const saved = addBlocked(undefined, 4, localDayKey(before));
    expect(countsForDay(saved, localDayKey(before)).today).toBe(4);
    expect(countsForDay(saved, localDayKey(after))).toEqual({ day: '2026-12-20', today: 0, allTime: 4 });
  });

  it('gives each day its own key on the nights the clocks change', () => {
    // Spring forward: 2026-03-08, 2:00 becomes 3:00 (a 23-hour day).
    expect(localDayKey(new Date('2026-03-08T06:30:00Z'))).toBe('2026-03-08'); // 1:30 AM
    expect(localDayKey(new Date('2026-03-09T03:59:00Z'))).toBe('2026-03-08'); // 11:59 PM
    expect(localDayKey(new Date('2026-03-09T04:00:00Z'))).toBe('2026-03-09'); // midnight
    // Fall back: 2026-11-01, 2:00 becomes 1:00 again (a 25-hour day).
    expect(localDayKey(new Date('2026-11-01T05:30:00Z'))).toBe('2026-11-01'); // first 1:30 AM
    expect(localDayKey(new Date('2026-11-01T06:30:00Z'))).toBe('2026-11-01'); // second 1:30 AM
    expect(localDayKey(new Date('2026-11-02T04:59:00Z'))).toBe('2026-11-01'); // 11:59 PM
    expect(localDayKey(new Date('2026-11-02T05:00:00Z'))).toBe('2026-11-02'); // midnight
  });
});
