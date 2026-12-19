import { describe, it, expect } from 'vitest';
import BlockerCooldown from '../src/cooldown.js';

const { COOLDOWN_SECONDS, UNLOCK_SECONDS, cooldownStatus, clockLabel } = BlockerCooldown;

// A fixed "now" so the tests never depend on the real clock.
const NOW = Date.UTC(2026, 11, 11, 20, 0, 0);
const secondsAgo = (s) => NOW - s * 1000;

describe('the numbers', () => {
  it('waits 60 seconds, then unlocks for 2 minutes', () => {
    expect(COOLDOWN_SECONDS).toBe(60);
    expect(UNLOCK_SECONDS).toBe(120);
  });
});

describe('cooldownStatus', () => {
  it('is waiting right after the countdown starts', () => {
    expect(cooldownStatus(NOW, NOW)).toEqual({ state: 'waiting', secondsLeft: 60 });
  });

  it('counts down from the saved start time', () => {
    expect(cooldownStatus(secondsAgo(15), NOW)).toEqual({ state: 'waiting', secondsLeft: 45 });
    // 44.2 seconds left rounds UP to 45: it never says 0 too early.
    expect(cooldownStatus(NOW - 15800, NOW)).toEqual({ state: 'waiting', secondsLeft: 45 });
    expect(cooldownStatus(NOW - 59999, NOW).state).toBe('waiting');
  });

  it('is unlocked for 2 minutes once the 60 seconds are over', () => {
    expect(cooldownStatus(secondsAgo(60), NOW)).toEqual({ state: 'unlocked', secondsLeft: 120 });
    expect(cooldownStatus(secondsAgo(61), NOW)).toEqual({ state: 'unlocked', secondsLeft: 119 });
    expect(cooldownStatus(secondsAgo(179), NOW)).toEqual({ state: 'unlocked', secondsLeft: 1 });
  });

  it('locks again after the unlock window', () => {
    expect(cooldownStatus(secondsAgo(180), NOW)).toEqual({ state: 'locked', secondsLeft: 0 });
    expect(cooldownStatus(secondsAgo(3600), NOW).state).toBe('locked');
  });

  it('treats a missing or junk value as locked', () => {
    for (const bad of [undefined, null, '1765480000000', NaN, Infinity, {}, true]) {
      expect(cooldownStatus(bad, NOW)).toEqual({ state: 'locked', secondsLeft: 0 });
    }
  });

  it('treats a start time in the future (clock changed) as locked', () => {
    expect(cooldownStatus(NOW + 1000, NOW).state).toBe('locked');
    expect(cooldownStatus(NOW + 24 * 3600 * 1000, NOW).state).toBe('locked');
  });
});

describe('clockLabel', () => {
  it('shows minutes and seconds', () => {
    expect(clockLabel(45)).toBe('0:45');
    expect(clockLabel(60)).toBe('1:00');
    expect(clockLabel(112)).toBe('1:52');
    expect(clockLabel(5)).toBe('0:05');
  });
});

// --- Bug hunt (Dec 2026): the exact edges ------------------------------------

describe('cooldownStatus at the exact edges', () => {
  const start = 1_000_000;

  it('shows 0:01, not 0:00, one millisecond before the wait ends', () => {
    expect(cooldownStatus(start, start + 59_999)).toEqual({ state: 'waiting', secondsLeft: 1 });
  });

  it('unlocks at exactly 60 seconds, with the full 2 minutes left', () => {
    expect(cooldownStatus(start, start + 60_000)).toEqual({ state: 'unlocked', secondsLeft: 120 });
  });

  it('locks again at exactly 3 minutes', () => {
    expect(cooldownStatus(start, start + 179_999)).toEqual({ state: 'unlocked', secondsLeft: 1 });
    expect(cooldownStatus(start, start + 180_000)).toEqual({ state: 'locked', secondsLeft: 0 });
  });

  it('treats NaN and Infinity (broken saved values) as locked', () => {
    expect(cooldownStatus(NaN, start).state).toBe('locked');
    expect(cooldownStatus(-Infinity, start).state).toBe('locked');
  });
});

// Accessibility pass 2: the note is redrawn every second, but a screen reader
// should only hear about a CHANGE of state.
describe('announcements', () => {
  const { cooldownMessage, cooldownAnnouncement, freshMessage } = BlockerCooldown;

  it('has a sentence for waiting and unlocked, none for locked', () => {
    expect(cooldownMessage({ state: 'waiting', secondsLeft: 45 })).toBe('Wait 0:45 before you can turn this off. Blocking stays on meanwhile.');
    expect(cooldownMessage({ state: 'unlocked', secondsLeft: 120 })).toBe('You can turn blocking off for the next 2:00.');
    expect(cooldownMessage({ state: 'locked', secondsLeft: 0 })).toBe('');
  });

  it('says nothing while the state stays the same (no talking every second)', () => {
    expect(cooldownAnnouncement('waiting', { state: 'waiting', secondsLeft: 44 })).toBe('');
    expect(cooldownAnnouncement('locked', { state: 'locked', secondsLeft: 0 })).toBe('');
    expect(cooldownAnnouncement(null, { state: 'waiting', secondsLeft: 30 })).toBe(''); // the popup just opened
  });

  it('speaks once when the state changes', () => {
    expect(cooldownAnnouncement('locked', { state: 'waiting', secondsLeft: 60 })).toMatch(/^Wait 1:00/);
    expect(cooldownAnnouncement('waiting', { state: 'unlocked', secondsLeft: 120 })).toMatch(/^The wait is over/);
    expect(cooldownAnnouncement('unlocked', { state: 'locked', secondsLeft: 0 })).toMatch(/^Locked again/);
  });

  it('freshMessage changes the text when the same sentence comes twice', () => {
    expect(freshMessage('a', 'a')).toBe('a\u00a0');
    expect(freshMessage('a', 'b')).toBe('b');
    expect(freshMessage('a', '')).toBe('');
  });
});
