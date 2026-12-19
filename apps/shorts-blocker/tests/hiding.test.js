import { describe, it, expect } from 'vitest';
import BlockerHiding from '../src/hiding.js';

const { planHiding } = BlockerHiding;

// Plain objects stand in for page elements: planHiding only compares them,
// it never touches the page. isShort is a stand-in for the url-logic checks.
const isShort = (href) => href.includes('/shorts/');

describe('planHiding', () => {
  it('hides the box around a link to a Short, and counts it once', () => {
    const card = { name: 'card' };
    const plan = planHiding([{ href: 'https://www.youtube.com/shorts/abc', box: card }], isShort, []);
    expect(plan.hide).toEqual([card]);
    expect(plan.unhide).toEqual([]);
  });

  it('leaves normal videos alone', () => {
    const card = { name: 'card' };
    const plan = planHiding([{ href: 'https://www.youtube.com/watch?v=abc', box: card }], isShort, []);
    expect(plan.hide).toEqual([]);
    expect(plan.unhide).toEqual([]);
  });

  it('does not hide (or count) a box again when it is already hidden', () => {
    const card = { name: 'card' };
    const plan = planHiding([{ href: 'https://www.youtube.com/shorts/abc', box: card }], isShort, [card]);
    expect(plan.hide).toEqual([]);
    expect(plan.unhide).toEqual([]);
  });

  it('counts a box with two Short links inside only once', () => {
    const card = { name: 'card' };
    const plan = planHiding(
      [
        { href: 'https://www.youtube.com/shorts/abc', box: card },
        { href: 'https://www.youtube.com/shorts/abc', box: card },
      ],
      isShort,
      [],
    );
    expect(plan.hide).toEqual([card]);
  });

  // The bug: YouTube reuses the same card element for a different video (when
  // you click a filter chip like "Music", or come back to Home). The card was
  // hidden for a Short; now it holds a normal video and must show again.
  it('shows a reused card again once it no longer links to a Short', () => {
    const card = { name: 'card' };
    const plan = planHiding([{ href: 'https://www.youtube.com/watch?v=new', box: card }], isShort, [card]);
    expect(plan.unhide).toEqual([card]);
    expect(plan.hide).toEqual([]);
  });

  it('shows a hidden box again when its link is gone from the page', () => {
    const card = { name: 'card' };
    expect(planHiding([], isShort, [card]).unhide).toEqual([card]);
  });

  it('keeps a box hidden if ANY link inside still points to a Short', () => {
    const post = { name: 'post' };
    const plan = planHiding(
      [
        { href: 'https://www.youtube.com/watch?v=normal', box: post },
        { href: 'https://www.youtube.com/shorts/abc', box: post },
      ],
      isShort,
      [post],
    );
    expect(plan.unhide).toEqual([]);
    expect(plan.hide).toEqual([]);
  });

  it('handles hiding some boxes and showing others in the same check', () => {
    const a = { name: 'a' };
    const b = { name: 'b' };
    const plan = planHiding(
      [
        { href: 'https://www.youtube.com/shorts/x', box: a },
        { href: 'https://www.youtube.com/watch?v=y', box: b },
      ],
      isShort,
      [b],
    );
    expect(plan.hide).toEqual([a]);
    expect(plan.unhide).toEqual([b]);
  });
});
