import { describe, expect, it } from 'vitest';
import { DOUBLE_SUBMIT_MS, formspreeAction, isDoubleSubmit } from './formspree';

describe('formspreeAction', () => {
  it('builds the Formspree URL from the form ID', () => {
    expect(formspreeAction('xyzabcde')).toBe('https://formspree.io/f/xyzabcde');
  });

  it('ignores spaces around the ID (easy to paste by accident)', () => {
    expect(formspreeAction('  xyzabcde \n')).toBe('https://formspree.io/f/xyzabcde');
  });

  it('returns null when the ID is missing, empty or not an ID', () => {
    expect(formspreeAction(undefined)).toBeNull();
    expect(formspreeAction('')).toBeNull();
    expect(formspreeAction('   ')).toBeNull();
    expect(formspreeAction('https://formspree.io/f/xyzabcde')).toBeNull();
  });
});

describe('isDoubleSubmit', () => {
  it('lets the first send through (nothing sent yet)', () => {
    expect(isDoubleSubmit(null, 1_000_000)).toBe(false);
  });

  it('stops a second send a moment after the first (double click, Enter twice)', () => {
    expect(isDoubleSubmit(1_000_000, 1_000_150)).toBe(true);
    expect(isDoubleSubmit(1_000_000, 1_000_000 + DOUBLE_SUBMIT_MS - 1)).toBe(true);
  });

  it('lets a real second question through once the short window is over', () => {
    expect(isDoubleSubmit(1_000_000, 1_000_000 + DOUBLE_SUBMIT_MS)).toBe(false);
  });

  it('does not lock the form forever if the clock went backwards', () => {
    expect(isDoubleSubmit(1_000_000, 999_000)).toBe(false);
  });
});
