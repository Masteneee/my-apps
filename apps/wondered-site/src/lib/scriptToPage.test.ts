import { describe, expect, it } from 'vitest';
import {
  buildPage,
  cleanTitle,
  cleanVoiceLine,
  draftShortAnswer,
  escapeMdx,
  localDateString,
  parseScript,
  slugify,
  splitInThree,
} from './scriptToPage';

// One script section as it comes out of the script doc (the popcorn Short).
const POPCORN = `## Script 2: Why does popcorn pop?
About 55 seconds. A myth-buster with a slow-motion payoff.
**Hooks, best first**
1. Popcorn doesn't explode. It kicks.
2. Slow popcorn down 3000 times and you'll see a leg.
**Voiceover (paste this block into ElevenLabs)**
\`\`\`
Popcorn doesn't explode. It kicks.
In twenty fifteen, two scientists in France filmed popcorn at almost three thousand frames a second. And what they saw wasn't a simple burst.
Every kernel has a little water inside. Heat it to about one hundred eighty degrees Celsius, and that water turns to steam. Pressure builds. The shell cracks.
Then the starch foams out... and part of it pushes down against the pan. Like a tiny leg. It squishes... springs back... and launches the whole kernel into the air.
And that pop you hear? It's probably not the shell cracking. Their best guess is the steam rushing out all at once.
The whole thing takes a few hundredths of a second. Faster than you can blink.
So every kernel in that bag pulls off the same move. Because popcorn doesn't explode...
\`\`\`
**B-roll per beat**
| Beat | Visual |
| --- | --- |
| 1 | Kernel jumping in slow motion |
**Flag:** the sound explanation is the authors' best guess.
**Sources:** [Virot and Ponomarenko, "Popcorn: critical temperature, jump and sound" (2015)](https://pmc.ncbi.nlm.nih.gov/articles/PMC4345489) · [Royal Society blog summary](https://royalsociety.org/blog/2015/02/the-science-of-popcorn)
Checked Dec 11: both links open.
`;

const DAY = new Date(2026, 11, 11); // month 11 = December (months count from 0)

describe('parseScript', () => {
  it('reads the title, the voiceover lines and every source link', () => {
    const script = parseScript(POPCORN);
    expect(script.title).toBe('Why does popcorn pop?');
    expect(script.voiceoverLines).toHaveLength(7);
    expect(script.voiceoverLines[0]).toBe("Popcorn doesn't explode. It kicks.");
    expect(script.sources).toEqual([
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC4345489',
      'https://royalsociety.org/blog/2015/02/the-science-of-popcorn',
    ]);
  });

  it('stops with a clear message when there is no Sources line', () => {
    const noSources = POPCORN.replace(/\*\*Sources:\*\*.*\n/, '');
    expect(() => parseScript(noSources)).toThrow(/Sources/);
  });

  it('stops when the Sources line has no links', () => {
    expect(() => parseScript(POPCORN.replace(/\*\*Sources:\*\*.*\n/, 'Sources: to do\n'))).toThrow(/no links/);
  });

  it('stops when the voiceover code block is missing', () => {
    const noBlock = POPCORN.replace(/```/g, '');
    expect(() => parseScript(noBlock)).toThrow(/voiceover/i);
  });

  it('stops when there is no ## heading', () => {
    expect(() => parseScript(POPCORN.replace('## Script 2: ', ''))).toThrow(/title/i);
  });

  it('only reads the first script when the file has several', () => {
    const two = POPCORN + '\n## Script 3: Why is the sea salty?\n```\nOther voiceover.\n```\nSources: https://example.com/sea\n';
    const script = parseScript(two);
    expect(script.title).toBe('Why does popcorn pop?');
    expect(script.sources).not.toContain('https://example.com/sea');
  });

  it('accepts sources listed under the label', () => {
    const listed = POPCORN.replace(/\*\*Sources:\*\*.*\n/, '**Sources**\n- https://a.org/one.\n- [B](https://b.org/two)\n');
    expect(parseScript(listed).sources).toEqual(['https://a.org/one', 'https://b.org/two']);
  });

  const withSources = (line: string) => POPCORN.replace(/\*\*Sources:\*\*.*\n/, `**Sources:** ${line}\n`);
  const THOMSON = 'https://en.wikipedia.org/wiki/James_Thomson_(engineer)';

  it('keeps (engineer) in a link written with angle brackets', () => {
    const line = `[James Thomson, engineer (Wikipedia)](<${THOMSON}>)`;
    expect(parseScript(withSources(line)).sources).toEqual([THOMSON]);
  });

  it('keeps (engineer) in a plain Markdown link', () => {
    expect(parseScript(withSources(`[James Thomson](${THOMSON})`)).sources).toEqual([THOMSON]);
  });

  it('still stops a normal link before its closing ")"', () => {
    const line = `[Name](https://x.org/a) · [Other](https://y.org/b).`;
    expect(parseScript(withSources(line)).sources).toEqual(['https://x.org/a', 'https://y.org/b']);
  });
});

describe('cleanTitle and slugify', () => {
  it('removes the "Script N:" prefix and bold marks', () => {
    expect(cleanTitle('## Script 12: Why do cats purr?')).toBe('Why do cats purr?');
    expect(cleanTitle('## **Script 3 - Why do cats purr?**')).toBe('Why do cats purr?');
    expect(cleanTitle('## Why do cats purr?')).toBe('Why do cats purr?');
  });

  it('makes lowercase dashed slugs without accents or apostrophes', () => {
    expect(slugify('Why does popcorn pop?')).toBe('why-does-popcorn-pop');
    expect(slugify('Why doesn’t a crème brûlée burn?')).toBe('why-doesnt-a-creme-brulee-burn');
  });
});

describe('cleanVoiceLine', () => {
  it('turns a final "..." into a period and a middle "..." into one … character', () => {
    expect(cleanVoiceLine('Because popcorn doesn\'t explode...')).toBe("Because popcorn doesn't explode.");
    expect(cleanVoiceLine('It squishes... springs back... and launches.')).toBe('It squishes… springs back… and launches.');
    expect(cleanVoiceLine('Really?...')).toBe('Really?');
  });
});

describe('escapeMdx', () => {
  it('writes { } and < as HTML codes so MDX does not try to run them', () => {
    expect(escapeMdx('Use {x} when a < b')).toBe('Use &#123;x&#125; when a &lt; b');
  });
});

describe('helpers', () => {
  it('uses the local date', () => {
    expect(localDateString(DAY)).toBe('2026-12-11');
  });

  it('splits paragraphs into three parts in order', () => {
    expect(splitInThree([1, 2, 3, 4, 5, 6, 7])).toEqual([[1, 2, 3], [4, 5], [6, 7]]);
    expect(splitInThree([1])).toEqual([[1], [], []]);
  });

  it('keeps the short answer under 160 characters', () => {
    expect(draftShortAnswer(['a'.repeat(100), 'b'.repeat(100)])).toBe('a'.repeat(100));
    expect(draftShortAnswer(['word '.repeat(60)]).length).toBeLessThanOrEqual(160);
  });
});

describe('buildPage', () => {
  it('builds the popcorn draft page', () => {
    const page = buildPage(parseScript(POPCORN), { date: DAY });
    expect(page.slug).toBe('why-does-popcorn-pop');
    expect(page.content).toContain('title: "Why does popcorn pop?"\ncategory: everyday\n');
    expect(page.content).toContain('short_answer: "Popcorn doesn\'t explode. It kicks."');
    expect(page.content).toContain('youtube_id: ""');
    expect(page.content).toContain('  - "https://royalsociety.org/blog/2015/02/the-science-of-popcorn"');
    expect(page.content).toContain('date: 2026-12-11\n---');
    expect(page.content).toContain('{/* DRAFT');
    expect(page.content).toContain('## The everyday observation');
    expect(page.content).toContain('## Why it matters (or a fun consequence)');
    expect(page.content).toContain('Because popcorn doesn\'t explode.\n');
    // The lines with spelled-out numbers are listed for the console reminder.
    expect(page.numberLines).toHaveLength(3);
    expect(page.numberLines[0]).toMatch(/^In twenty fifteen/);
  });

  it('escapes quotes in the title so the YAML stays valid', () => {
    const script = { title: 'Why do we say "cheese"?', voiceoverLines: ['Smile {now} <please>'], sources: ['https://a.org'] };
    const page = buildPage(script, { date: DAY, category: 'biology' });
    expect(page.content).toContain('title: "Why do we say \\"cheese\\"?"');
    expect(page.slug).toBe('why-do-we-say-cheese');
    expect(page.content).toContain('Smile &#123;now&#125; &lt;please>');
    expect(page.content).toContain('{/* TODO: write this part */}');
  });

  it('checks the category and the slug', () => {
    const script = parseScript(POPCORN);
    expect(() => buildPage(script, { date: DAY, category: 'cooking' })).toThrow(/physics, chemistry/);
    expect(() => buildPage(script, { date: DAY, slug: 'Bad Slug' })).toThrow(/lowercase/);
    expect(buildPage(script, { date: DAY, slug: 'popcorn', category: 'physics' }).content).toContain('category: physics');
  });
});

// ---------- Bug hunt (Dec 2026) ----------

describe('slugify edge cases', () => {
  it('spells out letters that have no accent to remove (œ, æ, ß)', () => {
    // Bug: these letters were deleted, so "cœur" became "c-ur".
    expect(slugify('Why does my cœur race?')).toBe('why-does-my-coeur-race');
    expect(slugify('Æther')).toBe('aether');
    expect(slugify('Straße')).toBe('strasse');
  });

  it('handles curly quotes, symbols and numbers', () => {
    expect(slugify('Why do we say “cheese”?')).toBe('why-do-we-say-cheese');
    expect(slugify('Is 2+2=4 everywhere?')).toBe('is-2-2-4-everywhere');
    expect(slugify('L’eau bout à 100 °C')).toBe('leau-bout-a-100-c');
  });

  it('gives an empty slug for a title with no letters, and buildPage then stops with a message', () => {
    expect(slugify('🍿🍿')).toBe('');
    expect(() => buildPage({ title: '🍿', voiceoverLines: ['Hi.'], sources: ['https://a.com'] }, { date: DAY }))
      .toThrow("can't be a file name");
  });
});

describe('cleanVoiceLine edge cases', () => {
  it('turns a line that is only a pause ("..." or "…") into nothing, not a lone "."', () => {
    // Bug: a pause-only line became a paragraph that was just ".".
    expect(cleanVoiceLine('...')).toBe('');
    expect(cleanVoiceLine('  …  ')).toBe('');
  });

  it('keeps "…" at the start and handles four dots', () => {
    expect(cleanVoiceLine('…and then it pops.')).toBe('…and then it pops.');
    expect(cleanVoiceLine('It pops....')).toBe('It pops.');
  });

  it('leaves no stray "." paragraph in the page for a pause line', () => {
    const page = buildPage({ title: 'Q', voiceoverLines: ['First line.', '...', 'Second line.'], sources: ['https://a.com'] }, { date: DAY });
    expect(page.content).not.toMatch(/\n\.\n/);
    expect(page.shortAnswer).toBe('First line. Second line.');
  });
});

describe('parseScript edge cases', () => {
  it('reads a script saved with Windows line endings (\\r\\n)', () => {
    const md = '## Script 1: Why?\r\n**Voiceover**\r\n```\r\nIce floats.\r\n```\r\n**Sources:** https://a.com\r\n';
    expect(parseScript(md)).toEqual({ title: 'Why?', voiceoverLines: ['Ice floats.'], sources: ['https://a.com'] });
  });

  it('keeps going to the end of the section when the closing ``` is missing', () => {
    const md = '## Q\n**Sources:** https://a.com\n**Voiceover**\n```\nLine one.\nLine two.';
    expect(parseScript(md).voiceoverLines).toEqual(['Line one.', 'Line two.']);
  });

  it('keeps each link once and drops a final "." after it', () => {
    const md = '## Q\n```\nHi.\n```\nSources: https://a.com/x. and https://a.com/x, https://b.com/y_(z)';
    expect(parseScript(md).sources).toEqual(['https://a.com/x', 'https://b.com/y_(z)']);
  });

  it('does not take a "Sources:" line from inside the voiceover code block', () => {
    const md = '## Q\n**Voiceover**\n```\nSources say ice floats.\n```\n**Sources:** https://real.com';
    expect(parseScript(md).sources).toEqual(['https://real.com']);
  });
});

describe('helpers edge cases', () => {
  it('splits 0, 2 and 3 paragraphs in order', () => {
    expect(splitInThree([])).toEqual([[], [], []]);
    expect(splitInThree([1, 2])).toEqual([[1], [2], []]);
    expect(splitInThree([1, 2, 3])).toEqual([[1], [2], [3]]);
  });

  it('uses the local date late at night (not tomorrow in UTC)', () => {
    expect(localDateString(new Date(2026, 11, 19, 23, 59))).toBe('2026-12-19');
    expect(localDateString(new Date(2028, 1, 29, 12))).toBe('2028-02-29');
  });
});
