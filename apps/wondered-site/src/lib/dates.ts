// Checks the `date:` line of a question file. Pure, so Vitest can test it.
//
// Why this exists (bug hunt 3): the front matter is read as YAML, and YAML
// turns an IMPOSSIBLE date into another one without a word: "2026-02-30"
// becomes March 2, "2026-13-01" becomes January 1, 2027. The schema only sees
// the finished Date, so a typo went straight to the page ("Published
// 2026-03-02") and to the sitemap. A time with a zone ("2026-11-05T22:00-05:00")
// can also land on the next day, since dates are shown in UTC.
// So the date must be written exactly like the template: year-month-day.

/** True for a real calendar day written as YYYY-MM-DD ("2026-02-29" is not, "2028-02-29" is). */
export function isRealDateKey(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [year, month, day] = text.split('-').map(Number);
  // Build that day in UTC and read it back: an impossible day rolls over
  // (Feb 30 -> Mar 2), so it no longer matches what was written.
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * What's wrong with a question file's `date:` line, or null if it's fine.
 * `fileText` is the whole .mdx file. Quotes around the date are allowed.
 */
export function frontmatterDateProblem(fileText: string): string | null {
  // The front matter is the part between the first two "---" lines.
  const frontmatter = fileText.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatter) return 'no front matter (the part between the two --- lines)';
  const line = frontmatter[1].match(/^date:[ \t]*(.*?)[ \t]*$/m);
  if (!line) return 'no date: line';
  const value = line[1].replace(/^(['"])(.*)\1$/, '$2'); // date: "2026-11-05" is fine too
  if (!isRealDateKey(value)) return `date "${value}" must be a real day written as YYYY-MM-DD, like 2026-11-05`;
  return null;
}
