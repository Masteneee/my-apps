import { describe, expect, it } from 'vitest';
import { parseFrontmatter } from '@astrojs/internal-helpers/frontmatter';
import { buildSitemap } from './seo';
import { frontmatterDateProblem, isRealDateKey } from './dates';

// Bug hunt 3 (Dec 2026): date handling, from the question file to the sitemap.

describe('bug hunt 3: impossible dates in a question file', () => {
  it('evidence: the front matter reader turns Feb 30 into Mar 2 without an error', () => {
    // This is how Astro reads every question file. The schema then only sees March 2.
    const { frontmatter } = parseFrontmatter('---\ndate: 2026-02-30\n---\ntext');
    expect((frontmatter.date as Date).toISOString().slice(0, 10)).toBe('2026-03-02');
    // ...and that wrong day went into the sitemap:
    expect(buildSitemap([{ url: 'https://x.ca/q/', lastmod: frontmatter.date as Date }])).toContain('<lastmod>2026-03-02</lastmod>');
  });

  it('isRealDateKey: real days only, written as YYYY-MM-DD', () => {
    expect(isRealDateKey('2026-11-05')).toBe(true);
    expect(isRealDateKey('2028-02-29')).toBe(true); // leap year
    expect(isRealDateKey('2026-02-29')).toBe(false);
    expect(isRealDateKey('2026-02-30')).toBe(false);
    expect(isRealDateKey('2026-13-01')).toBe(false);
    expect(isRealDateKey('2026-04-31')).toBe(false);
    expect(isRealDateKey('2026-11-5')).toBe(false);
    expect(isRealDateKey('2026-11-05T22:00:00-05:00')).toBe(false);
    expect(isRealDateKey('')).toBe(false);
  });

  it('frontmatterDateProblem explains what to fix, and accepts quotes and Windows line endings', () => {
    expect(frontmatterDateProblem('---\ntitle: A\ndate: 2026-11-05\n---\n')).toBeNull();
    expect(frontmatterDateProblem('---\r\ntitle: A\r\ndate: "2026-11-05"\r\n---\r\n')).toBeNull();
    expect(frontmatterDateProblem('---\ndate: 2026-02-30\n---\n')).toMatch(/2026-02-30.*YYYY-MM-DD/);
    expect(frontmatterDateProblem('---\ntitle: A\n---\n')).toMatch(/no date/);
    expect(frontmatterDateProblem('no front matter')).toMatch(/front matter/);
  });

  it('the fix: every question file (and the template) has a real date', () => {
    // The check that was missing: the build can't see the typo, so this test does (it runs on every push).
    // import.meta.glob with ?raw: Vite hands us each file's text, as it is on disk.
    const files = {
      ...import.meta.glob<string>('../content/questions/*.mdx', { query: '?raw', import: 'default', eager: true }),
      ...import.meta.glob<string>('../../QUESTION_TEMPLATE.mdx', { query: '?raw', import: 'default', eager: true }),
    };
    expect(Object.keys(files).length).toBeGreaterThan(1);
    const problems = Object.entries(files)
      .map(([file, text]) => [file, frontmatterDateProblem(text)])
      .filter(([, problem]) => problem !== null);
    expect(problems).toEqual([]);
  });
});

describe('bug hunt 3: the sitemap with many questions', () => {
  it('5,000 questions: one <url> each, with its own day, built quickly', () => {
    const start = performance.now();
    const entries = Array.from({ length: 5000 }, (_, i) => ({
      url: `https://x.ca/questions/q-${i}/`,
      lastmod: new Date(Date.UTC(2026, 0, 1 + i)), // runs well past 2026: month and year ends
    }));
    const xml = buildSitemap(entries);
    expect(performance.now() - start).toBeLessThan(500);
    expect(xml.match(/<url>/g)).toHaveLength(5000);
    expect(xml).toContain('<loc>https://x.ca/questions/q-59/</loc><lastmod>2026-03-01</lastmod>'); // Jan 1 + 59 days
    expect(xml).toContain('<loc>https://x.ca/questions/q-4999/</loc><lastmod>2039-09-09</lastmod>');
  });

  it('a date from the template is the same day in the sitemap, whatever the time zone of the build', () => {
    // YAML dates are UTC midnight, and the sitemap writes the UTC day, so a
    // computer in Montréal (UTC-5) and a server in UTC write the same thing.
    const { frontmatter } = parseFrontmatter('---\ndate: 2026-11-05\n---\n');
    expect(buildSitemap([{ url: 'https://x.ca/', lastmod: frontmatter.date as Date }])).toContain('<lastmod>2026-11-05</lastmod>');
  });
});
