// Pure helpers that turn one video script (exported from the script doc as Markdown)
// into the text of a DRAFT question page. No file reading or writing here, so Vitest can test it.
// The command that uses it is scripts/script-to-page.mjs.
//
// The imports end in ".ts" because plain Node runs this file too (Node 22 can read
// TypeScript files, but only when the import says the full file name).
import { CATEGORIES, isCategory } from './categories.ts';
import { metaDescription } from './seo.ts';

export type ParsedScript = {
  title: string;
  voiceoverLines: string[]; // the voiceover, one sentence group per line, empty lines removed
  sources: string[]; // every link found on the Sources line
};

export type PageOptions = {
  category?: string; // from --category, default "everyday"
  slug?: string; // from --slug, default made from the title
  date: Date; // today, passed in so tests can use a fixed day
};

export type DraftPage = {
  slug: string;
  content: string; // the whole .mdx file
  shortAnswer: string;
  numberLines: string[]; // paragraphs that still have numbers written as words
};

// The three headings of QUESTION_TEMPLATE.mdx. If you change the template, change these too.
const TEMPLATE_HEADINGS = [
  'The everyday observation',
  'What is really going on',
  'Why it matters (or a fun consequence)',
];

// A link is "http://" or "https://" followed by anything that is not a space, a bracket or a quote.
// In [Royal Society](https://royalsociety.org/blog) the ")" ends the link, so we get just the address.
// A matched pair like "(engineer)" is allowed inside, because Wikipedia addresses look like
// https://en.wikipedia.org/wiki/James_Thomson_(engineer). A lone ")" still ends the link.
const LINK = /https?:\/\/(?:[^\s()<>[\]"]|\([^\s()<>[\]"]*\))+/g;

// A code block starts and ends with a line of three backticks (or three tildes).
const FENCE = /^\s*(```|~~~)/;

// Number words the AI voice needs but a web page should show as digits.
const NUMBER_WORD =
  /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|hundredths?|thousandths?)\b/i;

// ---------- Reading the script ----------

// Reads one script section and pulls out the title, the voiceover and the source links.
// Throws an Error with a plain message when something required is missing.
export function parseScript(markdown: string): ParsedScript {
  const allLines = markdown.split(/\r?\n/);

  // 1. Title: the first line that starts with "## " (exactly two #).
  // (?!#) means "the next character is NOT a #", so "### Notes" doesn't count as a title.
  const start = allLines.findIndex((line) => /^##(?!#)\s+\S/.test(line));
  if (start === -1) {
    throw new Error('No title found. The script needs a heading line like "## Script 2: Why does popcorn pop?"');
  }
  // The section ends at the next "# " or "## " heading, so a file with several scripts only uses the first.
  let end = allLines.findIndex((line, i) => i > start && /^#{1,2}(?!#)\s/.test(line));
  if (end === -1) end = allLines.length;
  const lines = allLines.slice(start, end);

  const title = cleanTitle(lines[0]);
  if (title === '') throw new Error('The "## " heading is empty, so there is no title.');

  return { title, voiceoverLines: findVoiceover(lines), sources: findSources(lines) };
}

// "## Script 2: Why does popcorn pop?" -> "Why does popcorn pop?"
export function cleanTitle(heading: string): string {
  return heading
    .replace(/^#+\s*/, '') // the ## marks
    .trim()
    .replace(/^\*+|\*+$/g, '') // **bold** around the whole heading
    .trim()
    .replace(/^script\s*#?\s*\d+\s*[:.)\-–—]\s*/i, '') // "Script 2:" or "Script 2 -"
    .trim();
}

// The voiceover is the first code block after the line that mentions "Voiceover".
// If no line mentions it, we use the first code block of the section.
function findVoiceover(lines: string[]): string[] {
  const label = lines.findIndex((line) => /voice\s*-?\s*over/i.test(line) && !FENCE.test(line));
  const searchFrom = label === -1 ? 0 : label;
  const open = lines.findIndex((line, i) => i >= searchFrom && FENCE.test(line));
  if (open === -1) {
    throw new Error('No voiceover found. Put the voiceover inside a ``` code block under the **Voiceover** label.');
  }

  const result: string[] = [];
  for (let i = open + 1; i < lines.length; i++) {
    if (FENCE.test(lines[i])) break; // closing ``` (if it is missing, we stop at the end of the section)
    const text = lines[i].trim();
    if (text !== '') result.push(text);
  }
  if (result.length === 0) throw new Error('The voiceover code block is empty.');
  return result;
}

// Finds the "Sources:" line (bold or not) and collects every link on it.
// Links in a list right under it (lines starting with - or 1.) count too.
function findSources(lines: string[]): string[] {
  let inCode = false;
  let labelIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (FENCE.test(lines[i])) inCode = !inCode; // skip lines inside code blocks
    const plain = lines[i].replace(/[*_]/g, '').trim(); // "**Sources:**" -> "Sources:"
    if (!inCode && /^sources?\b/i.test(plain)) {
      labelIndex = i;
      break;
    }
  }
  if (labelIndex === -1) {
    throw new Error('No "Sources:" line found. Every page needs at least one real source, so add a **Sources:** line with links.');
  }

  let text = lines[labelIndex];
  // Keep adding the next line while it looks like a list item: "- ", "* ", "+ ", "1. " or "1) ".
  // The first line that isn't one ends the Sources list.
  for (let i = labelIndex + 1; i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i]); i++) {
    text += ' ' + lines[i];
  }

  const found = (text.match(LINK) ?? []).map((url) => url.replace(/[.,;:!?]+$/, '')); // drop a final "." or ","
  const sources = [...new Set(found)]; // a Set keeps each link once
  if (sources.length === 0) {
    throw new Error('The Sources line has no links. Add at least one link like [Name](https://...).');
  }
  return sources;
}

// ---------- Small text helpers ----------

// "Why does popcorn pop?" -> "why-does-popcorn-pop". Accents are removed: "Éclair" -> "eclair".
export function slugify(title: string): string {
  return title
    .normalize('NFD') // splits "é" into "e" + an accent mark...
    // The range below (U+0300 to U+036F) is the Unicode block of "combining" accents.
    .replace(/[̀-ͯ]/g, '') // ...so we can delete the accent marks
    .toLowerCase()
    // œ, æ and ß are letters of their own, not a letter + an accent, so NFD can't split them.
    // Spell them out, or the next step would turn "cœur" into "c-ur".
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/ß/g, 'ss')
    // Same for ø, ł, đ and the dotless ı (bug hunt 4: "Ørsted" became "rsted").
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd')
    .replace(/ı/g, 'i')
    .replace(/['’]/g, '') // "doesn't" -> "doesnt", not "doesn-t"
    .replace(/[^a-z0-9]+/g, '-') // every run of other characters becomes one dash
    .replace(/^-+|-+$/g, ''); // no dash at the start or end
}

function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);
}

// The voice script uses "..." for pauses. On the page:
// "..." at the end of a line becomes a period, "..." in the middle becomes the single "…" character.
export function cleanVoiceLine(line: string): string {
  // A line that is only a pause ("..." or "…") has no words for the page: return "" so
  // buildPage drops it, instead of the rule below turning it into a lone ".".
  if (/^[.…\s]*$/.test(line)) return '';
  // Bug hunt 4: this used to be two regexes starting with \s* ("any spaces"). On a
  // line with thousands of spaces and no "...", the regex retried from EVERY space
  // (10,000 spaces took 0,07 s, 20,000 took 4 times longer). Same rules, done with
  // plain string steps that look at each character once.
  let text = line.trim();
  // 1. "..." (or "…") at the END: drop it if the text before already ends with . ? or !,
  //    otherwise it becomes one period.
  const endDots = text.endsWith('...') ? 3 : text.endsWith('…') ? 1 : 0;
  if (endDots > 0) {
    const before = text.slice(0, -endDots).trimEnd();
    text = /[.?!]$/.test(before) ? before : before + '.';
  }
  // 2. "..." in the MIDDLE becomes "… ": cut the line at each "...", remove the
  //    spaces on both sides of the cut, and glue the pieces back with "… ".
  const pieces = text.split('...');
  return pieces
    .map((piece, i) => {
      let clean = i > 0 ? piece.trimStart() : piece;
      if (i < pieces.length - 1) clean = clean.trimEnd();
      return clean;
    })
    .join('… ')
    .trim();
}

// Curly braces and "<" have a special meaning in MDX ({code} and <Component>), so we write them as
// HTML codes. The reader still sees { } and <, but MDX doesn't try to run them.
export function escapeMdx(text: string): string {
  return (
    text
      .replace(/\{/g, '&#123;')
      .replace(/\}/g, '&#125;')
      .replace(/</g, '&lt;')
      // Bug hunt 4: a paragraph that STARTS with the word "import" or "export" is read by MDX
      // as JavaScript code (that's how MDX files import components), so a voiceover line
      // like "export prices went up" stopped the whole build. Writing the first letter
      // as an HTML code (&#105; is "i", &#101; is "e") keeps it plain text on the page.
      .replace(/^(import|export)(?=\s|$)/gm, (word) => `&#${word.charCodeAt(0)};${word.slice(1)}`)
  );
}

// A JSON string is also a valid YAML string: JSON.stringify adds the quotes and puts a \ before
// any quote inside, so a title like Why do we say "cheese"? can't break the frontmatter.
function yamlString(text: string): string {
  return JSON.stringify(text);
}

// The local date as year-month-day (toISOString would use London time and can be a day off at night).
export function localDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// A first guess at short_answer: whole lines from the start of the voiceover while they fit in
// maxLength (160, the length Google shows). If even the first line is too long, it is cut at a word.
export function draftShortAnswer(paragraphs: string[], maxLength = 160): string {
  let answer = '';
  for (const paragraph of paragraphs) {
    const next = answer === '' ? paragraph : `${answer} ${paragraph}`;
    if (next.length > maxLength) break;
    answer = next;
  }
  return answer !== '' ? answer : metaDescription(paragraphs[0] ?? '', maxLength);
}

function linesWithNumberWords(paragraphs: string[]): string[] {
  return paragraphs.filter((paragraph) => NUMBER_WORD.test(paragraph));
}

// Splits the paragraphs into three parts in order, as equal as possible (7 lines -> 3, 2, 2).
export function splitInThree<T>(items: T[]): [T[], T[], T[]] {
  // Math.ceil rounds UP, so any leftover lines go to the first parts, never lost at the end.
  const firstEnd = Math.ceil(items.length / 3);
  const secondEnd = Math.ceil((items.length * 2) / 3);
  return [items.slice(0, firstEnd), items.slice(firstEnd, secondEnd), items.slice(secondEnd)];
}

// ---------- Building the page ----------

export function buildPage(script: ParsedScript, options: PageOptions): DraftPage {
  const category = options.category ?? 'everyday';
  if (!isCategory(category)) {
    throw new Error(`Unknown category "${category}". Use one of: ${CATEGORIES.join(', ')}.`);
  }
  const slug = options.slug ?? slugify(script.title);
  if (!isValidSlug(slug)) {
    throw new Error(`"${slug}" can't be a file name. Use lowercase letters, digits and dashes, e.g. why-does-popcorn-pop.`);
  }

  const paragraphs = script.voiceoverLines.map(cleanVoiceLine).filter((p) => p !== '');
  const shortAnswer = draftShortAnswer(paragraphs);

  const frontmatter = [
    '---',
    `title: ${yamlString(script.title)}`,
    `category: ${category}`,
    `short_answer: ${yamlString(shortAnswer)}`,
    'youtube_id: ""',
    'sources:',
    ...script.sources.map((url) => `  - ${yamlString(url)}`),
    `date: ${localDateString(options.date)}`,
    '---',
  ];

  // Each heading of the template gets one third of the voiceover, in order.
  const parts = splitInThree(paragraphs);
  const body: string[] = [
    '{/* DRAFT made by "npm run script-to-page" from a video script. Rewrite short_answer, write numbers as digits, regroup the paragraphs under the headings, then delete this comment. */}',
  ];
  TEMPLATE_HEADINGS.forEach((heading, i) => {
    body.push(`## ${heading}`);
    if (parts[i].length === 0) body.push('{/* TODO: write this part */}');
    for (const paragraph of parts[i]) body.push(escapeMdx(paragraph));
  });

  // Paragraphs are separated by an empty line, like in the other question pages.
  const content = frontmatter.join('\n') + '\n\n' + body.join('\n\n') + '\n';
  return { slug, content, shortAnswer, numberLines: linesWithNumberWords(paragraphs) };
}
