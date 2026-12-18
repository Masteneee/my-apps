import { describe, expect, it } from 'vitest';
import { isVisible } from './drafts';

describe('isVisible', () => {
  it('hides drafts from the real site', () => {
    expect(isVisible({ draft: true }, false)).toBe(false);
  });
  it('shows drafts while you work in npm run dev', () => {
    expect(isVisible({ draft: true }, true)).toBe(true);
  });
  it('shows finished pages everywhere (no draft line, or draft: false)', () => {
    expect(isVisible({}, false)).toBe(true);
    expect(isVisible({ draft: false }, false)).toBe(true);
  });
});
