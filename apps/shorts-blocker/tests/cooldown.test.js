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
