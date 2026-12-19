import { describe, expect, it } from 'vitest';
import { pickRandomSlug, relatedQuestions } from './discovery';
import type { Category } from './categories';

const q = (id: string, category: Category, date: string) => ({ id, data: { category, date: new Date(date) } });

const sky = q('sky', 'physics', '2026-01-01');
const rainbow = q('rainbow', 'physics', '2026-03-01');
const magnets = q('magnets', 'physics', '2026-02-01');
const thunder = q('thunder', 'physics', '2026-04-01');
const onions = q('onions', 'biology', '2026-05-01');
const all = [sky, rainbow, magnets, thunder, onions];

describe('relatedQuestions', () => {
  it('keeps only the same category and never the current question', () => {
    const ids = relatedQuestions(all, sky).map((x) => x.id);
    expect(ids).not.toContain('sky');
    expect(ids).not.toContain('onions');
  });

  it('sorts newest first and respects the limit', () => {
    expect(relatedQuestions(all, sky, 2).map((x) => x.id)).toEqual(['thunder', 'rainbow']);
  });

  it('returns an empty list when nothing else is in the category', () => {
    expect(relatedQuestions(all, onions)).toEqual([]);
  });
});

describe('pickRandomSlug', () => {
  const slugs = ['a', 'b', 'c'];

  it('never picks the current page when there are other choices', () => {
    // random() = 0 would pick the first choice; "a" is excluded so it must be "b".
    expect(pickRandomSlug(slugs, 'a', () => 0)).toBe('b');
    expect(pickRandomSlug(slugs, 'a', () => 0.999)).toBe('c');
  });

  it('can pick any slug when not on a question page', () => {
    expect(pickRandomSlug(slugs, null, () => 0)).toBe('a');
    expect(pickRandomSlug(slugs, null, () => 0.999)).toBe('c');
  });

  it('handles one or zero questions', () => {
    expect(pickRandomSlug(['a'], 'a', () => 0.5)).toBe('a');
    expect(pickRandomSlug([], null, () => 0.5)).toBeNull();
  });
});

// ---------- Bug hunt (Dec 2026): tiny collections ----------
describe('discovery with very few questions', () => {
  it('related: nothing when the site has only this question', () => {
    expect(relatedQuestions([sky], sky)).toEqual([]);
  });

  it('related: limit 0 gives an empty list', () => {
    expect(relatedQuestions(all, sky, 0)).toEqual([]);
  });

  it('related: two questions with the same date keep their file order', () => {
    const first = q('first', 'math', '2026-06-01');
    const second = q('second', 'math', '2026-06-01');
    const current = q('current', 'math', '2026-01-01');
    expect(relatedQuestions([first, second, current], current).map((x) => x.id)).toEqual(['first', 'second']);
  });

  it('random: two questions always go to the other one', () => {
    expect(pickRandomSlug(['a', 'b'], 'a', () => 0)).toBe('b');
    expect(pickRandomSlug(['a', 'b'], 'a', () => 0.999)).toBe('b');
  });

  it('random: works when the current page is not in the list (e.g. the 404 page)', () => {
    expect(pickRandomSlug(['a', 'b'], 'not-a-question', () => 0.5)).toBe('b');
  });

  it('random: the largest value random() can give still picks the last slug', () => {
    // Math.random() is always below 1; this is the closest a number gets to 1.
    expect(pickRandomSlug(['a', 'b', 'c'], null, () => 1 - Number.EPSILON)).toBe('c');
  });
});

describe('bug hunt 3: many questions', () => {
  const categories: Category[] = ['physics', 'chemistry', 'biology', 'math', 'tech', 'everyday'];
  // 3,000 questions, one a day from 2026-01-01, categories in turn.
  const many = Array.from({ length: 3000 }, (_, i) =>
    q(`q-${i}`, categories[i % 6], new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)),
  );

  it('related questions: the 3 newest of the same category, never the page itself', () => {
    const newestPhysics = many[2994]; // the last physics question (2994 % 6 = 0)
    expect(relatedQuestions(many, newestPhysics).map((x) => x.id)).toEqual(['q-2988', 'q-2982', 'q-2976']);
    expect(relatedQuestions(many, many[0]).map((x) => x.id)).toEqual(['q-2994', 'q-2988', 'q-2982']);
  });

  it('building related questions for every page stays quick (it runs once per page at build time)', () => {
    const start = performance.now();
    for (const page of many) relatedQuestions(many, page);
    expect(performance.now() - start).toBeLessThan(5000); // measured: about 0.1 s for 3,000 pages
  });

  it('the random button can land on every question, and never on the current one', () => {
    const slugs = many.map((x) => x.id);
    // random() from 0 to just under 1 reaches the first and the last choice.
    expect(pickRandomSlug(slugs, 'q-5', () => 0)).toBe('q-0');
    expect(pickRandomSlug(slugs, 'q-5', () => 0.9999999)).toBe('q-2999');
    expect(pickRandomSlug(slugs, 'q-0', () => 0)).toBe('q-1');
  });
});
