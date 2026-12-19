import { describe, expect, it } from 'vitest';
import { resolveTheme } from './theme';

describe('resolveTheme', () => {
  it('uses the saved choice, whatever the computer prefers', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('follows the computer when nothing is saved', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });

  it('ignores an old or broken saved value instead of trusting it', () => {
    expect(resolveTheme('Dark', true)).toBe('dark'); // not exactly "dark": falls back to the computer
    expect(resolveTheme('Dark', false)).toBe('light');
    expect(resolveTheme('', false)).toBe('light');
    expect(resolveTheme('{"theme":"dark"}', false)).toBe('light');
  });
});
