// Bug hunt 4: fuzzing (Dec 2026). "Fuzzing" = throwing thousands of strange
// inputs at a function (random text, emoji, huge numbers...) to find the ones
// that break it. The "bug:" tests are the smallest inputs that broke something;
// each failed before its fix. The "fuzz:" tests use a SEEDED random generator,
// so they throw the same inputs every run.
import { describe, expect, it } from 'vitest';
import { buildPage, cleanVoiceLine, escapeMdx, parseScript, slugify } from './scriptToPage';
import { answerAtSeconds } from './youtube';
import { metaDescription, resolveSiteUrl } from './seo';
import { formspreeAction } from './formspree';

// mulberry32: a tiny generator that gives the same "random" numbers for the same seed.
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const PIECES = ['', ' ', '  ', '\t', '...', '…', '.', '?', '!', '{', '}', '<', '#', '-', "'", '’', 'é', 'œ', 'ø', '😀', '\u202e', 'مرحبا', '\ud800', 'import ', 'export ', 'a', 'Z', '1'];
function randomText(rand: () => number, pieces = 20): string {
  let text = '';
  for (let i = Math.floor(rand() * pieces); i > 0; i -= 1) text += PIECES[Math.floor(rand() * PIECES.length)];
  return text;
}

describe('bug hunt 4: fuzzing (Dec 2026)', () => {
  it('bug: a voiceover line starting with "import " or "export " no longer breaks the whole site build', () => {
    // MDX reads a paragraph that starts with import/export as JavaScript code, so
    // `npm run build` stopped with "Could not parse esm with oxc". Writing the
    // first letter as an HTML code (&#105; = "i") keeps it plain text on the page.
    expect(escapeMdx('import duties matter too.')).toBe('&#105;mport duties matter too.');
    expect(escapeMdx('export prices went up.')).toBe('&#101;xport prices went up.');
    // Only at the very start, only the lowercase keyword followed by a space.
    expect(escapeMdx('Export prices went up.')).toBe('Export prices went up.');
    expect(escapeMdx('imports grew, export too')).toBe('imports grew, export too');
    expect(escapeMdx('export')).toBe('&#101;xport'); // alone on its line breaks the build too
    expect(escapeMdx('import')).toBe('&#105;mport');
    const script = { title: 'Trade', voiceoverLines: ['export prices went up...', 'b', 'c'], sources: ['https://example.com'] };
    expect(buildPage(script, { date: new Date(2026, 11, 1) }).content).not.toMatch(/^(import|export)(\s|$)/m);
  });

  it('bug: letters NFD cannot split (ø, ł, đ, ı) are spelled out in slugs, not dropped', () => {
    expect(slugify('How did Ørsted find magnetism?')).toBe('how-did-orsted-find-magnetism');
    expect(slugify('Łódź')).toBe('lodz');
    expect(slugify('Đuro and the ıdea')).toBe('duro-and-the-idea');
  });

  it('bug: a line with thousands of spaces is cleaned quickly (no slow regex)', () => {
    const line = 'a' + ' '.repeat(10_000) + 'b';
    const start = performance.now();
    expect(cleanVoiceLine(line)).toBe(line);
    expect(cleanVoiceLine('a' + ' '.repeat(10_000) + '...')).toBe('a.');
    expect(performance.now() - start).toBeLessThan(50);
  });

  it('bug: answer_at too big to be a real time (1e21, 400 digits) is refused, not shown as Infinity:NaN:NaN', () => {
    expect(answerAtSeconds(1e21)).toBeNull();
    expect(answerAtSeconds('9'.repeat(400) + ':00')).toBeNull();
    expect(answerAtSeconds('99:00')).toBe(5940); // a long video is still fine
  });

  it('fuzz: cleanVoiceLine gives the same text as the old rules on random lines', () => {
    // The old, slow version, kept here to compare: same answer for every input.
    const old = (line: string) =>
      /^[.…\s]*$/.test(line)
        ? ''
        : line
            .trim()
            .replace(/\s*(\.\.\.|…)$/, (_m, _d, offset: number, whole: string) => (/[.?!]$/.test(whole.slice(0, offset)) ? '' : '.'))
            .replace(/\s*\.\.\.\s*/g, '… ')
            .trim();
    const rand = seeded(1);
    for (let i = 0; i < 3000; i += 1) {
      const line = randomText(rand);
      expect(cleanVoiceLine(line)).toBe(old(line));
    }
  });

  it('fuzz: slugs are always empty or a valid file name', () => {
    const rand = seeded(2);
    for (let i = 0; i < 3000; i += 1) {
      const slug = slugify(randomText(rand));
      if (slug !== '') expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it('fuzz: random scripts either parse or give a plain message, and pages keep MDX safe', () => {
    const rand = seeded(3);
    const lines = ['## Script 1: Why?', '## ', '### Notes', '**Voiceover**', '```', '~~~', '**Sources:** [a](https://a.com/x_(y)).', '- https://c.com', 'Hello {world} <b>', 'export const x = 1', 'import y from "z"', '...'];
    for (let i = 0; i < 2000; i += 1) {
      const markdown = Array.from({ length: Math.floor(rand() * 12) }, () => (rand() < 0.7 ? lines[Math.floor(rand() * lines.length)] : randomText(rand, 6))).join('\n');
      let script;
      try {
        script = parseScript(markdown);
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect(error).not.toBeInstanceOf(TypeError);
        continue;
      }
      const page = buildPage(script, { date: new Date(2026, 11, 1), slug: 'test' });
      const body = page.content.split('\n---\n')[1].replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
      expect(body).not.toMatch(/[{}<]|^(import|export)(\s|$)/m);
      expect(page.shortAnswer.length).toBeLessThanOrEqual(160);
    }
  });

  it('fuzz: site address, descriptions and the form address stay well-formed', () => {
    const rand = seeded(4);
    for (let i = 0; i < 2000; i += 1) {
      const text = randomText(rand) + (rand() < 0.3 ? 'https://x.com/' : '');
      expect(resolveSiteUrl(text)).toMatch(/^https?:\/\/[^/]/);
      expect(metaDescription(text).length).toBeLessThanOrEqual(160);
      const action = formspreeAction(text);
      if (action !== null) expect(action).toMatch(/^https:\/\/formspree\.io\/f\/[A-Za-z0-9]+$/);
    }
  });
});
