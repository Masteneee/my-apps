import { describe, expect, it } from 'vitest';
import { DEFAULT_SITE_URL, absoluteUrl, buildSitemap, escapeXml, metaDescription, pageTitle, resolveSiteUrl } from './seo';

describe('resolveSiteUrl', () => {
  it('falls back to the placeholder when SITE_URL is missing or empty', () => {
    expect(resolveSiteUrl(undefined)).toBe(DEFAULT_SITE_URL);
    expect(resolveSiteUrl('  ')).toBe(DEFAULT_SITE_URL);
  });

  it('removes the trailing slash so paths never get a double slash', () => {
    expect(resolveSiteUrl('https://wondered.ca/')).toBe('https://wondered.ca');
  });

  it('keeps a sub-folder (for hosts like GitHub Pages)', () => {
    expect(resolveSiteUrl('https://me.github.io/wondered/')).toBe('https://me.github.io/wondered');
  });

  it('falls back when the value is not a web address', () => {
    expect(resolveSiteUrl('my site')).toBe(DEFAULT_SITE_URL);
    expect(resolveSiteUrl('ftp://wondered.ca')).toBe(DEFAULT_SITE_URL);
  });
});

describe('absoluteUrl', () => {
  it('joins the site and the path with exactly one slash', () => {
    expect(absoluteUrl('https://wondered.ca', '/questions/a/')).toBe('https://wondered.ca/questions/a/');
    expect(absoluteUrl('https://wondered.ca/', 'search/')).toBe('https://wondered.ca/search/');
  });
});

describe('metaDescription', () => {
  it('keeps short text as it is (on one line)', () => {
    expect(metaDescription('Ice floats\n because it is less dense.')).toBe('Ice floats because it is less dense.');
  });

  it('cuts long text at a word and adds ...', () => {
    const result = metaDescription('one two three four five', 15);
    expect(result).toBe('one two...');
    expect(result.length).toBeLessThanOrEqual(15);
  });

  it('never goes over 160 characters by default', () => {
    expect(metaDescription('word '.repeat(100)).length).toBeLessThanOrEqual(160);
  });
});

describe('pageTitle', () => {
  it('adds the site name after the page name', () => {
    expect(pageTitle('Why is the sky blue?')).toBe('Why is the sky blue? | Have You Ever Wondered');
  });

  it('does not repeat the site name on the home page', () => {
    expect(pageTitle('Have You Ever Wondered')).toBe('Have You Ever Wondered');
  });
});

describe('buildSitemap', () => {
  it('lists every URL, with a date only when one is given', () => {
    const xml = buildSitemap([
      { url: 'https://wondered.ca/' },
      { url: 'https://wondered.ca/questions/a/', lastmod: new Date('2026-11-05') },
    ]);
    expect(xml).toContain('<loc>https://wondered.ca/</loc></url>');
    expect(xml).toContain('<loc>https://wondered.ca/questions/a/</loc><lastmod>2026-11-05</lastmod>');
    expect(xml.startsWith('<?xml')).toBe(true);
  });

  it('escapes special characters so the XML stays valid', () => {
    expect(escapeXml('a & b < c')).toBe('a &amp; b &lt; c');
    expect(buildSitemap([{ url: 'https://x.ca/?a=1&b=2' }])).toContain('?a=1&amp;b=2');
  });
});

// ---------- Bug hunt (Dec 2026) ----------
describe('SEO edge cases', () => {
  it('drops a ?query, a #part and extra slashes from SITE_URL', () => {
    expect(resolveSiteUrl('https://wondered.ca/?ref=x#top')).toBe('https://wondered.ca');
    expect(resolveSiteUrl('https://wondered.ca//')).toBe('https://wondered.ca');
    expect(resolveSiteUrl('  https://wondered.ca  ')).toBe('https://wondered.ca');
  });

  it('falls back to the placeholder when the https:// part is missing', () => {
    // "wondered.ca" alone is not a full address for new URL(). See LEARNING.md (needs a choice).
    expect(resolveSiteUrl('wondered.ca')).toBe(DEFAULT_SITE_URL);
  });

  it('gives the home page for an empty path', () => {
    expect(absoluteUrl('https://wondered.ca', '')).toBe('https://wondered.ca/');
  });

  it('keeps text of exactly the limit as it is, and cuts one character more', () => {
    const exact = 'a'.repeat(155) + ' bcde'; // 160 characters
    expect(metaDescription(exact)).toBe(exact);
    expect(metaDescription(exact + 'f').endsWith('...')).toBe(true);
    expect(metaDescription(exact + 'f').length).toBeLessThanOrEqual(160);
  });

  it('cuts one giant word in the middle (there is no space to cut at)', () => {
    const result = metaDescription('x'.repeat(300));
    expect(result).toBe('x'.repeat(157) + '...');
  });

  it('gives empty text for an empty description', () => {
    expect(metaDescription('   \n ')).toBe('');
  });

  it('writes the sitemap date from a YAML date without slipping a day', () => {
    // z.coerce.date("2026-11-05") gives midnight UTC, and the sitemap uses the UTC day.
    expect(buildSitemap([{ url: 'https://x.ca/', lastmod: new Date('2026-11-05') }])).toContain('<lastmod>2026-11-05</lastmod>');
  });

  it('builds a valid empty sitemap', () => {
    expect(buildSitemap([])).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>');
  });
});
