// Turns one video script (Markdown) into a DRAFT question page.
// Run it from the app folder:
//   npm run script-to-page -- path/to/script.md [--category physics] [--slug why-does-popcorn-pop]
//
// This file only does the parts that touch the outside world (read the script, write the page,
// print reminders). All the text work is in src/lib/scriptToPage.ts, which has tests.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { buildPage, parseScript } from '../src/lib/scriptToPage.ts';

// Stops the command with a message and exit code 1 (so npm shows it failed).
function stop(message) {
  console.error(`\nStopped: ${message}\n`);
  process.exit(1);
}

// parseArgs is built into Node: it splits "--category physics" into { category: 'physics' }
// and keeps the file path in "positionals".
let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: { category: { type: 'string' }, slug: { type: 'string' } },
  });
} catch (error) {
  stop(error.message);
}

const scriptPath = args.positionals[0];
if (!scriptPath) {
  stop('give the script file, e.g. npm run script-to-page -- my-script.md --category physics');
}
if (!existsSync(scriptPath)) stop(`can't find the file "${scriptPath}".`);

let page;
try {
  const script = parseScript(readFileSync(scriptPath, 'utf8'));
  page = buildPage(script, { category: args.values.category, slug: args.values.slug, date: new Date() });
} catch (error) {
  stop(error.message); // the messages from scriptToPage.ts already say what to fix
}

// Never replace a page that already exists: it may hold work you edited by hand.
const pagePath = `src/content/questions/${page.slug}.mdx`;
if (existsSync(pagePath)) {
  stop(`${pagePath} already exists. Pick another name with --slug, or delete the old file first.`);
}
writeFileSync(pagePath, page.content, { flag: 'wx' }); // "wx" = fail instead of overwriting

console.log(`\nDraft written: ${pagePath}`);
console.log('\nTo do before publishing:');
console.log(`  1. Rewrite short_answer in your own words (the draft is just the start of the voiceover):`);
console.log(`     "${page.shortAnswer}"`);
console.log('  2. Regroup the paragraphs under the right headings and fill any TODO.');
if (page.numberLines.length > 0) {
  console.log('  3. These paragraphs have numbers written as words for the AI voice. Write digits on the page:');
  for (const line of page.numberLines) console.log(`     - ${line}`);
} else {
  console.log('  3. No numbers written as words were found.');
}
console.log('  4. Delete the DRAFT comment at the top, then run: npm test && npm run build\n');
