import { describe, it, expect } from 'vitest';
import BlockerMode from '../src/mode.js';

const { cleanMode, inRange, effectiveMode, passIsValid, isLessStrict, timeLabel, modeSummary, minutesOf } = BlockerMode;

// A local date at a given hour and minute (the tests don't care which day).
const at = (h, m = 0) => new Date(2026, 11, 11, h, m);

describe('cleanMode', () => {
  it('is strict 8:00 to 21:00 when nothing is saved', () => {
    expect(cleanMode(undefined)).toEqual({ mode: 'strict', strictFrom: '08:00', strictTo: '21:00' });
  });
  it('keeps good values and drops junk', () => {
    expect(cleanMode({ mode: 'gentle', strictFrom: '25:00', strictTo: '07:30' }))
      .toEqual({ mode: 'gentle', strictFrom: '08:00', strictTo: '07:30' });
    expect(cleanMode({ mode: 'off' }).mode).toBe('strict');
  });
});

describe('inRange', () => {
  it('works for a normal day range', () => {
    expect(inRange(minutesOf('09:00'), 480, 1260)).toBe(true);
    expect(inRange(minutesOf('21:00'), 480, 1260)).toBe(false); // the end is not included
  });
  it('works across midnight, and from = to means all day', () => {
    expect(inRange(minutesOf('23:00'), 1320, 360)).toBe(true);
    expect(inRange(minutesOf('03:00'), 1320, 360)).toBe(true);
    expect(inRange(minutesOf('12:00'), 1320, 360)).toBe(false);
    expect(inRange(0, 600, 600)).toBe(true);
  });
});

describe('effectiveMode', () => {
  const schedule = { mode: 'schedule', strictFrom: '08:00', strictTo: '21:00' };
  it('follows the schedule', () => {
    expect(effectiveMode(schedule, at(10), false)).toBe('strict');
    expect(effectiveMode(schedule, at(22, 30), false)).toBe('gentle');
  });
  it('is always strict during a focus session', () => {
    expect(effectiveMode({ mode: 'gentle' }, at(22), true)).toBe('strict');
    expect(effectiveMode(schedule, at(23), true)).toBe('strict');
  });
  it('gentle and strict ignore the clock', () => {
    expect(effectiveMode({ mode: 'gentle' }, at(10), false)).toBe('gentle');
    expect(effectiveMode({ mode: 'strict' }, at(23), false)).toBe('strict');
  });
});

describe('passIsValid', () => {
  it('only accepts a pass that ends within the next 10 minutes', () => {
    const now = 1_000_000;
    expect(passIsValid(now + 5 * 60000, now)).toBe(true);
    expect(passIsValid(now - 1, now)).toBe(false);
    expect(passIsValid(now + 60 * 60000, now)).toBe(false);
    expect(passIsValid('soon', now)).toBe(false);
  });
});

describe('words for the popup', () => {
  it('writes 12-hour times', () => {
    expect(timeLabel('21:00')).toBe('9:00 PM');
    expect(timeLabel('00:15')).toBe('12:15 AM');
    expect(timeLabel('12:00')).toBe('12:00 PM');
  });
  it('says what applies right now', () => {
    const schedule = { mode: 'schedule', strictFrom: '08:00', strictTo: '21:00' };
    expect(modeSummary(schedule, at(10), false)).toBe('Strict right now, gentle after 9:00 PM.');
    expect(modeSummary(schedule, at(22), false)).toBe('Gentle right now, strict from 8:00 AM.');
    expect(modeSummary({ mode: 'gentle' }, at(22), true)).toBe('Focus session: strict for every site.');
  });
});

// Used by the popup to decide if a change must wait for the cooldown.
describe('isLessStrict', () => {
  const schedule = (strictFrom, strictTo) => ({ mode: 'schedule', strictFrom, strictTo });

  it('says strict -> schedule -> gentle is less strict', () => {
    expect(isLessStrict({ mode: 'strict' }, { mode: 'gentle' })).toBe(true);
    expect(isLessStrict({ mode: 'strict' }, { mode: 'schedule' })).toBe(true);
    expect(isLessStrict({ mode: 'schedule' }, { mode: 'gentle' })).toBe(true);
  });
  it('says going stricter, or not changing, is not', () => {
    expect(isLessStrict({ mode: 'gentle' }, { mode: 'strict' })).toBe(false);
    expect(isLessStrict({ mode: 'gentle' }, { mode: 'schedule' })).toBe(false);
    expect(isLessStrict({ mode: 'schedule' }, { mode: 'strict' })).toBe(false);
    expect(isLessStrict({ mode: 'strict' }, { mode: 'strict', strictTo: '10:00' })).toBe(false);
  });
  it('checks the hours of a schedule', () => {
    // Fewer strict hours: less strict.
    expect(isLessStrict(schedule('08:00', '21:00'), schedule('08:00', '20:00'))).toBe(true);
    expect(isLessStrict(schedule('08:00', '21:00'), schedule('09:00', '21:00'))).toBe(true);
    // More strict hours: not.
    expect(isLessStrict(schedule('08:00', '21:00'), schedule('07:00', '22:00'))).toBe(false);
    // Crossing midnight: 22:00-06:00 inside 20:00-08:00 is less strict.
    expect(isLessStrict(schedule('20:00', '08:00'), schedule('22:00', '06:00'))).toBe(true);
    expect(isLessStrict(schedule('22:00', '06:00'), schedule('20:00', '08:00'))).toBe(false);
  });
});
