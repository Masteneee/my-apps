# LEARNING.md: Have You Ever Wondered site

## Stage 1: Skeleton + content system (2026-11-04)

### What we built
An Astro website that reads question files from `src/content/questions/` and turns each one into a page.
There is a home page listing every question, one page per question, and one page per category.
Each question file is checked against a schema, so a typo or a missing field stops the build instead of
publishing a broken page. Three sample questions are included: the blue sky (physics), floating ice
(chemistry) and onions making you cry (biology).

### New concepts

**Static site.** A static site is a folder of ready-made HTML files. All the work (reading content,
building pages) happens once, when you run `npm run build`, and the result in `dist/` can be put on any
simple host like GitHub Pages or Vercel. There's no server running code for each visitor, which is
why static sites are fast, cheap and hard to break.

**Astro.** Astro is a tool that builds static sites. You write `.astro` files, which look like HTML with a
"code fence" on top (between the `---` lines) where you can run JavaScript/TypeScript. That code runs at
build time on your computer, not in the visitor's browser, so by default Astro sends zero JavaScript
to the browser.

**File-based routing.** Every file in `src/pages/` becomes a URL. `src/pages/index.astro` is `/`.
A name in square brackets like `questions/[slug].astro` is a *dynamic route*: one template that
makes many pages. Its `getStaticPaths()` function returns the list of all slugs, so Astro knows which
pages to build. That's how a new `.mdx` file automatically gets its own page.

**Content collections.** A collection is a folder of similar content (here: questions) that Astro
loads for you. `getCollection('questions')` gives you an array of all questions, already parsed and
typed, and `render(question)` turns its body into something you can put on a page.

**Frontmatter and schema validation.** Frontmatter is the block between `---` lines at the top of a
content file. It holds data about the page (title, category, date) written in YAML. The schema in
`src/content.config.ts` uses Zod, a validation library that ships inside Astro, to describe what valid
frontmatter looks like: `title` must be a non-empty string, `category` must be one of six words,
`sources` must be a list of real URLs. If a file breaks a rule, the build fails with a message like
`title: Required`.

**MDX.** MDX is Markdown (the simple `## heading` and `**bold**` syntax) plus the ability to use
components inside it. Right now our questions are plain Markdown, but in Stage 3 we'll drop a little
interactive slider straight into a question file.

**Tailwind CSS.** Tailwind is a set of tiny CSS classes like `text-3xl` (big text) or `p-4` (padding).
You style elements by stacking classes in the HTML instead of writing a separate CSS file. At build
time it only keeps the classes you actually used, so the CSS stays small (about 9 KB here).

**Pure functions and tests.** A pure function always gives the same output for the same input and
doesn't touch files, the network or the page. `src/lib/categories.ts` is pure, which is why Vitest can
test it in a fraction of a second without starting Astro.

### New dependencies (and why)
- `astro`: builds the site (the main tool).
- `@astrojs/mdx`: lets Astro read `.mdx` files.
- `tailwindcss` + `@tailwindcss/vite`: the styling classes, plugged into Vite (the bundler Astro uses).
- `vitest` (dev only): runs the tests.
- `typescript` + `@astrojs/check` (dev only): `npm run check` finds type errors in `.astro` files.

### Files and what each one does
- `package.json` project name, dependencies and the `npm run ...` scripts.
- `astro.config.mjs` turns on MDX and Tailwind.
- `tsconfig.json` TypeScript settings (Astro's "strict" preset).
- `vitest.config.ts` tells Vitest where the tests are.
- `.gitignore` keeps `node_modules/`, `dist/`, `.astro/` and env files out of git.
- `src/content.config.ts` the question schema.
- `src/content/questions/*.mdx` the three sample questions.
- `src/lib/categories.ts` category list, labels, sort and filter helpers.
- `src/lib/categories.test.ts` 5 tests for those helpers.
- `src/styles/global.css` loads Tailwind.
- `src/layouts/Base.astro` shared page frame.
- `src/components/QuestionList.astro` the list of question cards.
- `src/pages/index.astro` home page.
- `src/pages/questions/[slug].astro` one page per question.
- `src/pages/category/[category].astro` one page per category.

### Most important lines
```ts
category: z.enum(CATEGORIES),
```
The category must be one of the six words in `CATEGORIES`. Because the list lives in one place,
adding a seventh category later means editing one line.

```ts
return questions.map((question) => ({ params: { slug: question.id }, props: { question } }));
```
For each question file, "build a page whose URL slug is the file name, and hand it the question".
This one line is what makes new files turn into pages automatically.

### Decisions
- Category pages are built for all six categories, even empty ones, so home page links never lead to a 404.
- The URL slug is the file name (no separate `slug` field) to keep the format exactly as in PLAN.md.
- `sources` must have at least one URL: every answer on this site should be backed by a source.
- Links use paths starting with `/`. If the site is later hosted on GitHub Pages under `/repo-name/`,
  Stage 4 will need Astro's `base` setting.

### Practice exercise
Add a fourth question in the `math` category (for example "Why can't you divide by zero?").
Then try breaking it on purpose: change `category: math` to `category: maths` and run `npm run build`.
Read the error, fix it, and check that `/category/math/` now lists your question.

### Quiz
1. Why does the build fail if a question file has no `title`?
2. What does `getStaticPaths()` do in `questions/[slug].astro`?

Answers
1. The schema in `src/content.config.ts` says `title` is a required string, and Astro checks every file against it at build time.
2. It returns the list of every page to build (one per question file), with each page's slug and data.

## Stage 2: Discovery (2026-11-04)

### What we built
A search page, a "Random question" button, "related questions" at the bottom of each question page,
and a cleaner design with a dark mode toggle. Search is done by Pagefind, which reads the finished HTML
after `astro build` and makes a small search index that runs entirely in the visitor's browser, so we
still need no server. The random button and related questions use two small pure functions in
`src/lib/discovery.ts`, which have 6 new Vitest tests. Titles are bigger and bolder, body text is larger
with more line spacing, and every colour has a dark version.

### New concepts

**Static search (Pagefind).** A normal search box sends your words to a server that looks them up.
Pagefind instead builds the index ahead of time, splits it into small files in `dist/pagefind/`, and the
browser downloads only the pieces it needs for what you type. The `data-pagefind-body` attribute marks
which part of a page to index; we put it around the title and short answer only. Because the index is
made from `dist/`, search only works after a build (`npm run build` then `npm run preview`).

**Chaining commands with `&&`.** Our build script is `astro build && pagefind --site dist`. The `&&`
means "run the second command only if the first one succeeded", so Pagefind never indexes a broken build.

**Custom elements.** `<random-question>` is an HTML tag we invented. `customElements.define(...)` tells
the browser "when you see this tag, run this class". Its `connectedCallback` runs when the tag appears on
the page, which is where we attach the click handler. Pagefind's `<pagefind-input>` and
`<pagefind-results>` work the same way.

**Passing build-time data to the browser.** Astro code runs at build time, but the click happens later
in the browser. We bridge the gap by writing the list of slugs into an HTML attribute
(`data-slugs="[...]"`) and reading it back with `this.dataset.slugs` in the browser.

**Dark mode with a class.** Tailwind's `dark:` classes (like `dark:bg-slate-950`) normally follow the
system setting. One line in `global.css` (`@custom-variant dark ...`) makes them follow a `dark` class on
`<html>` instead, so a button can switch it. The button calls `classList.toggle('dark')`.

**localStorage and try/catch.** localStorage is a tiny key/value store in the browser that survives page
reloads. In private browsing or with strict settings it can throw an error, so every read and write is
inside `try { ... } catch { ... }`: if it fails, the toggle still works, it just isn't remembered.

**Avoiding the white flash.** If dark mode were applied by a normal script, the page would first draw in
light colours and then switch. A tiny `<script is:inline>` in `<head>` runs before anything is drawn,
reads the saved choice (or the system preference) and adds the `dark` class right away.

**Injecting randomness for tests.** `Math.random()` gives a different number each time, which makes tests
unpredictable. `pickRandomSlug` takes the random function as a parameter: the browser passes
`Math.random`, the tests pass `() => 0` or `() => 0.999` and know exactly what to expect.

### New dependency (and why)
- `pagefind` (dev only): builds the search index and ships the ready-made search box. Writing our own
  search (index, ranking, highlighting) would be a lot of work for the same result.

### Files and what each one does
- `package.json` build script now runs Pagefind after Astro; `pagefind` added.
- `src/lib/discovery.ts` `relatedQuestions` (same category, not itself, newest first, max 3) and `pickRandomSlug`.
- `src/lib/discovery.test.ts` 6 tests for those two functions.
- `src/lib/theme.ts` `savedTheme` / `saveTheme`, the try/catch-wrapped localStorage helpers.
- `src/components/ThemeToggle.astro` the Dark/Light button.
- `src/components/RandomButton.astro` the Random question button.
- `src/pages/search.astro` the search page using Pagefind's Component UI.
- `src/layouts/Base.astro` header buttons, the no-flash theme script, dark colours.
- `src/pages/questions/[slug].astro` bigger title, `data-pagefind-body`, related questions section.
- `src/components/QuestionList.astro`, `src/pages/index.astro`, `src/pages/category/[category].astro` new typography and dark colours.
- `src/styles/global.css` class-based dark mode, font stack, Pagefind colour tweaks.

### Most important lines
```ts
.filter((q) => q.data.category === current.data.category && q.id !== current.id)
```
Keep a question only if it's in the same category AND isn't the page we're on. Without the second
check, every page would list itself as "related".

```ts
return choices[Math.floor(random() * choices.length)];
```
`random()` gives a number from 0 up to (but not including) 1. Multiplying by the length and rounding
down gives a whole number from 0 to length - 1, which is always a valid index.

```html
<div data-pagefind-body> ... title and short answer ... </div>
```
This attribute is the whole Pagefind setup on our side: once any page has it, Pagefind indexes only
those blocks and skips pages without it (home, categories, search).

### Decisions
- Search covers titles and short answers only (as PLAN.md says), not the full explanation.
- Used Pagefind's newer "Component UI" (recommended since Pagefind 1.5) instead of the older Default UI.
- Related questions: same category only, newest first, at most 3. If there are none yet (right now every
  sample is in a different category) the section is hidden instead of showing an empty box.
- With no saved theme, the site follows the system's light/dark setting.
- No web font download: a system font stack keeps pages fast.

### Practice exercise
Change the related questions limit from 3 to 2: find where `relatedQuestions` is called and pass `2`.
Then add a second physics question (copy `why-is-the-sky-blue.mdx`, change the title and slug),
run `npm run build` and `npm run preview`, and check that each physics page now lists the other one.

### Quiz
1. Why does search work in `npm run preview` but not in `npm run dev`?
2. Why does `pickRandomSlug` take `random` as a parameter instead of calling `Math.random()` directly?

Answers
1. Pagefind builds the search index from `dist/` as the last step of `npm run build`; the dev server never runs Pagefind, so `/pagefind/` doesn't exist there.
2. So tests can pass a fake random function with a known result and check the exact answer, while the browser passes the real `Math.random`.

## Stage 3: Video + interactivity (2026-11-04)

### What we built
- A YouTube embed that shows a lightweight "Play the video" button and only loads the real player when clicked.
  It uses `youtube_id` from the frontmatter and renders nothing when it's empty.
- A reusable `<SliderDemo>` component. The first demo, on "Why is the sky blue?", lets you drag the wavelength
  and shows how many times more it scatters than red light (Rayleigh scattering, 1 / wavelength⁴).
- A `/suggest/` page with a form that sends questions to Formspree, plus a friendly message when it isn't set up.

### New concepts

**Lazy loading ("facade").** A YouTube iframe pulls in roughly a megabyte of scripts, even if nobody presses play.
So we show a cheap stand-in (a button drawn with HTML and a small SVG) and only create the `<iframe>` when it's
clicked. The page stays fast, and YouTube isn't contacted at all for visitors who don't watch.

**youtube-nocookie.com.** This is YouTube's own "privacy-enhanced mode" domain. It plays the same videos, but
doesn't set tracking cookies until the visitor actually plays something.

**MDX components.** MDX is Markdown that can contain components like `<SliderDemo demo="rayleigh" />`. Normally
each file would need an `import` line, but we pass `components={{ SliderDemo }}` to `<Content />` in the
question template, so every question can use it directly.

**Separating data from display.** `SliderDemo.astro` knows nothing about physics: it draws a slider, a bar and a
sentence. Each demo in `src/lib/demos.ts` is a small config object plus one pure `compute` function. That's what
makes the component reusable, and it lets Vitest check the science without a browser.

**The `input` event.** A range slider fires `input` continuously while you drag, and `change` only when you let
go. We listen to `input` so the bar moves with your finger. Slider values arrive as text, so `Number(...)` turns
them into numbers before doing maths.

**Environment variables.** Settings that change between computers (or that you don't want in git) go in
`.env.local`, which is ignored by git. `.env.example` is the committed "blank form" showing which ones exist.
Astro only exposes variables starting with `PUBLIC_` to pages, as a safety net, and reads them at build time.
A Formspree form ID isn't a secret (it's visible in the page's HTML anyway), but keeping it in an env var means
you can change it without editing code.

**Honeypot field.** The form has a hidden `_gotcha` input. People never see it, but spam bots fill every field,
and Formspree throws away any submission where it isn't empty.

**`.refine` in a Zod schema.** `refine` adds your own rule to a field. Here `youtube_id` must be `""` or pass
`isValidYouTubeId`, so pasting a whole URL by mistake stops the build with a readable message.

### No new dependencies
Formspree is a website you post to, not a package. Everything else is plain Astro and browser code.

### Files and what each one does
- `src/lib/youtube.ts` + `youtube.test.ts` checks an ID is 11 valid characters, builds embed and watch URLs.
- `src/lib/demos.ts` + `demos.test.ts` the `DEMOS` list, `rayleighRelativeToRed` and `colourName`.
- `src/lib/formspree.ts` + `formspree.test.ts` turns the form ID into the URL, or `null` if missing/invalid.
- `src/components/YouTubeEmbed.astro` click-to-load video.
- `src/components/SliderDemo.astro` reusable slider, works for any entry in `DEMOS`.
- `src/pages/suggest.astro` the suggest form (or the fallback message).
- `src/env.d.ts` tells TypeScript that `PUBLIC_FORMSPREE_ID` exists.
- `.env.example` the variables to copy into `.env.local`.
- `src/pages/questions/[slug].astro` shows the video and makes `SliderDemo` available to MDX.
- `src/layouts/Base.astro` "Suggest" link in the header and footer.
- `src/content.config.ts` `youtube_id` is now validated.
- `src/content/questions/why-is-the-sky-blue.mdx` uses the slider.

### Most important lines
```ts
return (RED_NM / wavelengthNm) ** 4;
```
Rayleigh scattering goes as 1 / λ⁴. Dividing red's 700 nm by the chosen wavelength and raising it to the 4th power
gives "how many times more than red". At 450 nm that's about 5.9; at 350 nm (half of 700) it's exactly 2⁴ = 16.

```ts
button.replaceWith(iframe);
```
Until this line runs, no YouTube code is on the page. On click we build the iframe and put it exactly where the
button was, inside the same 16:9 box.

```astro
const action = formspreeAction(import.meta.env.PUBLIC_FORMSPREE_ID);
```
Reads the env var at build time. If it gives a URL, the form is drawn with `action={action}`; if it's `null`,
the friendly fallback is drawn instead, so visitors never hit a broken form.

### Decisions
- No video thumbnail: showing YouTube's thumbnail image would contact YouTube before the click. A plain button
  keeps the "nothing loads until you click" promise. (Easy to add later if you want it.)
- The video sits right under the short answer, before the long explanation.
- The form uses a normal HTML POST, so after sending, Formspree shows its own thank-you page. Simplest option,
  and it works without JavaScript.
- Form fields: question (required), name and email (optional).
- Colour bands for the slider use common textbook borders (violet below 450 nm, blue to 495, green to 570,
  yellow to 590, orange to 620, red above). Real colour borders are fuzzy.

### Practice exercise
Add a second demo called `density` to `DEMOS` in `src/lib/demos.ts`: a slider for an object's density
(0.5 to 1.5 g/cm³) whose sentence says "floats" or "sinks" compared to water (1.00 g/cm³). Add a test for it, then put `<SliderDemo demo="density" />` in
`why-does-ice-float.mdx` and check it with `npm run dev`.

### Quiz
1. Why does the page show a button first instead of the YouTube iframe right away?
2. What happens on `/suggest/` if `PUBLIC_FORMSPREE_ID` isn't set, and why must the name start with `PUBLIC_`?

Answers
1. The iframe downloads a lot of YouTube code (and contacts YouTube) even if nobody watches; the button is almost free, and the iframe is created only on click.
2. `formspreeAction` returns `null`, so the page shows the friendly "not open yet" message instead of the form. Astro only exposes variables starting with `PUBLIC_` to page code, so other names would come through as undefined.

## Stage 4: Ship it (2026-11-04)

### What we built
Every page now tells search engines and social sites what it is: a proper title, a short description, a
"canonical" address, and preview tags with a picture. Each question gets its own share image (1200 x 630 PNG),
drawn by our code during the build. There is a `/sitemap.xml` listing every page and a `/robots.txt` pointing to it.
A GitHub Actions workflow runs the tests, the type-check and the build on every push and pull request.
`QUESTION_TEMPLATE.mdx` and the README section "How to add a new question in 5 minutes" make new questions quick,
and the README has the Vercel deploy steps. Nothing is deployed yet: that's your step.

### New concepts

**SEO (search engine optimization).** Helping search engines understand and show your pages. The `<title>` is the
blue link text in Google, and `<meta name="description">` is usually the grey text under it. Good, unique titles
and descriptions per page matter more than any trick.

**Canonical URL.** One page can often be reached by several addresses (with or without the final `/`, with `?ref=...`).
`<link rel="canonical">` says "this is the official address", so search engines don't split the page's ranking between copies.
It must be a full address (`https://...`), which is why the site needs to know its own URL.

**Open Graph tags.** `<meta property="og:...">` tags are read by Facebook, Discord, iMessage, LinkedIn, Slack and others
to draw the preview card when someone pastes your link. `og:image` is the picture; `twitter:card` asks X for the big version.

**Sitemap and robots.txt.** A sitemap is an XML list of every page (with dates), so search engines find pages even
if nothing links to them yet. `robots.txt` is a small text file robots read first; ours says "visit everything" and
where the sitemap is.

**Endpoints (non-HTML pages).** In `src/pages/`, a `.ts` file that exports `GET` produces a file instead of a page.
`sitemap.xml.ts` becomes `/sitemap.xml`. `og/[slug].png.ts` combines this with `getStaticPaths()`, so it makes one
PNG per question, just like `[slug].astro` makes one HTML page per question.

**SVG to PNG at build time.** SVG is a picture written as text (`<rect>`, `<text>`...), so we can build it as a string
and test it. Social sites want PNG, so `sharp` (an image library) converts it. SVG doesn't wrap text, so `wrapText`
splits the title into lines, and `titleLayout` picks smaller letters when the title is long.

**Environment variable for the site address.** `astro.config.mjs` reads `SITE_URL` with Vite's `loadEnv`
(the config runs before Astro reads `.env.local` itself). Astro then gives it to pages as `Astro.site`.
No `PUBLIC_` prefix is needed because it's only used at build time, never in the browser.

**GitHub Actions and `paths:`.** A workflow is a recipe GitHub runs on its own computers. `on: push` + `paths:` means
"only when files in these folders change", so editing another app doesn't rebuild this one. `npm ci` installs the exact
versions in `package-lock.json`, so the check uses the same versions as your computer.

### New dependency
- **sharp** turns the SVG drawing into a PNG. Astro already downloaded it (it uses it for images), but only as an
  optional extra; listing it in `package.json` guarantees it's installed on GitHub and Vercel.

### Files and what each one does
- `src/lib/seo.ts` + `seo.test.ts` site URL with a placeholder default, full URLs, 160 character descriptions, titles, sitemap XML.
- `src/lib/og.ts` + `og.test.ts` title wrapping, layout choice, and the SVG design of the share image.
- `src/pages/og/[slug].png.ts` one share image per question. `src/pages/og/site.png.ts` the image for other pages.
- `src/pages/sitemap.xml.ts`, `src/pages/robots.txt.ts` the sitemap and robots file.
- `src/layouts/Base.astro` now needs a `description`, and writes the title, description, canonical and Open Graph tags.
- `src/pages/*.astro` each page passes its description (questions also pass their image and `type="article"`).
- `astro.config.mjs` sets `site` from `SITE_URL`.
- `.env.example` documents `SITE_URL`. `package.json` / `package-lock.json` add `sharp`.
- `QUESTION_TEMPLATE.mdx` the file to copy. `README.md` the 5 minute guide, SEO notes and deploy steps.
- `../../.github/workflows/wondered-site.yml` the GitHub Actions check.

### Most important lines
```ts
const canonicalUrl = absoluteUrl(siteUrl, Astro.url.pathname);
```
`Astro.url.pathname` is this page's path (`/questions/why-is-the-sky-blue/`). Joining it to the site address gives the
full official URL, used for both `canonical` and `og:url`.

```ts
const png = await sharp(new TextEncoder().encode(svg)).png().toBuffer();
```
`TextEncoder` turns the SVG text into bytes, `sharp` reads those bytes as an image, and `.png()` saves it as PNG.
It runs once per question during `npm run build`, so visitors just download a ready-made file.

```ts
const lines = wrapText(title, layout.charsPerLine, layout.maxLines + 1);
if (lines.length <= layout.maxLines) return { fontSize: layout.fontSize, lines };
```
Asking for one extra line is a trick: if we get it, the title didn't fit, so we try the next (smaller) layout.

### Decisions
- Placeholder site URL: `https://wondered-site.vercel.app`, used when `SITE_URL` is empty. Change it once you know the real address.
- Own sitemap endpoint instead of the `@astrojs/sitemap` package: about 20 lines, no new dependency, and it's tested.
- Pages that aren't questions share one image (`/og/site.png`) with the same design.
- The search page is listed in the sitemap like the others (simplest option).
- Fonts: the image uses DejaVu Sans, which GitHub's Ubuntu machines have. If Vercel's build machine lacks it, sharp
  uses another sans-serif font, so letters may look a little different. Check `/og/why-is-the-sky-blue.png` after the first deploy.
- `SITE_URL` without a `PUBLIC_` prefix, because only the build needs it.

### Practice exercise
Change the share image design in `src/lib/og.ts`: give each category its own pill colour (for example a small
`Record<string, string>` from label to colour). Run `npm run build`, then open `dist/og/why-does-ice-float.png` to see it.
Add a test checking that the SVG for "Biology" contains your biology colour.

### Quiz
1. Why does the site need `SITE_URL` at all, when links like `/search/` work fine without it?
2. The workflow uses `paths:`. What would happen without it when you push a change to another app?

Answers
1. Canonical links, `og:image`/`og:url` and the sitemap must be full addresses (`https://...`), because they're read by
   Google and social sites from outside the page, where `/search/` alone means nothing.
2. The wondered-site checks would run on every push to the repo, even when nothing in the site changed: slower, and a
   red X could appear on a commit that never touched the site.


## Navy-ink theme (2026-12-01)

All the apps now share one palette: white + navy ink in light mode, black + navy ink in dark mode. The source of truth is `design/theme.css` at the root of the repo (see `design/README.md` for why each app keeps its own copy).

### New concepts

**CSS variables (custom properties).** A name like `--accent` that holds a colour. Every rule that says `var(--accent)` uses it, so changing one line changes the colour everywhere.

**prefers-color-scheme.** A media query that asks "is this phone or computer set to dark mode?". Inside `@media (prefers-color-scheme: dark)` we give the same variables darker values, so the whole app flips without touching any other rule.

**Contrast ratio.** How much a text colour stands out from its background, from 1 (invisible) to 21 (black on white). 4.5 or more is the WCAG rule for readable text. Navy ink on black is about 1.6, which is why dark mode uses light navy buttons instead.

### Files changed

- `src/styles/global.css`: inside `@theme`, Tailwind's "indigo" colours are redefined as navy, and the three darkest "slate" colours as black with a little navy. That restyles the whole site without editing every page. Pagefind's search colours match too.
- `src/layouts/Base.astro`, `src/pages/questions/[slug].astro`: body text uses navy ink (`text-indigo-600`, which now means navy).

### Try it yourself

Redefine `--color-indigo-600` in `global.css` to `#2f5597`, run `npm run dev`, and see every button and link change at once. Then put it back.


## Quiz at the end and "Jump to the answer" (2026-12-11)

Each question page can end with one multiple-choice question ("Did it stick?"), and a video can get a button that starts it right where the answer is.

### New concepts

**Checking content at build time.** `quiz` in the frontmatter goes through zod, and `superRefine` runs our own check (`quizProblem` in `src/lib/quiz.ts`): 2 to 4 choices, no duplicates, and an `answer` number that points at a real choice. If one is wrong, `npm run build` stops and names the problem. A mistake never reaches a reader.

**Doing the work before the browser.** `QuizCheck.astro` works out the feedback line for every choice while the site builds, and puts it on each button as `data-text`. The browser script only has to show the right line. Less code runs on the phone, and the logic stays in a file with tests.

**URL parameters.** YouTube reads `?start=95` and starts the video at 1:35. `youTubeEmbedUrl(id, start)` adds it only for a whole number above 0, and `clockTime(95)` turns seconds into `1:35` for the button label.

### Files changed

- `src/lib/quiz.ts` + `quiz.test.ts`: the quiz type, the build-time check and the feedback sentence.
- `src/lib/youtube.ts` + test: optional start time and `clockTime`.
- `src/content.config.ts`: optional `answer_at` and `quiz` fields.
- `src/components/QuizCheck.astro`: the card and its small script.
- `src/components/YouTubeEmbed.astro`: "Jump to the answer" button; one `play()` method loads or re-points the video.
- `src/pages/questions/[slug].astro`, the 3 questions and `QUESTION_TEMPLATE.mdx`: wired in, with a quiz each.

### Try it yourself

In `why-is-the-sky-blue.mdx`, change `answer: 1` to `answer: 5` and run `npm run build`. Read the error, then put it back. Why is it better for this to fail at build time than in the reader's browser?

## Script to page (2026-12-11)

One command turns a video script into a draft question page, so a new page starts from the voiceover instead of a blank template: `npm run script-to-page -- my-script.md --category physics`.

### New concepts

**Reading text line by line.** The script is one long piece of text. `split(/\r?\n/)` cuts it into an array of lines, and then each question is a simple search: "which line starts with `## `?" (the title), "which line mentions Voiceover, and where is the next line of three backticks?" (the voiceover block), "which line starts with Sources?" (the links).

**Regular expressions.** A regular expression (regex) is a small pattern that describes text. `/https?:\/\/[^\s()<>[\]"]+/g` reads as: "http", maybe an "s", then "://", then as many characters as possible that are not a space, a bracket or a quote. In `[Royal Society](https://royalsociety.org/blog)` the `)` is not allowed, so the match stops right at the end of the address. The `g` at the end means "find every match, not just the first", and `.match()` returns them all as an array.

**Escaping.** Some characters mean something special in the file we write. In the frontmatter, a `"` inside the title would end the text too early, so `JSON.stringify` writes it as `\"` (a JSON string is also a valid YAML string). In MDX, `{` starts code and `<` starts a component, so they are written as `&#123;` and `&lt;`: the reader still sees `{` and `<`.

**Pure logic vs. the outside world.** `scriptToPage.ts` only turns text into text, so tests can feed it a script and check the result. The command file does the risky parts (reading and writing files) and stays tiny. Node 22 can run a `.ts` file directly, which is why the command can import it without a build step.

### Files added

- `src/lib/scriptToPage.ts`: finds the title, voiceover and source links, makes the slug, cleans the "..." pauses, escapes YAML and MDX, and builds the page text.
- `src/lib/scriptToPage.test.ts`: the popcorn script as a test fixture, plus missing sources, missing code block, a title with quotes, and bad category or slug.
- `scripts/script-to-page.mjs`: reads the file you give it, refuses to overwrite a page, writes the draft and prints the to-do list (short answer, spelled-out numbers).
- `package.json`: the `script-to-page` line.

### Try it yourself

The tool only finds links that start with `http`. Add a test in `scriptToPage.test.ts` where the Sources line is `**Sources:** see www.nasa.gov` and predict what happens before you run `npm test`. Then change the `LINK` pattern so `www.` addresses are found too (hint: `(https?:\/\/|www\.)`), and think about why the schema would still reject them.

## UI pass (Dec 2026): "carte de musée"

The site got its own look, inspired by the printed labels next to specimens in a science museum: cream card-stock page, warm near-black ink, the question in a serif, and one small coloured square per category. Dark mode is "the museum after hours": a dark warm card instead of black.

### New concepts

**Semantic colour tokens.** Before, the CSS changed what Tailwind's `indigo` and `slate` meant, so `text-indigo-600` secretly meant navy. Now each colour is named after its job (`--page`, `--card`, `--ink`, `--muted`, `--line`, `--accent`) and `@theme inline` turns them into classes like `bg-page` and `text-ink`. Dark mode only changes the values under `html.dark`, so no page needs `dark:` classes for colour any more.

**Self-hosted font with Fontsource (`@fontsource-variable/newsreader`, the one new dependency).** Fontsource packages a Google font as npm files. `import '@fontsource-variable/newsreader'` in `Base.astro` adds the `@font-face` rules and Astro copies the font file into the build, so the font comes from our own site: no request to Google, nothing to set up. "Variable" means one 58 KB file holds every weight from 200 to 800. If it ever fails to load, the stack falls back to Iowan Old Style, Charter, then Georgia.

**Colour as wayfinding, never alone.** `categoryColorVar('physics')` returns `'--cat-physics'`, the name of a CSS variable. Pages set `style="--swatch: var(--cat-physics)"` and the `.swatch` square and the thin rule under a title read `--swatch`. The colour always sits next to the category's name, so someone who can't tell blue from teal loses nothing. Each colour passes 3:1 against the page (the WCAG minimum for shapes), in both themes.

**Specificity.** When two CSS rules set the same thing, the more specific selector wins, whatever the order of the files. Pagefind sets its colours on `:root` (one class's worth) and loads after us, so our `html:root` (a tag plus a class) is needed to win.

**Motion and hover that respect the device.** Transitions and the 0.97 press shrink only run inside `@media (prefers-reduced-motion: no-preference)`, and only move `transform`/`opacity`, which are cheap to animate. Tailwind v4's `hover:` is already wrapped in `@media (hover: hover)`, so a tapped link on a phone doesn't stay "lit".

### Files changed

- `src/styles/global.css`: the palette (light + dark), category colours, `@theme` tokens, fonts, focus ring, `.swatch`, motion, Pagefind colours.
- `src/lib/categories.ts` + test: `categoryColorVar()`.
- `src/components/CategoryTag.astro` (new): swatch + category name, optionally a link.
- `src/components/QuestionList.astro`: cards became a numbered museum index with hairlines.
- `src/layouts/Base.astro`, `ThemeToggle.astro`, `RandomButton.astro`: font import, plain-text header links 44px tall.
- `src/pages/questions/[slug].astro`: 72px serif question, 18px answer at 65ch, coloured rule.
- `index.astro`, `category/[category].astro` (clearer empty state), `search.astro`, `suggest.astro`, `404.astro`, `QuizCheck.astro`, `SliderDemo.astro`, `YouTubeEmbed.astro`: moved to the new tokens.
- `package.json` / `package-lock.json`: the Newsreader font package.

### Try it yourself

In `global.css`, change `--cat-tech` (the light one, under `:root`) to `#9fd8d4`, run `npm run dev` and look at a tech swatch on the cream page. It nearly vanishes: that's what failing 3:1 looks like. Put it back, then try picking your own seventh colour that passes (paste both colours into any online "contrast checker").

### Quiz colours as tokens (Dec 2026)
The quiz used Tailwind's stock emerald and rose, the only colours on the site that weren't ours. Now `--right` / `--wrong` (plus a pale "wash" of each) live in global.css next to the other tokens, with dark-mode values, and QuizCheck adds `.quiz-right` / `.quiz-wrong`. Plain CSS outside Tailwind's layers wins over utility classes, which is why the two rules sit at the end of the file. Exercise: give the picked answer a 2px border instead of 1px and see if it reads better.

### Skip link (Dec 2026)
The first thing in the page is now a "Skip to content" link that stays hidden (`sr-only`) until you press Tab. Then it appears in the corner, and pressing Enter jumps past the banner and the nav straight to `<main id="main">`. Without it, a keyboard user tabs through every nav link on every page. Exercise: press Tab once on any page and follow the link.

### Browser bar colour and icon (Dec 2026)
`<meta name="theme-color">` tells a phone browser what colour to paint its own address bar, one value for light mode and one for dark (the `media` part). It now matches the page background, so the app looks like one piece on a phone. The small SVG icon is the tab icon: SVG stays sharp at any size.
Follow-ups: each question in a list is a heading again (h3 under the page's h2, h2 on category pages), so screen-reader users can jump between questions. And the phone's browser bar now follows the site's own Dark/Light toggle, not just the system setting: one `theme-color` tag whose colour the startup script and the toggle update.

Follow-up: on phones the question title is 36px (not 48px) and can hyphenate, because one long word at 48px is wider than a 320px screen.

## Bug hunt (Dec 2026)

Two bugs found in `src/lib/scriptToPage.ts`, each shown first by a failing test, then fixed with a small change.

**1. "cœur" became "c-ur" in a slug.** `slugify` removes accents with a trick: `normalize('NFD')` splits "é" into "e" plus a separate accent mark, and then the accent marks are deleted. But œ, æ and ß are not "a letter plus an accent": they are letters of their own, so NFD leaves them whole, and the next step (every character that isn't a-z or 0-9 becomes a dash) cut them out of the word. Fix: spell them out first (œ -> oe, æ -> ae, ß -> ss). Test: `scriptToPage.test.ts`, "spells out letters that have no accent to remove (œ, æ, ß)".

**2. A pause line in the voiceover left a lone "." on the page.** ElevenLabs scripts use "..." for pauses, sometimes on a line of their own. `cleanVoiceLine` turns a "..." at the end of a line into a period, so a line that was ONLY "..." became ".", and `buildPage` kept it as a paragraph (its filter only drops empty text). Fix: a line made only of dots and "…" now returns "", which `buildPage` already drops. Tests: "turns a line that is only a pause into nothing" and "leaves no stray "." paragraph in the page for a pause line".

**Tests added (76 -> 119).** Pasted YouTube addresses that must be refused (`youtu.be/...`, `watch?v=...&t=30s`, `/shorts/`, `/embed/`, a space in front), `answer_at` edges and a round trip with `clockTime`, SEO edges (a `SITE_URL` with `?query` or `#part`, text of exactly 160 characters, one giant word, an empty sitemap), related and random questions with only one or two questions on the site, slugs for titles with symbols or no letters at all, scripts saved with Windows line endings, a missing closing ```, and links listed twice.

**Needs your choice (not changed).** `SITE_URL=wondered.ca` (without `https://`) is not a full address, so the site quietly uses the placeholder `https://wondered-site.vercel.app` instead. Adding `https://` in front by itself would be friendlier, but it changes a rule you set ("better a working placeholder than a broken build"), so it's your call. A test pins today's behaviour.

### Try it yourself
In `scriptToPage.test.ts`, add a test for `slugify('Ça coûte 5 $ ?')`. Write what you expect first. Then try the Turkish dotted capital `İ`: what does `toLowerCase()` give, and does the slug still look right?

## Bug hunt 2: the screens (Dec 2026)

The first hunt checked the pure helpers in `src/lib`. This one checked the code that runs in the visitor's browser: the small `<script>` parts of the components and pages. Three bugs found. A browser can't run inside the tests, so where possible the decision moved into a pure, tested function, and the rest is explained in a comment next to the fix.

**1. Back could bring a page back in the wrong theme.** Browsers keep recent pages in memory (the "back/forward cache") and show them again instantly when you press Back, WITHOUT running their scripts again. So: switch to dark on a question page, press Back, and the home page came back light, the way you left it. Clicking the toggle there then made it "dark" again, which looked broken. Fix: `ThemeToggle.astro` listens for `pageshow` (it fires on those cached returns too, with `event.persisted` true) and re-applies the saved choice. The rule "saved choice wins, otherwise follow the computer" is now a pure function, `resolveTheme` in `src/lib/theme.ts`. The inline script in `Base.astro` can't import it (it has to run before the page is drawn), so it keeps its own copy of the same rule, with a comment to change both together. Tests: `theme.test.ts`.

**2. The slider's sentence could disagree with the slider.** Browsers put a slider back where you left it when you reload (Firefox) or come back with Back (Chrome), but they don't fire the `input` event for that. `SliderDemo.astro` only redrew on `input`, so the page could show the slider at 600 nm next to the build-time sentence about 450 nm. Fix: draw once when the component starts, from whatever value the slider really has. Checked by reasoning, see the comment in the file.

**3. A double click on "Send my question" could send it twice.** The form posts to Formspree the normal way. A second click (or Enter pressed twice) before the browser has left the page sends a second request, so you'd get the same suggestion in two emails. Fix: a small script on `suggest.astro` ignores a second send within 5 seconds (`isDoubleSubmit` in `src/lib/formspree.ts`, tested), and forgets the last send when you come back with Back, so a new question isn't blocked. The form still works without JavaScript. Tests: `formspree.test.ts`, "stops a second send a moment after the first (double click, Enter twice)" and 3 more.

**Tests added (119 -> 126).** 3 for `resolveTheme` (saved choice, nothing saved, an old or broken saved value) and 4 for `isDoubleSubmit` (first send, second send inside the window, after the window, a clock moved backwards).

**Looked at, nothing to fix.** Nothing on the site puts text into the page with `innerHTML` or `set:html`: the quiz, the slider and the video all use `textContent` or Astro's normal `{...}`, which escapes text. The quiz locks its buttons after the first click, the "Play" button listens only once, and the Random button never sends you to the page you're on. Search results arriving out of order are handled inside Pagefind's own components.

**Small things you may want to decide (not changed).** A question made only of spaces passes the form's `required` check and reaches Formspree empty. After a quiz answer, the buttons are disabled, so a keyboard user's focus jumps back to the top of the page; `aria-disabled` instead of `disabled` would keep their place, but it changes how the buttons look and behave.

### Try it yourself
Open any question page, switch the theme, click a link, then press Back. Now open DevTools, Application panel, "Back/forward cache" section, and click "Test back/forward cache" to see if the browser could keep the page. Then read the `pageshow` part of `ThemeToggle.astro` and explain in one sentence why a normal page load doesn't need it.

Follow-ups: the suggest form refuses a question made only of spaces (`required` lets them through, so the script checks `trim()` and uses `setCustomValidity`), and after a quiz answer keyboard focus moves to the explanation instead of falling to the top of the page.

## Map of the code (Dec 2026)

Read the files in this order. The function in brackets is the one to read first.

1. `src/content.config.ts`: the checklist every question file must pass before the site builds (the `questions` schema).
2. `src/content/questions/why-is-the-sky-blue.mdx`: one real question page, to see what the schema checks.
3. `src/lib/categories.ts`: the six categories, their labels and colours (`isCategory`).
4. `src/layouts/Base.astro`: the frame around every page: head tags, header, footer, the dark-mode script (the inline `<script>`).
5. `src/pages/index.astro`: the home page, the list of every question.
6. `src/pages/questions/[slug].astro`: one template that becomes one page per question (`getStaticPaths`).
7. `src/lib/discovery.ts`: related questions and the random button (`relatedQuestions`).
8. `src/lib/youtube.ts` with `src/components/YouTubeEmbed.astro`: the video that only loads on click (`answerAtSeconds`).
9. `src/lib/quiz.ts` with `src/components/QuizCheck.astro`: the "Did it stick?" question (`quizProblem`).
10. `src/lib/demos.ts` with `src/components/SliderDemo.astro`: the slider demos inside MDX pages (`rayleighRelativeToRed`).
11. `src/lib/seo.ts`: descriptions, full addresses and the sitemap (`metaDescription`).
12. `src/lib/og.ts` with `src/pages/og/[slug].png.ts`: draws each page's share image (`titleLayout`).
13. `src/lib/theme.ts` with `src/components/ThemeToggle.astro`: the light/dark switch (`resolveTheme`).
14. `src/pages/suggest.astro` with `src/lib/formspree.ts`: the suggestion form (`isDoubleSubmit`).
15. `src/lib/scriptToPage.ts` with `scripts/script-to-page.mjs`: turns a video script into a draft page (`parseScript`).

## Bug hunt 3: data and time (Dec 2026)

Third pass, with two questions: what happens with many questions (thousands), and are dates right all the way from a question file to the sitemap?

**1. An impossible date in a question file quietly became another date (`src/lib/dates.ts`).** The front matter is read as YAML, and YAML builds the date with the same roll-over rule as JavaScript's `Date`: `date: 2026-02-30` becomes March 2, and `2026-13-01` becomes January 1, 2027, without any error. The schema (`z.coerce.date()`) only ever sees the finished March 2, so it can't complain. The page then said "Published 2026-03-02" and the sitemap told Google the same. A time with a zone (`2026-11-05T22:00:00-05:00`) also slid to the next day, because dates are shown in UTC. The test "evidence: the front matter reader turns Feb 30 into Mar 2" shows it with Astro's own reader. Fix: `frontmatterDateProblem` reads the `date:` line as TEXT, before YAML touches it, and `isRealDateKey` checks it is a real day written `YYYY-MM-DD` (it builds the day and checks it reads back the same, so Feb 30 fails). A test runs it on every question file and on the template, so `npm test` (and GitHub Actions on every push) names the file. Why a test and not the build: by the time the build's schema runs, the text is gone.

Checked and fine (tests added): a sitemap of 5,000 questions has one `<url>` each with the right day across month and year ends, in about 20 ms; a template date is the same day in the sitemap whatever the build computer's time zone; with 3,000 questions, related questions are the 3 newest of the category (never the page itself), and working them out for every page takes about 0.1 s; the Random button can reach the first and the last question.

Tests: 126 before, 135 after.

**Needs your choice (not changed).** The Random button puts the list of every question's address in every page (about 35 bytes each, so about 35 KB per page at 1,000 questions, much less once compressed). Fine for a long time; past a few thousand questions, a small `/random.json` file fetched on click would be lighter. And the index numbers ("01", "02"...) get a third digit at question 100, so they stop being all the same width.

### Try it yourself
In the browser console, type `new Date(Date.UTC(2026, 1, 30)).toISOString()`. Which day do you get, and why? Then write `isRealDateKey('2100-02-29')` in a test: is 2100 a leap year? Guess first (hint: years divisible by 100 are not, unless divisible by 400).

## Bug hunt 4: fuzzing (Dec 2026)

Fourth pass, with a new tool: **fuzzing**. Instead of writing each test input by hand, a small program makes thousands of strange ones (random scripts, emoji, right-to-left text, lone `{` and `<`, thousands of spaces, numbers with 400 digits) and checks simple rules on every answer: never crash with a `TypeError`, a slug is always a valid file name, a draft page never contains raw `{`, `}` or `<`, nothing takes more than 50 ms on 10 KB of text. The random numbers come from a **seeded** generator (mulberry32), so every run throws the same inputs and a failure can be replayed. Tests: `src/lib/fuzz.test.ts`.

**1. A voiceover line starting with "export" or "import" broke the whole build (`src/lib/scriptToPage.ts`).** MDX files can import components with a line like `import Demo from '...'`, so MDX reads ANY paragraph that starts with the word `import` or `export` as JavaScript. A voiceover line such as "export prices went up..." made `npm run build` stop with "Could not parse esm with oxc", which doesn't point at the real cause (checked with a real build: `export` alone on its line breaks it too). Fix: `escapeMdx` writes the first letter as an HTML code, `&#101;xport`, the same trick it already used for `{` and `}`. The page still shows "export" (checked in the built HTML).

**2. Some letters vanished from slugs (`slugify`).** "How did Ørsted find magnetism?" gave `how-did-rsted-find-magnetism`. Like œ and ß (already handled), the letters ø, ł, đ and the dotless ı are letters of their own, so NFD can't split them into "letter + accent", and the next step deleted them. Fix: spell them out (o, l, d, i).

**3. A line full of spaces was slow to clean (`cleanVoiceLine`).** Both regexes started with `\s*` ("any spaces"). On a line with thousands of spaces and no "...", the regex engine retried from EVERY space, each time reading all the spaces again: 10,000 spaces took 0,07 s and 20,000 took 4 times longer (that's what "quadratic" means: double the input, 4 times the work). Fix: the same rules with plain string steps (`endsWith`, `split('...')`, `trimStart`/`trimEnd`) that read each character once. A fuzz test compares the new version with the old one on 3,000 random lines: same answer every time.

**4. `answer_at` accepted times too big to be real (`src/lib/youtube.ts`).** `answer_at: 1e21` is a whole number, so it passed, and the button would show "277777777777777800:46:40". With 400 digits of minutes the seconds became `Infinity` and the button would show "Infinity:NaN:NaN". Fix: the seconds must be a "safe" integer (`Number.isSafeInteger`), so the build stops with the usual clear `answer_at` message instead.

Checked and fine: `parseScript` on 4,000 random scripts (every failure is one of its plain messages), the Sources link pattern (no slow cases), `resolveSiteUrl`, `metaDescription` (never over 160), `formspreeAction` (only letters and digits get through), the share image SVG (titles are escaped), `isRealDateKey`.

Tests: 135 before, 143 after.

### Exercise
In the browser console, time this: `console.time('a'); ('a' + ' '.repeat(20000) + 'b').replace(/\s*\.\.\.\s*/g, '… '); console.timeEnd('a')`. Then try 40,000 spaces. How much longer did it take, and why is that not 2 times? Then write `split('...')` by hand on `"wait ... what"` and say which piece gets `trimEnd` and which gets `trimStart`.

## Accessibility pass 2 (Dec 2026)

The automatic checker (axe) already passed on every built page. This pass reads each interactive piece the way a keyboard or screen reader user meets it.

- **Slider demo (`SliderDemo.astro`).** The sentence under the slider was itself a live region, so a screen reader read a whole sentence on every arrow key press or drag step. Now the visible line just changes, and a hidden copy is read once the slider rests for 600 ms. The slider also says its unit: `aria-valuetext` gives "455 nm" instead of a bare "455" (`sliderValueText` in `lib/demos.ts`, tested). The colour bar is marked `aria-hidden`, since the sentence says the same thing in words.
- **Quiz (`QuizCheck.astro`).** After answering, the right choice was shown by a green border and a wrong pick by a red one: colour only. Now each gets words too, "✓ right answer" / "✗ your answer" (`quizMarks` in `lib/quiz.ts`, tested). The explanation was read twice (it had the focus AND was a live region); now only the focus reads it.
- **YouTube embed.** "Play the video" disappears when the video loads, which dropped the keyboard focus to the top of the page. The focus now goes to the video itself.
- **Theme toggle.** Its `aria-label` ("Toggle dark mode") hid the visible word "Dark". People using voice control say what they see ("click Dark"), so the name must contain it. Now it is "Switch to Dark mode" (the extra words are `sr-only`).
- **Suggest form.** Name and email have `autocomplete="name"` / `"email"`, so phones and password managers can fill them in.

Checked and left alone: Pagefind's search already reads the number of results out loud itself (it has its own debounced live region); the header, skip link and focus ring were fine; every animation is inside `prefers-reduced-motion: no-preference`.

Tests: 143 before, 147 after.

### Review fixes

- **"Jump to the answer" keeps its focus.** Pressing it before Play also loads the video, and the video used to grab the focus. Now the video takes it only if Play had it.

### Exercise
On a page with the slider, turn on a screen reader and move the slider with the arrow keys, fast. Count how many sentences you hear. Then, in `SliderDemo.astro`, change `SPEAK_AFTER_MS` to `0` and try again. Which one would you rather use, and why?

## Critic pass (Dec 2026)

**Numbered lists have their numbers back.** "The chain reaction" on the onion page is a `1. 2. 3.` list in the .mdx file, but the page showed three lines with no numbers. Tailwind removes the style of every list; the template gave it back to bullet lists (`ul`) and forgot numbered ones (`ol`).

**Concept: a CSS reset.** Tailwind starts by removing the browser's own styles (heading sizes, bullets, numbers), so you only see what you ask for. Text written in Markdown has no classes, so its parent must style it: `[&_ol]:list-decimal` means "every `ol` inside me gets numbers".

**File:** `src/pages/questions/[slug].astro` (two classes on the long answer's box). No new test: it's layout only, checked in the browser.

### Exercise
Write a `> quote` in an .mdx file and look at the page. It looks like a normal paragraph: which class would you add to that same line to give `blockquote` a left border?

## Design pass 3 (Dec 2026)

- **Search looks like the site.** Pagefind's box had round corners, was 36px tall and wrote "No results" at 12px. Five more `--pf-...` variables in `global.css` give it square corners, a 44px box and readable sizes. A result's excerpt wraps instead of being cut to 1 line (Pagefind has no variable for that, so it is one small rule with `!important`). A line under the results ("Not there? Suggest it...") means an empty search still leads somewhere.
- **The end of a question page.** Sources show a lighter address ("en.wikipedia.org/wiki/Ice", from `sourceLabel`) on 44px-tall lines, the date is in words ("November 4, 2026"), and a page with no related question ends with "See every question" instead of just stopping.
- **The slider and the quiz.** The slider's bar uses printed-pigment colours (each at least 2.5:1 against the bar's track in both themes, checked by a test) and square ends, and its box is as wide as the text. The quiz answers are stacked: three answers in two columns left one alone.
- **The footer's line** is now as wide as the other lines on the page (it stuck out 16px on each side).

**Concept: a label must not say more than you know.** It is tempting to turn an address into a title ("Rayleigh scattering"). But the last part of `spaceplace.nasa.gov/blue-sky/en/` is "en": a guess can be wrong, and a wrong source label is worse than a plain one. `sourceLabel` only removes what carries no information (https://, www., the last slash).

**Files:** `src/lib/sources.ts` and `sources.test.ts` (new, 6 tests), `src/lib/demos.test.ts` (1 test; 147 before, 154 now), `src/pages/questions/[slug].astro`, `src/pages/search.astro`, `src/styles/global.css`, `src/components/SliderDemo.astro`, `src/components/QuizCheck.astro`, `src/lib/demos.ts`, `src/layouts/Base.astro`.

### Exercise
In Node, run `decodeURI('%C3%A9')` and then `decodeURI('%E0%A4%A')`. One gives a letter, one throws. Find the line in `sources.ts` that keeps the second kind from stopping the build, and the test that proves it.
