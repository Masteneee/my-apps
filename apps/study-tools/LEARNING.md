# LEARNING.md: Révise (study-tools)

## Stage 1: Courses + flashcards (2026-12-04)

### What we built
A French flashcard app. You log in, make courses, put decks in them, write cards with Markdown and LaTeX math, and review a deck with the keyboard. Like media-log, it has two backends behind one interface: Supabase (when keys are in `.env.local`) and a demo mode that saves everything in your browser. The database tables live in the same Supabase project as media-log, with a `study_` prefix so names never collide.

Two calls I made on my own (you said not to wait for questions): the app is called **Révise** (rename it anytime in `components/NavBar.tsx` and `app/layout.tsx`), and courses don't have a color yet (the plan lists one; it's cosmetic and easy to add in Stage 3 when the focus stats need it).

### New concepts

**KaTeX (new dependency).** KaTeX turns LaTeX like `\frac{x^3}{3}` into real math on the page. We use it because writing a math renderer ourselves would take weeks, and it's the fastest one (it renders in one pass, no flicker). It's the only new library this stage. It runs with `trust: false`, which means a card can't use LaTeX commands that make links or load things, and `maxSize`/`maxExpand` stop a card from making giant or endless output.

**Tokenizing text instead of using innerHTML.** `lib/study/rich-text.ts` reads the card text and cuts it into pieces ("tokens"): plain text, bold, italic, code, line break, math. React then draws each piece as a normal element. Because plain text always goes through React, a card that says `<script>` is shown as those letters and never runs. The only HTML we insert directly is KaTeX's own output, which it builds itself from the math. This is the main defense against XSS (someone sneaking code into a page).

**Row Level Security with parent checks.** Each `study_` table has a `user_id` column that defaults to `auth.uid()` (the logged-in person). The policies say "you can only see or change rows where `user_id` is you". On top of that, adding a card checks that the deck is yours, and adding a deck checks the course is yours, so nobody can attach a card to someone else's deck even by guessing its id. The test file reads the SQL and fails if a policy is missing or ever says `using (true)`.

**Salted password hashing in demo mode.** Demo mode keeps accounts in `localStorage`. Instead of the password itself, it stores `SHA-256(salt + password)`, where the salt is random per account. A hash is a one-way scramble: you can check a password matches, but you can't turn the hash back into the password. The salt means two people with the same password get different hashes. It's still demo-only (anyone with your computer can read localStorage), which is why the yellow strip says not to use a real password.

**A review session as pure functions.** `lib/study/review.ts` doesn't know about React. `startSession` shuffles cards, `answer` records a grade and returns a new session, `keyAction` turns a key press into an action. Because they only take values and return values, the tests can play a whole session in a few lines. Stage 2 replaces the "see each card once" rule with SM-2 spaced repetition in the same style.

**Async route params (Next.js 16).** In `app/paquet/[id]/page.tsx`, `params` is a Promise: you `await params` to get the id. Newer Next.js does this so a page can start rendering before it knows everything.

### Files
- `lib/study/types.ts`: the shapes of Course, Deck, Card, Review and the `StudyStore` interface.
- `lib/study/validation.ts`: length limits and cleanup for names, course codes (uppercased) and card text.
- `lib/study/rich-text.ts`: card text to tokens, and math to KaTeX HTML.
- `lib/study/review.ts`: the review session (shuffle, flip, grade, "À revoir" goes back to the end, keyboard shortcuts).
- `lib/study/mock.ts` / `supabase.ts` / `index.ts`: the demo store, the Supabase store, and the one that picks between them.
- `lib/study/study.test.ts`: 20+ tests: validation, store, rich text (including the XSS tests), review, and the RLS check on the SQL file.
- `lib/auth/*`: login, copied from media-log's pattern, translated to French, with salted hashes.
- `supabase/migrations/20261204100000_study_tables.sql`: the 4 tables, indexes, RLS policies.
- `components/*View.tsx`: the screens (courses list, one course, one deck with the card editor, review).
- `components/RichText.tsx`: draws the tokens; the only place KaTeX HTML is inserted.
- `app/*`: the URLs. `next.config.ts` adds security headers (no framing, no sniffing, strict referrer).
- `.github/workflows/study-tools.yml`: lint, tests and build on every push.

### Exercise
Add underline support: `__texte__` should show underlined. In `rich-text.ts`, add an `"underline"` token next to `"bold"`, draw it with `<u>` in `RichText.tsx`, and add a test in `study.test.ts` that checks `__a__` gives one underline token (and that `<u>` typed by hand still shows as text).

## Stage 2: Spaced repetition + exam mode + import (2026-12-04)

### What we built
"Réviser" no longer shows every card every time. Each deck now has a plan for today: the cards that are due, plus up to 20 new ones. Cards you know well come back after days or weeks; cards you miss come back tomorrow. Each course can hold exam dates, and when an exam is coming, no card is allowed to wait past the day before it. You can also import a whole deck from a CSV file or an Anki "Notes in Plain Text" export, with a preview before anything is saved. If you want to cram anyway, "Tout revoir" reviews the whole deck.

Calls I made on my own: 20 new cards a day (Anki's default), the 4 buttons map to SM-2 grades 1, 3, 4 and 5, and the ease is capped at 5 and the wait at 10 years so nothing grows forever (the database has the same limit on ease).

### SM-2, step by step
SM-2 is the algorithm behind SuperMemo and (a version of) Anki. It's in `lib/study/sm2.ts`, function `nextState`. Every card keeps three numbers: how many good answers in a row (`repetitions`), the current wait in days (`intervalDays`) and how easy the card is for you (`ease`, starts at 2.5).

1. **Turn your button into a grade `q` from 0 to 5.** "À revoir" = 1, "Difficile" = 3, "Bien" = 4, "Facile" = 5.
2. **Update the ease** with the formula `ease + (0.1 - (5 - q) × (0.08 + (5 - q) × 0.02))`. With q = 5 it adds 0.1, q = 4 keeps it, q = 3 removes 0.14, q = 1 removes 0.54. It never goes under 1.3, because below that a card would come back so often it gets annoying.
3. **If q is below 3, it's a fail:** repetitions go back to 0 and the wait is 1 day.
4. **Otherwise it's a pass:** the 1st pass waits 1 day, the 2nd waits 6 days, and after that the wait is the old wait × ease (rounded).

A card answered "Bien" every time (ease stays 2.5):

    review 1: wait 1 day
    review 2: wait 6 days
    review 3: 6 × 2.5 = 15 days
    review 4: 15 × 2.5 = 37.5 ≈ 38 days

We don't store the state of each card. We store every answer (`study_reviews`), and `stateFromReviews` replays them in order to get today's state. The history is never lost, and the rules can change later without breaking old data.

### New concepts

**Pure functions with "today" passed in.** Nothing in `sm2.ts` reads the clock. Every function takes `today` as a `"YYYY-MM-DD"` string, which is what lets the tests jump 40 days into the future in one line. `addDays` works in UTC so a time zone change can't move a day, and `localDate` turns a review's timestamp into YOUR date, so a review at 11 PM in Québec counts for that day.

**Exam mode (`dueDate`).** Normally a card is due on `last review + wait`. If an exam is coming, the due date is capped at the day before the exam, so every card gets one last look. Two edge rules: never the same day you just reviewed it, and once the exam is past, the normal schedule comes back. The exam used is the first one on or after today (`nextExam`).

**A daily plan (`planDeck`).** It takes all the deck's cards and reviews and sorts them into: due today (most overdue first), new (up to 20, or more when an exam is close, see "Exam mode shows every card" at the end; minus the new ones you already started today), learned (waiting), and the date the next card comes back. The deck page and the review page both use it, so they always agree.

**Parsing CSV by hand (`lib/study/csv.ts`).** A CSV line can't just be split on commas, because `"a, b",c` is two cells, not three. `parseRows` reads one character at a time and remembers whether it's inside quotes (`""` inside quotes means one `"`). `detectDelimiter` looks at the first lines and picks tab, `;` or `,` (Anki uses tabs, Excel in French uses `;`). Lines starting with `#` (Anki's settings) and a header row like `recto,verso` are skipped. No library: the job is small and this way you can read every line of it.

**Removing only known HTML tags.** Anki exports contain bits of HTML like `<b>` or `<div>`. A first version removed everything between `<` and `>`, and a test caught that it ate math like `x < 3 et y > 2`. Now only a fixed list of formatting tags is removed, `<br>` and `</div>` become line breaks, and entities like `&lt;` are decoded. The text still goes through the safe renderer from Stage 1, so even an import full of `<script>` only shows as letters.

**Limits on imports.** At most 2000 cards and 1 MB per file, each card goes through `checkCard` (same rules as typing one), and the inserts go 500 rows at a time. A bad file can't freeze the page or send a giant request.

### Files
- `lib/study/sm2.ts` (new): SM-2, exam mode, the daily plan.
- `lib/study/csv.ts` (new): CSV and Anki import.
- `lib/study/sm2.test.ts` (new): tests for both (ease, waits, fails, caps, exam edge cases, the daily limit, quotes in CSV, the `x < 3` case).
- `lib/study/types.ts`: `Review` gained `intervalDays` and `ease`; the store gained `setExamDates`, `createCards`, `recordReview(..., schedule)` and `listReviews`.
- `lib/study/validation.ts`: `checkExamDates` (real dates only, no duplicates, at most 20, same as the database).
- `lib/study/mock.ts`, `lib/study/supabase.ts`: the new store methods for demo mode and Supabase. `listReviews` joins reviews to their cards (`study_cards!inner(deck_id)`) and reads them 1000 at a time.
- `components/CourseView.tsx`: the "Examens" section.
- `components/DeckView.tsx`: today's plan and the import box with its preview.
- `components/ReviewView.tsx`: the queue now comes from `planDeck`; each answer saves the new wait and ease.
- `app/paquet/[id]/reviser/page.tsx`: `?tout=1` reviews every card.
- No database change: Stage 1 already had `exam_dates`, `interval_days` and `ease`.

### Quiz
1. A card has ease 2.5, 3 good answers in a row and a wait of 15 days. You press "Difficile" (q = 3). What are the new ease and wait?
2. Your exam is on 2026-12-20. A card was reviewed on 2026-12-10 with a wait of 38 days. When is it due?

Answers

1. Ease: 2.5 - 0.14 = 2.36. Wait: 15 × 2.36 = 35.4, rounded to 35 days.
2. Normally 2027-01-17, but the exam caps it at the day before: 2026-12-19.

### Exercise
Add a "Facile" bonus like Anki's: when q = 5, multiply the new wait by 1.3. Change `nextState` in `sm2.ts`, then add a test in `sm2.test.ts` that checks a card with 2 good answers, a wait of 6 and ease 2.5, answered "Facile", gets `Math.round(6 × 2.6 × 1.3)` = 20 days. Run `npx vitest run` and look at which old tests change, and why.

## Stage 3: Focus timer + anti-procrastination (2026-12-04)

### What we built
A "Concentration" page (`/concentration`, link at the top once you're logged in). You pick a course (or none) and start one of two timers. "Juste 5 minutes" is the main button: the hardest part of studying is starting, and five minutes feels easy. When the 5 minutes end, the page offers 20 more, which makes one full pomodoro. "Pomodoro" is the classic 25 minutes, then a 5-minute break message. "Arrêter" saves the whole minutes you did, so stopping early still counts. Under the timer, "Ta semaine" shows minutes per course since Monday as bars, and your streak: days in a row with at least one session, plus your record. Each course page also shows this week's focus time and a "Juste 5 minutes" button for that course. Finally, the Shorts blocker extension (apps/shorts-blocker) hears when a session runs and blocks every site until it ends.

Calls I made on my own: sessions under a minute are not saved; a session is capped at 180 minutes (the database has the same check); weeks start on Monday; a streak stays alive until the end of today (if you studied yesterday but not yet today, it still counts); the streak text never scolds: with no streak it says "Une session aujourd'hui en commence une."

### New concepts

**Time from an end date, not from ticking.** A tempting timer is "every second, subtract 1". But browsers slow down timers in background tabs, so after 25 real minutes that counter might say 21. Instead we save the end time (`endsAt`) once, and every second we compute `endsAt - now` (`msLeft` in `lib/study/focus.ts`). The tick only decides how often the screen updates, never the time itself. The clock rounds up (`formatClock`), so it shows 0:00 only at the real end.

**Saving the timer in localStorage.** The running timer (kind, course, start, end) is saved in the browser under `study-tools:focus-timer:<your id>`. Refresh the page or close the tab by accident, and the timer comes back. If it ended while the tab was closed, the page saves the session on its next load. What we read back goes through `cleanTimer`, which refuses anything odd (wrong kind, a 10-hour "pomodoro", a start in the future): a broken value must never block the page.

**Week stats and streaks.** `minutesThisWeek` adds the minutes per course from Monday to today, biggest first. `focusStreak` makes a sorted list of the days you studied, then walks through it: if a day is exactly one day after the previous one, the run grows; otherwise it restarts at 1. The longest run is the record. All of it uses your local date (`localDate` from Stage 2), so a session at 11 PM counts for that day.

**Talking to a browser extension (postMessage).** A web page can't call an extension directly. But an extension's content script runs inside the page and shares its `window`. So Révise does `window.postMessage({ source: "revise-focus", until }, location.origin)` (`lib/study/focus-signal.ts`), and the extension's script listens for it. The page also writes the end time on `<html data-revise-focus="...">` in case the extension loads after the message was sent, and repeats the message every 20 seconds. If the extension isn't installed, nobody listens and nothing happens.

**A database rule with no "update".** Sessions can be read, added and deleted by their owner, but never changed (`grant select, insert, delete`, no `update`). A session is a record of something that happened; nothing in the app needs to edit one, so the database doesn't allow it. Supabase gives new tables every right by default, which is why the migration starts with `revoke all ... from anon, authenticated` (a test caught that update was still allowed before that line).

### Files
- `supabase/migrations/20261204300000_study_focus.sql` (new): the `study_focus_sessions` table, its checks (1 to 180 minutes, no start in the future) and its 3 rules (read, add, delete your own; a course you name must be yours).
- `supabase/tests/focus.sql` (new): 9 checks of those rules with two pretend people, run by `tools/supabase-test/run.sh apps/study-tools`.
- `lib/study/focus.ts` (new): the timer and the stats, pure functions only.
- `lib/study/focus.test.ts` (new): tests for the timer, saving, `cleanTimer`, the week, the streak, the demo store and the migration's rules.
- `lib/study/focus-signal.ts` (new): the message to the Shorts blocker.
- `lib/study/types.ts`, `validation.ts`, `mock.ts`, `supabase.ts`: the store gained `recordFocusSession` and `listFocusSessions`; `checkFocusSession` has the same limits as the database; deleting a course in demo mode deletes its sessions (the database does it with `on delete cascade`).
- `components/FocusView.tsx`, `app/concentration/page.tsx` (new): the page.
- `components/NavBar.tsx`: the "Concentration" link. `components/CourseView.tsx`: this week's focus time for the course.

### Quiz
1. You start a pomodoro at 14:00, switch tabs, and Chrome slows the page's timer to one tick a minute. What does the clock show when you come back at 14:10, and why?
2. You studied on Monday, Tuesday and Thursday. It's Friday morning and you haven't studied yet. What are your current streak and your record?

Answers

1. 15:00. The clock is `endsAt - now` = 14:25 - 14:10, computed fresh at each tick; how many ticks happened doesn't matter.
2. Current 1 (Thursday, still alive because Friday isn't over), record 2 (Monday and Tuesday).

### Exercise
Add a "long break": after 4 completed pomodoros in the same day, the end message should say to take 15 minutes instead of 5. Write a pure function `breakMinutes(sessions, today)` in `focus.ts` that counts today's completed sessions of 25 minutes or more and returns 15 every 4th one, else 5. Test it in `focus.test.ts` first, then use it in `EndedMessage` in `FocusView.tsx`.

## Stage 4: Practice generators + explanation levels (2026-12-05)

### What we built
A new "Exercices" page (link at the top, no account needed). Four generators make endless exercises with random numbers: **Intégration par parties** (polynomial times e^x, sin, cos, or ln), **Substitution** (powers, x(x²+a)^n, sin·cos^n, e^x/(e^x+b)), **Stœchiométrie** (grams to moles to moles to grams with a balanced equation) and **Concentrations et conversions** (mol/L, the mass to weigh, km/h to m/s). Chemistry answers are typed and checked (within 1 %, comma or dot both work). Calcul answers are done on paper and compared with the solution. Every solution comes in three versions, **Rapide**, **Standard** and **Pas à pas**, and "Je n'ai pas compris" opens the next, more detailed one. This is the first half of your explanation-levels idea (PLAN 5.7); the second half, explanations on your own cards, comes with Stage 5.

Calls I made on my own:
- No math library. The plan said "use a math library to verify answers"; instead, each Calcul exercise carries its integrand and its answer as JavaScript functions, and a test checks, for 150 random exercises of every kind and 7 values of x, that the derivative of the answer equals the integrand. Same proof, no 500 KB dependency.
- Calcul answers aren't typed: checking a typed formula needs a formula parser (that's where a library would earn its place). Doing it on paper is also closer to the exam.
- Molar masses rounded to 2 decimals, answers to 3 significant figures.
- The levels are remembered per subject, only in your browser. Nothing counts how often anyone asks for more detail, and the labels describe the explanation ("Chaque petite étape, avec le pourquoi"), never the student. A test checks the labels never contain words like "faible", "moyen" or "%".
- "Deploy" (the last line of Stage 4 in PLAN.md) waits for your go.

### New concepts

**A seeded random generator.** `Math.random()` gives different numbers every time and can't be replayed. `seeded(42)` in `lib/practice/random.ts` gives the SAME list of "random" numbers every time you start it with 42. The seed is in the address (`/exercices/parties?graine=42`), so a refresh keeps your exercise, you can send the link to a friend, and tests always see the same exercises.

**Checking calculus with numbers.** If F is a primitive of f, then F'(x) = f(x). A computer can estimate F'(x) without algebra: (F(x + h) − F(x − h)) / 2h with a tiny h. The test does that at 7 points for 150 exercises of each kind. If one coefficient in a formula were wrong, the numbers wouldn't match.

**Fractions without decimals.** `1/3` in JavaScript is 0.3333..., which would print badly. `lib/practice/tex.ts` keeps fractions as two whole numbers (`{ n: 1, d: 3 }`), simplifies them with the greatest common divisor, and writes them as `\frac{1}{3}`. `texTerms` writes sums the way a teacher would: no "1x", no "0x", no "+ -3".

**String.raw for LaTeX.** In a normal JavaScript string, `\f` is a special invisible character (form feed), so `"\frac"` breaks. `String.raw` keeps backslashes as they are. A browser test caught one place where a normal string had slipped inside, so a test now fails if any exercise text contains one of those invisible characters.

**Québec number format.** `Intl.NumberFormat("fr-CA")` writes 1234,5 as "1 234,5". Inside LaTeX, the comma needs braces (`12{,}3`), or it gets an extra space after it. Typed answers accept "12,5", "12.5" and "1 250".

### Files
- `lib/practice/types.ts`: what an exercise and a generator are.
- `lib/practice/random.ts`: the seeded random numbers.
- `lib/practice/tex.ts`: fractions, LaTeX sums, Québec numbers, "close enough".
- `lib/practice/levels.ts`: the three levels, their wording, "more detail", the saved choice.
- `lib/practice/calculus.ts`, `lib/practice/chemistry.ts`: the generators, with the solution at three levels.
- `lib/practice/index.ts`: the list of generators. **To add a subject:** write a file that exports a `Generator` (copy `conversionGenerator` as a model) and add it to the list there.
- `lib/practice/practice.test.ts`: 17 tests (derivatives, chemistry by hand, levels from short to long, the no-labels-about-students rule).
- `app/exercices/page.tsx`, `app/exercices/[id]/page.tsx`, `components/PracticeView.tsx`: the pages.
- `components/NavBar.tsx`: the "Exercices" link (smaller text on phones so 4 links fit).

### Quiz
1. Why does `/exercices/parties?graine=42` show the same integral every time, but "Nouvel exercice" shows a new one?
2. You type "36.1" and the right answer is 36,11 g. Is it accepted? And 37?

Answers

1. The seed 42 always produces the same random numbers, so the same exercise. "Nouvel exercice" puts a new seed in the address.
2. 36.1 yes (dot and comma both work, and it's within 1 %). 37 no: it's 2,5 % away.

### Exercise
Add a fifth generator for Chimie: dilution, `c1 × V1 = c2 × V2`. Make `dilution.ts` with a `Generator` that picks c1, V1 and c2 and asks for V2 (in mL), with the three levels. Add it to `index.ts`, then add a test in `practice.test.ts` that checks `c1 × V1` equals `c2 × V2` for 50 seeds. Open `/exercices` to see it in the list.

## Stage 5.1: Answer before you flip (2026-12-05)

### What we built
In review mode, "Voir la réponse" became "J'ai ma réponse". Before flipping you can type your answer in a box (optional), or just answer in your head and press the button, Entrée or Espace. After the flip, what you typed shows above the card's answer, so you compare the two before grading yourself. If it's exactly the card's answer (ignoring accents, capitals and punctuation), a small "Même réponse que la carte" appears. You still choose the grade: a typed answer can be right in other words.

### New concepts

**The testing effect.** Trying to remember something before seeing it makes the memory stronger than reading it again, even when your try is wrong. The button's new name asks for that try. Typing is optional on purpose: on a phone, typing every answer would make people quit.

**Comparing answers fairly (`normalizeAnswer` in `lib/study/review.ts`).** `"Électron "` and `"électron"` are different strings for a computer. We first split letters from their accents with `normalize("NFD")` (é becomes e + ´), delete the accents, put everything in lowercase, and replace anything that isn't a letter or a digit with one space. Both become `"electron"`, and then they're equal.

**Keyboard shortcuts vs. typing.** The page listens to Espace to flip the card. In the answer box, Espace must type a space instead. The listener now ignores keys pressed inside an input (`event.target.closest("input, textarea")`), and Entrée in the box sends the form, which flips the card.

### Files
- `lib/study/review.ts`: `normalizeAnswer` and `sameAnswer`.
- `lib/study/study.test.ts`: tests for them (accents, capitals, Markdown, empty answers).
- `components/ReviewView.tsx`: the answer box, "J'ai ma réponse", and your answer shown after the flip.
- `components/NavBar.tsx`: a bit less space between links on phones (checked at 360 px wide).

### Quiz
1. You type "La Mitochondrie!" and the card says "mitochondrie". Does "Même réponse" appear?
2. Why isn't the grade chosen automatically when the answers match?

Answers

1. No: "la mitochondrie" and "mitochondrie" differ by the word "la". Only accents, capitals and punctuation are ignored. (You'd still grade yourself "Bien".)
2. Because a right answer can be written in other words ("charge négative" vs "électron"), and the computer can't judge that. Grading yourself also makes you check your answer honestly.

### Exercise
Make `normalizeAnswer` also ignore a starting "le", "la", "les" or "l'" so question 1 matches. Write the test first in `study.test.ts`, then change the function.

## Stage 5.2: Exam-aware spacing (2026-12-05)

### What we built
Before, exam mode only promised one last look the day before the exam. Now, as the exam gets close, cards come back more and more often. The rule is one line: **never wait more than half the days left before the eve of the exam.** A card you know well (normal wait 30 days), reviewed on December 1 for an exam on December 18, now comes back on Dec 9, 13, 15, 16 and 17. A card you just learned keeps its own short wait. After the exam, SM-2's normal schedule comes back, because we never changed the wait SM-2 saved; we only change the date it's due.

### New concept

**Halving the gap.** Each time you review, the days left before the eve get cut in half: 16, 8, 4, 2, 1. That's why the number of extra reviews stays small (about one more per halving), even with an exam far away, and why they bunch up at the end, which is when they help most. `Math.ceil` rounds half-days up (9 days left gives 5, not 4), and `Math.max(1, ...)` makes sure a card never comes back the same day.

### Files
- `lib/study/sm2.ts`: `dueDate` has the new rule (5 lines).
- `lib/study/sm2.test.ts`: the Dec 9, 13, 15, 16, 17 walk-through, and a short-wait card that isn't changed.
- `components/CourseView.tsx`, `components/DeckView.tsx`: the exam-mode sentence says what happens now.

### Quiz
1. A card was reviewed on Dec 10, its exam is Dec 18, and SM-2 says wait 3 days. When is it due?
2. Same card, but SM-2 says wait 20 days?

Answers

1. Dec 13. The eve is Dec 17 (7 days away), half is 4 (rounded up), so the cap is Dec 14; SM-2's Dec 13 comes first.
2. Dec 14 (the cap).

### Exercise
Some teachers say "the last review should be 2 days before, not the eve, so you sleep well". Add an optional `lastDay` parameter to `dueDate` (default: the eve) and a test with exams on Dec 18 and `lastDay` Dec 16.

## Stage 5.3: Today's plan across courses (2026-12-05)

### What we built
The home screen now starts with "Aujourd'hui : 45 cartes" and one line per deck that has something to do: "Chimie · Atomes, Examen dans 4 jours, 20 →". The course with the soonest exam is first, courses without an exam come last. A tap opens that deck's review, which stops after its share of the day. Across all courses, the day never goes over 80 cards (about 25 minutes; since Dec 2026, except in the last 7 days before an exam); if more is waiting, a line says how many cards wait for the next days.

Calls I made on my own: 80 cards a day; due cards are served before new ones (forgetting a card you already learned costs more than learning a new one a day later); the 20-new-cards-per-deck limit from Stage 2 still applies inside each deck.

### New concepts

**Sorting on several keys.** `planToday` sorts with `a.exam.localeCompare(b.exam) || b.due - a.due || ...`. `||` moves to the next rule only when the previous one says "equal" (0). Decks without an exam use "9999" as their date, so they sort after every real date.

**Sharing a budget.** The cap is spent in two passes over the sorted decks: first the due cards, then the new ones. Each pass takes `Math.min(what the deck has, what's left)`. Same idea as paying the most urgent bills first.

**Passing a limit in the address.** The line links to `/paquet/<id>/reviser?max=20`. The review page cuts its queue to 20. Due cards are at the front of the queue, so the cut only leaves new cards for later.

### Files
- `lib/study/today.ts` (new): `planToday` and `DAILY_CAP`.
- `lib/study/today.test.ts` (new): exam order, due before new, the 300-card import, the empty day.
- `components/TodayPlan.tsx` (new): the home-screen box. `components/CoursesView.tsx` shows it.
- `app/paquet/[id]/reviser/page.tsx`, `components/ReviewView.tsx`: the `?max=` limit.

### Quiz
1. Chimie (exam in 3 weeks) has 10 due + 20 new, Bio (no exam) has 70 due. With a cap of 80, what does each get?
2. Why is "9999" used for decks without an exam?

Answers

1. Due cards first, in order: Chimie 10, Bio 70 (80 reached). New cards: none left. So Chimie 10, Bio 70, and 20 cards wait.
2. So they sort after every real date: "9999" is bigger than any "2026-..." when compared as text.

### Exercise
Let the cap be a setting: add a number box "Cartes par jour" on the home screen (between 20 and 200), saved in localStorage, and pass it to `planToday`. Add a test that a cap of 20 gives 20.

## Stage 5.4: Mixed review (2026-12-05)

### What we built
On a course page with at least 2 decks of cards, a "Révision mélangée" box lists the decks with a checkbox each (all checked). "Réviser 2 paquets mélangés" opens one review where the cards of those decks are shuffled together. Each deck still plans its own day (due cards, and at most 20 new ones), then all due cards are shuffled together, then all new ones. "← Calcul (mélangé)" brings you back to the course.

Also fixed on the way: on a phone, the "Ajouter" button next to the exam date and the "Juste 5 minutes" button on the course page stuck out of their card. Cause: `${buttonSecondary} w-auto` puts both `w-full` and `w-auto` on the button, and Tailwind's own order picked `w-full`. There's now a `buttonSecondaryInline` in `components/ui.ts` that replaces `w-full` instead of adding to it. A browser check at 360 px wide confirms no page is wider than the screen.

### New concepts

**Interleaving.** Reviewing chapter by chapter, you always know which method to use before you even read the question. Mixed, you first have to recognise what kind of question it is, which is exactly what an exam asks. It feels harder and slower, and studies find it helps more on the test.

**One component, two sources.** The review screen used to know only "a deck". Now it takes a `source`: `{ kind: "deck", deckId }` or `{ kind: "mixed", courseId, deckIds }`. A small function, `loadSource`, turns either one into the same thing (a name, where "back" goes, and a list of decks with cards and reviews), so the rest of the screen didn't change. TypeScript checks that every `kind` is handled.

**Never trust ids from the address.** `?paquets=a,b` comes from the address bar, so anyone can type anything there. `loadSource` only keeps decks that really belong to that course (`listDecks(course.id)` filtered by the ids), and the database's rules (RLS) would refuse someone else's decks anyway.

### Files
- `lib/study/review.ts`: `mixedQueue`, tested in `study.test.ts` (due before new, decks really mixed).
- `components/ReviewView.tsx`: the `source` prop and `loadSource`.
- `app/cours/[id]/reviser/page.tsx` (new): the mixed review address.
- `components/CourseView.tsx`: the "Révision mélangée" box; `components/ui.ts`: `buttonSecondaryInline`.

### Quiz
1. Deck A has 3 due cards and 25 new ones, deck B has 0 due and 5 new. How many cards are in today's mixed review, and in what order?
2. Why does `ReviewView` turn `source` into text (`JSON.stringify`) before using it in `useEffect`?

Answers

1. 28: A's 3 due cards first, then 20 new from A (its daily limit) and 5 from B, shuffled together.
2. The page makes a new `deckIds` array on every render. For React, a new array is "changed" even with the same ids, so the effect would reload forever. The text version only changes when the ids really change.

### Exercise
Remember which decks were unchecked: save the `off` set in localStorage per course (key `study-tools:mixed:<courseId>`), read it when the page opens. Remember to wrap localStorage in try/catch like `FocusView.tsx` does.

## Stage 5.5: Study slot planner (2026-12-05)

### What we built
On the Concentration page, "Mes plages d'étude": pick a day, a time, a length, a course (optional) and a place ("Bibliothèque, 2e étage"). Slots repeat every week and are listed Monday first ("Mardi, 16 h à 16 h 45 · Bibliothèque"). On the home screen, today's slots show under the plan: "Prévu aujourd'hui : 16 h 30 à 17 h 15 · Bibliothèque · Chimie". Slots are saved in a new database table (or in the browser in demo mode).

### New concepts

**Implementation intentions.** "I'll study more this week" rarely happens. "Tuesday at 4 PM, at the library, I study Chimie" happens much more often, because the decision is already made when the moment comes. That's the whole feature: a when, a where, and a reminder on the screen you open anyway.

**A weekly slot has no date.** A slot is "every Tuesday", so the table stores a day of the week (1 = Monday ... 7 = Sunday, the ISO standard) and a time, not a date. `weekdayOf` turns a date into its day number, and `slotsOn(slots, today)` picks today's slots.

**Column grants.** The app may only send 5 columns: `grant insert (course_id, weekday, start_time, minutes, place)`. `user_id` comes from `auth.uid()` and `created_at` from `now()`, so nobody can create a slot for someone else or pick its date. A database test checks that sending `user_id` is refused.

**A row cap with a trigger.** Before each insert, `study_slots_cap()` counts your slots and refuses the 31st. A full week is about 10 slots, so 30 is plenty, and nobody can fill the database with millions of rows.

### Files
- `supabase/migrations/20261205100000_study_slots.sql` (new): the table, its checks, 3 rules, column grants, the 30-slot cap.
- `supabase/tests/slots.sql` (new): 11 database checks with Eve and Finn.
- `lib/study/slots.ts` (new): days, sorting, Québec times ("16 h 30"), `describeSlot`. Tested in `slots.test.ts`.
- `lib/study/validation.ts`: `checkSlot`, same rules as the database.
- `lib/study/types.ts`, `mock.ts`, `supabase.ts`: `listSlots`, `createSlot`, `deleteSlot`.
- `components/SlotPlanner.tsx` (new), shown in `FocusView.tsx`; `components/TodayPlan.tsx` shows today's slots.

### Quiz
1. Why is there no `update` on slots?
2. A slot starts at 23:30 and lasts 60 minutes. What does `endTime` return, and why?

Answers

1. Changing a slot is rare, and deleting then adding a new one does the same thing. One less permission is one less thing that can go wrong.
2. "00:30": the minutes are counted from midnight and wrapped with `% (24 * 60)`, so 24:30 becomes 00:30.

### Exercise
Show the NEXT slot on the Concentration page ("Prochaine plage : mardi, 16 h"). Write `nextSlot(slots, today, nowTime)` in `slots.ts`: today's slots that haven't started yet, otherwise the first slot of the following days. Test it with a Tuesday at 17:00 and slots on Tuesday 16:00 and Thursday 9:00 (answer: Thursday).

## Stage 5.6: Study slots in your calendar (.ics) (2026-12-10)

### What we built
Under "Mes plages d'étude", a button "Ajouter à mon calendrier (.ics)" downloads one file, `plages-etude.ics`. Open it and Google Agenda, Apple's Calendar or Outlook adds every slot as a weekly event ("Étude · Chimie", at the library), with a reminder 10 minutes before. The slots repeat until your last exam date, or for 15 weeks (one cégep semester) if you haven't entered any. The file is made in your browser: no calendar account, nothing sent anywhere.

Calls I made on my own: the end date (last exam or 15 weeks), the 10-minute reminder, and "floating" times (no time zone in the file, so 16:00 means 16:00 wherever your calendar is set).

### New concepts

**The .ics format (RFC 5545).** A calendar file is plain text: `BEGIN:VEVENT`, then one property per line (`DTSTART:20261215T160000` for Dec 15 at 16:00), then `END:VEVENT`. `RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=...` says "every Tuesday until...", so one event covers the whole semester. `UID` gives each event a permanent name, so importing the file twice updates the events instead of doubling them (in most apps).

**Strict little rules.** Lines end with `\r\n` (Windows style), not just `\n`. A line can't be longer than 75 bytes: longer lines are cut and the next piece starts with a space (`foldLine`). And `,` `;` `\` mean something in the format, so inside text they get a backslash (`escapeText`): "Bibliothèque, 2e" becomes `Bibliothèque\, 2e`.

**Bytes vs letters.** "é" is one letter but 2 bytes in UTF-8. The 75 limit is in bytes, so `foldLine` measures each letter with `TextEncoder` and never cuts an "é" in half (a test checks it with 60 é's).

**Downloading a file you made in the page.** `new Blob([text])` wraps the text as a file, `URL.createObjectURL` gives it a temporary address, and clicking a hidden `<a download="plages-etude.ics">` saves it.

### Files
- `lib/study/ics.ts` (new): `escapeText`, `foldLine`, `slotsToIcs`. Tested in `ics.test.ts`.
- `components/SlotPlanner.tsx`: the download button.

### Quiz
1. Why does each event have a `UID`?
2. Your slot is Tuesday 16:00 and today is Thursday Dec 10. What is the event's first `DTSTART`?

Answers

1. So the calendar app knows it's the same event if you import the file again: it updates it instead of making a copy.
2. `20261215T160000`: the next Tuesday, Dec 15.

### Exercise
Add a `DESCRIPTION` to each event with the link to start the timer on that course (`http://localhost:3002/concentration?cours=<id>`). Remember to escape it, and add a test that the line is folded if it's long.

## Stage 5.7: Explanation levels on your own cards (2026-12-10)

### What we built
When you write a card, a new "Explication (facultatif)" section lets you write up to three versions of the explanation: **Rapide**, **Standard** and **Pas à pas**. In review, after you flip the card, "Voir l'explication" opens it. If you wrote more than one version, you switch between them with the same buttons as the practice solutions, and "Je n'ai pas compris" opens the next more detailed version you wrote. Your SM-2 grade isn't touched, and nothing counts how often you asked.

Your choice is remembered per course, only in this browser. If a card doesn't have your usual version, the app shows the closest more detailed one (more steps never hurt), or the closest shorter one if there's none.

Why not have the app write the explanations? Writing the same idea at three levels is itself a strong study technique (it's close to the Feynman technique: if you can't explain it simply, you've found the gap). So the cards are yours and nothing is generated. The practice exercises (Stage 4) still have their generated solutions.

Calls I made on my own: all three versions are optional; the levels picker only shows the versions you wrote; the explanation stays closed until you ask (so it doesn't give away more than the answer).

### New concepts

**Adding columns to a table that already has data (`alter table ... add column`).** Cards made before 5.7 already exist. `not null default ''` gives every old card an empty explanation, so nothing breaks and no code has to deal with "missing". The `check (char_length(...) <= 4000)` limit is the same as the card's sides: the app checks it, and the database checks it again in case someone skips the app.

**Old data in the browser (demo mode).** Cards saved in localStorage before 5.7 have no `explain` at all. `{ ...NO_EXPLANATIONS, ...c.explain }` fills in the blanks when they're read: the spread copies the empty defaults first, then whatever the card has on top.

**Choosing among what exists (`pickLevel`, `moreDetailIn`).** These are small pure functions in `lib/practice/levels.ts`, so they're easy to test: you give them a list like `["rapide", "detaille"]` and a preference, and they answer which one to show. The React component only displays the answer.

**`key` to start fresh.** `<CardExplanation key={shown.id} />` tells React "this is a different explanation when the card changes", so it reads your remembered level again instead of keeping the previous card's choice.

### Files
- `supabase/migrations/20261210100000_study_card_explanations.sql` (new): the 3 columns. Tested in `supabase/tests/explanations.sql`.
- `lib/study/types.ts`, `validation.ts`, `mock.ts`, `supabase.ts`: a card now has `explain` (three texts, '' = not written).
- `lib/practice/levels.ts`: `availableLevels`, `pickLevel`, `moreDetailIn`. Tested in `levels.test.ts`.
- `components/CardExplanation.tsx` (new): the explanation after the flip.
- `components/ReviewView.tsx`: "Voir l'explication", and the course id so the choice is remembered per course.
- `components/DeckView.tsx`: the three optional text boxes.

### Quiz
1. You wrote only Rapide and Pas à pas, and your remembered choice is Standard. Which version opens first?
2. Why does the migration say `default ''` instead of letting old cards have no value (null)?

Answers

1. Pas à pas: Standard doesn't exist, so the app takes the closest MORE detailed one.
2. So every card, old or new, has the same shape. The code never has to check for "missing", and the `not null` rule can stay.

### Exercise
On the deck page, show a small "Explication : Rapide, Pas à pas" line under each card that has one (use `availableLevels` and `LEVEL_LABELS`). Hint: it's one line of JSX in the `cards.map(...)` list.

## Polish pass: less text, calmer look (2026-12-06)

The owner felt the apps had too much writing. Research (Apple's writing guidelines, Nielsen Norman Group on mobile reading, Apple's Journal app) agreed: on a phone, text is about twice as hard to follow, so every word has to earn its place. Long explanations were cut to a few words or moved behind a tap, and cards got a softer "journal" look.

### New concept

**CSS outside a layer beats Tailwind.** Tailwind puts its classes in a CSS *layer*. A plain rule written outside any layer wins over layered rules, so one rule like `.bg-card.border { border-color: transparent; }` restyles every card in the app without editing each file. (In plain-CSS apps the same idea is simpler: a rule further down the file wins over an equal one above it.)

### Files changed

- The stylesheet: soft cards (no outline, rounder corners, light shadow in light mode).
- Several components: shorter text, and some forms tucked into `<details>` so they stay closed until needed.

### Try it yourself

Find one more sentence in the app longer than 12 words and rewrite it in 6 or fewer. Read it out loud: if it still makes sense, keep it.

## Its own look: "cahier" (2026-12-11)

Révise used to wear the same navy theme as every other app. Now it looks like a school notebook: off-white paper with a faint blue grid, graphite text, ballpoint-blue buttons, the red margin line down the left, and a yellow highlighter on the one number that matters. Headings use **Bitter**, a slab serif like a textbook's titles. At night it's a dark notebook page with the same blue ink, lighter.

### New concepts

**A grid with no image.** The squares on the page are two CSS gradients on `body`: one draws a 1px line every 22px going across, the other going down (`linear-gradient(90deg, ...)`). A gradient that's sized 1.5px wide and the full height is just a line: that's the red margin on `main`.

**The highlighter class.** `.mark` in `app/globals.css` puts a yellow band behind text, slanted at the ends (`104deg`) like a real stroke. `box-decoration-break: clone` gives each line its own band if the text wraps. Rule of thumb: one `.mark` per screen. If everything is highlighted, nothing is.

**Loading a font with next/font.** `app/layout.tsx` loads Bitter with `next/font/google`. The font is downloaded once when the app is built and served from our own site, so browsers never contact Google (better for privacy, and it works offline). It sets the CSS variable `--font-bitter`; the `@theme` block turns it into the `font-display` class.

**Checking contrast.** Every text colour was checked against the page, the cards and `accent-soft` with the WCAG formula (it compares how bright two colours are; 4.5:1 is the minimum for normal text). The lowest is muted grey on light blue, 5.3:1. The red margin colour is never used for text, so it doesn't need to pass.

### Files changed

- `app/globals.css`: the palette (with `danger`, `mark`, `margin`, `grid`), the grid paper, the margin line, `.mark`, headings in Bitter.
- `app/layout.tsx`: loads Bitter; the browser bar colour matches the paper.
- `app/icon.svg`: an R in blue ink on grid paper, with a margin and a highlighter stroke.
- `components/NavBar.tsx`: the name in Bitter, with the highlighter on "é".
- All error messages: `text-red-600 dark:text-red-400` became `text-danger` (one colour, defined once, with its own dark-mode version).

### Exercise
Change `--mark` to a highlighter green (try `#c9f7a6` in light mode). Then run the contrast check in your head: is dark text still readable on it? (Light colours behind dark text almost always pass.)

## Loading shapes, error pages, empty pages (2026-12-11)

### New concepts

**Skeletons.** `components/Skeleton.tsx` draws soft card shapes while a page loads, instead of "Chargement...". They pulse gently and stop pulsing if the phone asks for less motion. `role="status"` plus a hidden label tells screen readers what's loading.

**`loading.tsx`, `error.tsx`, `global-error.tsx`, `not-found.tsx`.** Next.js shows `loading.tsx` the moment you tap a link. `error.tsx` replaces a page that crashed, with **Réessayer** (the function is `retry()` in this version of Next.js). `global-error.tsx` is the last net if even the top bar crashes, so it brings its own `<html>` and writes its colours inline. None of them show the error's own text: it can hold details that aren't meant for the screen.

**Empty pages.** `components/EmptyPage.tsx`: a small drawing (a notebook, two flashcards, a timer), a title, and one sentence on what to do next. Used on the home page, a course with no deck, a deck with no card, and the focus page.

**A pop at the end.** "Terminé !" bounces in once when a review session ends (`.pop` in globals.css, off with reduce motion), and the number of answers gets the highlighter.

### Exercise
The exercises page (`/exercices`) has no empty or loading state of its own. Is that a problem? (Hint: the exercises are generated in the browser, with no database. How long can that take?)

## Progress ring per course (2026-12-11)

Each course card on the home page shows a ring: how many of its cards you've learned.

### New concepts

**What "learned" means.** `lib/study/progress.ts`: a card counts once you answered it well **twice in a row**. In SM-2 that's `repetitions >= 2`, the moment the next wait jumps from 1 day to 6. One "À revoir" sets it back to 0, so a card you forgot leaves the ring. The ring shows what you know now, not what you once knew.

**One pass instead of two.** The home page needed the decks, cards and reviews twice: once for "Aujourd'hui" and once for the rings. `lib/study/overview.ts` loads them once and returns both. `TodayPlan` now only puts the decks in order. Fewer requests = a faster home page, and fewer chances to hit the database's limits.

**Drawing a ring with SVG.** `components/ProgressRing.tsx`: a circle whose outline is drawn with a dash as long as the share learned, then a gap (`strokeDasharray`). `-rotate-90` makes it start at the top. The words next to it ("12 / 40 acquises") say the same thing, so the drawing itself is hidden from screen readers.

### Files changed

- New: `lib/study/progress.ts` (+ tests), `lib/study/overview.ts`, `components/ProgressRing.tsx`.
- `components/CoursesView.tsx` loads the overview; `components/TodayPlan.tsx` takes the decks as a prop.

### Quiz
1. A card was answered Bien, Bien, then À revoir. Is it learned?
2. Why is `learnedShare` 0 for a course with no cards, instead of dividing by zero?

Answers

1. No: À revoir starts it over (repetitions back to 0). It's still "seen".
2. 0 / 0 is `NaN` in JavaScript, and an SVG dash of `NaN` draws nothing or breaks. An empty course is simply 0%.

### Exercise
Show the same ring on each deck in the course page (`components/CourseView.tsx`). You'll need the cards and reviews of each deck: `deckProgress(ids, reviews)` does the rest.

## Mon compte: Déconnexion and "Supprimer mon compte" (2026-12-11)

### New concepts

**A database function that can do more than you.** Users can never touch `auth.users`, the login table. `delete_my_account()` is marked `security definer`: it runs with its owner's rights, so it can delete a login. It stays safe because it only ever deletes `auth.uid()`, the person calling it. The app calls it with `supabase.rpc("delete_my_account")`.

**Cascades.** Every study table points at the login with `on delete cascade`. Delete the login, and the database deletes its courses, decks, cards, reviews, focus sessions and slots by itself.

**Making a dangerous button hard to press by accident.** The delete button stays grey until you type SUPPRIMER. A second "Are you sure?" popup is easy to click through without reading; typing a word isn't.

### Files changed

- New: `components/AccountView.tsx`, `app/compte/page.tsx`, the migration.
- `lib/auth/*`: `deleteAccount()` in the contract and both backends (+1 test). `components/NavBar.tsx`: "Compte" instead of "Déconnexion".

### Exercise
Add a "Télécharger mes données" button on /compte that saves every course, deck and card as a JSON file before you delete anything. (Hint: `new Blob([JSON.stringify(data)])` and a temporary `<a download>`.)

## Trois choses pour commencer (2026-12-11)

**Why:** a new person lands on an empty notebook and doesn't know what Révise wants from them. Three steps, each one a link, show the path: a course, some cards, a first review.

**How it works**
- `lib/study/first-steps.ts` decides everything with plain functions: which step is done (from the courses and the overview that the home screen already loads, so no extra request), where each link goes, and when the card hides.
- `components/FirstSteps.tsx` only draws it. "Masquer" is saved in localStorage under a key with your user id, so someone else on the same computer still sees their own card.
- The card waits for the overview before it appears. Otherwise it would flash "0 of 3" and then jump to the real ticks.
- The "Ajouter un cours" form got `id="ajouter-cours"`, so a link to `#ajouter-cours` scrolls straight to it.

**Files changed:** `lib/study/first-steps.ts` (new), `lib/study/first-steps.test.ts` (5 tests), `components/FirstSteps.tsx` (new), `components/CoursesView.tsx`.

**Exercise:** step 3 ticks after ONE answered card. Change it so it needs five, then fix the test that breaks. Which test told you?

## Carte de maîtrise et carnet d'erreurs (2026-12-11)

Sur la page d'un cours, chaque paquet montre maintenant une rangée de petits carrés, un par carte, comme les carreaux d'une feuille quadrillée. Vide = jamais vue, rouge = fragile, bleu pâle = en cours, bleu = acquise. Sous la légende, un onglet « Carnet d'erreurs » mène à la liste des cartes qui te résistent, avec un bouton « Refaire ces cartes ».

### Nouveaux concepts

**Un état calculé, jamais enregistré.** Aucune colonne « maîtrise » dans la base. `cardMastery()` (lib/study/mastery.ts) relit les réponses d'une carte et décide : dernière réponse « À revoir » ou « Difficile » = fragile ; deux bonnes de suite = acquise ; sinon en cours. Comme rien n'est copié, ça ne peut pas être « en retard » sur tes vraies réponses.

**Une erreur se « répare ».** Le carnet garde les cartes ratées au moins une fois et pas encore acquises depuis. Dès que tu en réussis une deux fois de suite, elle quitte le carnet. L'ordre : les fragiles d'abord, puis les plus ratées, puis les plus récentes.

**La couleur n'est jamais le seul indice.** Une personne daltonienne ne distingue pas forcément rouge et bleu. Donc la légende nomme chaque couleur, et chaque rangée a une phrase cachée pour les lecteurs d'écran (`sr-only`) : « 3 fragiles, 12 acquises ».

**Passer une liste dans l'adresse.** « Refaire ces cartes » va à `/cours/<id>/reviser?cartes=a,b,c`. La page coupe à 50 cartes (`slice(0, 50)`) pour que l'adresse reste courte, et `ReviewView` ne garde que ces cartes, peu importe leur date prévue.

### Fichiers modifiés

- Nouveaux : `lib/study/mastery.ts` (+ 9 tests), `components/MasteryMap.tsx`, `components/MistakesView.tsx`, `app/cours/[id]/erreurs/page.tsx`.
- `components/CourseView.tsx` charge les cartes et réponses de chaque paquet. `components/ReviewView.tsx` et `app/cours/[id]/reviser/page.tsx` acceptent `?cartes=`. `app/globals.css` : les carrés `.sq-…`, l'onglet du carnet et les lignes du cahier (`.ruled`).

### Exercice
Dans `mastery.test.ts`, ajoute un test : une carte ratée, puis « Bien », puis « À revoir ». Elle doit revenir en « fragile » et rester dans le carnet avec `misses: 2`. Écris le test avant de le lancer, et devine le résultat.

## Prêt pour l'examen ? and the review calendar (2026-12-11)

**What you see:** on a course's page, a new card above the focus timer. It shows how ready you are ("62 %, 62 sur 100 acquises"), a ruler bar with a mark every 10 %, and a line like "38 cartes à consolider, environ 5 par jour d'ici l'examen." Under it, a review calendar: 12 weeks of small squares, one per day, darker blue the more answers you gave that day.

### New concepts

**Reusing a rule instead of inventing one.** "Ready" means the share of cards that are *acquises*, the same rule as the mastery map. One rule in one place (`mastery.ts`) means the map and the percentage can never disagree.

**Rounding down on purpose.** `Math.floor` turns 99.6 % into 99 %. Showing "100 %" with one card left would be a small lie. For the pace, `Math.ceil` rounds UP (38 cards over 8 days = 4.75, shown as 5), because rounding down would leave cards for the last day.

**`color-mix` for shades.** The calendar's four darkness levels mix the ballpoint blue with transparent at 25, 50 and 75 %. No new colours to pick, and it works in dark mode on its own.

**Passing the clock in.** `reviewCalendar` takes a `dayOf` function that turns a review time into a date. The app passes `localDate` (your time zone); the tests pass a simple one, so they give the same answer on any computer.

### Files changed
New: `lib/study/readiness.ts` (+ 7 tests), `components/ExamReadiness.tsx`. Changed: `components/CourseView.tsx` (keeps every answer for the calendar), `app/globals.css` (`.ink` squares and `.ruler`).

### Exercise
Add a line under the calendar: your longest run of days in a row with at least one answer. Write it as a pure function in `readiness.ts` that takes the grid, with a test first.

## The gentle streak (2026-12-11)

**What you see:** under the review calendar on a course's page: "Série de 9 jours. Tu as un jour de congé cette semaine." Missing one day per week (lundi to dimanche) doesn't wipe your streak; missing two in the same week does.

### New concepts

**Walking backwards through time.** `reviewStreak` starts at today (or yesterday, if you haven't studied yet today, because the day isn't over) and steps back one day at a time until the streak breaks. A loop with a hard limit (400 days) can never run forever, even with strange data.

**Holding a decision until you know more.** When the loop meets a missed day, it can't know yet whether that day is inside the streak: only if an active day comes before it. So it keeps the free day in a `pending` list and adds it only when the next active day shows up. If the streak ends first, the pending free day is dropped. The first version of this code forgot that and said "your free day is used" when it wasn't; a test caught it.

### Files changed
`lib/study/readiness.ts` (`reviewStreak`, `streakSentence`, + 5 tests), `components/ExamReadiness.tsx`.

### Exercise
Make the free days per week a parameter (`freeDays = 1`) and write a test where 2 free days keep a streak alive.


## Labo : incertitudes (2026-12-11)

A new tab, /labo, does the uncertainty maths for lab reports.

### New concepts

**Two propagation rules.** For R = A + B − C, the absolute uncertainties add: ΔR = ΔA + ΔB + ΔC (yes, even for the minus). For R = A² × B ÷ C, the relative ones add, each times its power: ΔR/R = 2·ΔA/A + ΔB/B + ΔC/C. A division is just a power of −1, and the absolute value of the power is what counts.

**Rounding to the place of the uncertainty.** First round ± to one significant figure (0,0371 → 0,04). Then round the value to the same decimal place (12,3456 → 12,35). `Math.log10` finds which place that is. The tricky case: 0,096 rounds to 0,10, which has one digit too many, so the code moves one place left and writes 0,1.

**Keeping inputs as text.** The rows keep what you typed ("2,") and only turn it into a number for the maths, with `parseFrNumber` (already used by Exercices). Storing numbers directly would make "2," jump back to "2" while you type.

### Files changed

- `lib/lab/uncertainty.ts` + `uncertainty.test.ts`: both rules, the checks, the rounding and the percent.
- `components/LabView.tsx`, `app/labo/page.tsx`: the page.
- `components/NavBar.tsx`: a "Labo" link.

### Try it yourself

In your last chem lab, take one result you computed by hand and enter it in /labo. Same answer? If not, find which step differs (rule, rounding, or your teacher's convention).

## Bug fix: semicolons in the calendar file (2026-12-11)

`escapeText` in `lib/study/ics.ts` wrote `"\;"` to put a backslash before `;`. In a JavaScript string, `\;` is not a known escape, so it quietly becomes just `;`: no backslash at all. A course name like "Chimie; labo" would have broken the .ics line. The fix is `"\;"` (two backslashes in the code make one real backslash). The test had the same mistake, which is why it passed: a test written with the same misunderstanding as the code can't catch it.

### Try it yourself

In the browser console, type `"\;".length` and then `"\;".length`. Why are they different?

## UI pass (Dec 2026)

**What you see:** revealing an answer now turns the flashcard over like a real card, with a short "Devine d'abord, puis retourne la carte." under the question. The focus timer shows huge Bitter digits and a thin red line (the notebook margin colour) that fills as the time passes. Pressing Tab now draws a blue ring around whatever has the keyboard.

### New concepts

**A 3D card flip in CSS.** The card has two faces stacked in the same grid cell. The back face starts turned 180deg (`rotateY`), and `backface-visibility: hidden` hides a face when it points away from you. Flipping turns the parent 180deg, so the front goes away and the back comes round. `perspective` on the outer box is how far your eye is from the card.

**Motion off by default.** The flip, the press and every fade live inside `@media (prefers-reduced-motion: no-preference)`. Without that, the faces just swap. Someone who gets dizzy from motion (and turns on "Reduce motion") never sees the turn, and nothing breaks for them.

**`:focus-visible`.** Shows a focus ring only when you move with the keyboard, not when you tap or click. It's written outside Tailwind's layers, so it wins over the `outline-none` on inputs.

**Animating `transform`, not `width`.** The timer bar grows with `transform: scaleX(0.4)` instead of `width: 40%`. The browser can move or scale a layer without redrawing the page, so it stays smooth even on an old phone.

**Motion tokens.** `--dur-fast`, `--dur` and `--ease` in `:root` set the speed and feel of every animation in one place. The end-of-session title no longer bounces: it uses `--ease`, which lands softly.

### Files changed
- `app/globals.css`: motion tokens, focus ring, the flip, the timer bar, no-bounce `.pop`.
- `components/ReviewView.tsx`: the card's two faces and the hint line.
- `components/FocusView.tsx`: big Bitter digits and the progress line.
- `lib/study/focus.ts` + `focus.test.ts`: `progressFraction` (0 to 1, clamped), with a test.
- `components/ui.ts`: hover fades only with motion allowed.

### Exercise
In `globals.css`, change `perspective: 1200px` to `300px` and flip a card. What changes, and why? Then put it back.

### Landmarks (accessibility check, Dec 2026)
An automated checker (axe) flagged content sitting outside any "landmark". Landmarks are the big regions a screen reader can jump between: header, nav, main, aside, footer, or a section with a label. Everything on the page should live inside one, so nothing gets skipped. Exercise: open the page with your browser's accessibility tree (DevTools, Accessibility panel) and list the landmarks you see.

### Skip link (Dec 2026)
The first thing in the page is now a "Skip to content" link that stays hidden (`sr-only`) until you press Tab. Then it appears in the corner, and pressing Enter jumps past the banner and the nav straight to `<main id="main">`. Without it, a keyboard user tabs through every nav link on every page. Exercise: press Tab once on any page and follow the link.
Follow-up: the card's `aria-live` region used to re-read the question on every flip (the back repeats it in small type) and read the whole explanation when you opened it. The repeated question now has `aria-hidden="true"`, and the explanation sits in a nested `aria-live="off"` box, so a flip announces just the answer.

Follow-up: on touch screens every field is at least 16px (`@media (pointer: coarse)` in globals.css), so an iPhone never zooms the page when you tap a small field. Same rule as media-log.

## Bug hunt (Dec 2026)

A careful pass over the logic in `lib/`, looking for edge cases: dates, rounding, odd input. Each bug got a test that failed first, then the smallest fix. The tests are in "bug hunt (Dec 2026)" blocks.

**1. Labo rounded some 5s down (`lib/lab/uncertainty.ts`).** (0,15 ± ...) should round to 0,2, but the page showed 0,1. Why: a computer stores 0,15 and 0,1 in binary, slightly off, so 0.15 / 0.1 gives 1.4999999999999998, and `Math.round` rounds that down. Same thing for a value like 1,005 (shown 1,00 instead of 1,01). Fix: clean the division with `toPrecision(12)` before rounding (the same trick the file already used for 0,1 + 0,2), so 1.4999999999999998 becomes 1.5 and rounds up like on paper.

**2. A wrong sign in one solution step (`lib/practice/calculus.ts`).** In "Intégration par parties" with a sine, the step "La dernière intégrale vaut ..." showed ∫ 1·(−cos x) dx = sin x. It's −sin x. The final answer was right (the tests check it with derivatives), but the step in the middle was wrong, which is exactly where you'd learn the sign rule. Fix: that integral is negative for both sine and cosine, so both now use −(a/c²). New test: that step must start with a minus.

**3. Chemistry answers lost their last zeros (`lib/practice/chemistry.ts`, `tex.ts`).** The question asks for 3 significant figures, but 36 km/h showed "10 m/s" (that's 1 or 2 figures), and 4,5 g showed "4,5 g". Fix: `frNumber(x, 3, true)` keeps the zeros at the end ("10,0", "4,50") for answers. Numbers inside the questions don't change.

**4. CSV import guessed the wrong separator (`lib/study/csv.ts`).** A French Excel line like `1,5 + 2,5 ?;4` has two commas and one semicolon, so the app picked the comma and made a card "1" / "5 + 2". And `"Définition; exemple",réponse` picked the semicolon because of the `;` inside the quotes. Fix: when counting, ignore what's inside quotes and commas between two digits (a decimal comma).

**5. CSV import dropped cards that start with "#".** Anki puts settings lines like `#separator:tab` at the top, and the import skipped EVERY line starting with `#`, so "# de protons du carbone ?" vanished. Fix: only skip those lines at the top of the file.

**Not an app bug, but fixed:** two focus tests used noon UTC as "a session on that day". In a time zone like UTC+14, noon UTC is already the next day, so the tests failed there while the app was right. They now use noon on the computer's own clock.

New tests: 146 before, 178 after (also: Feb 29 and DST days, an exam today, empty plans, end of year for weeks and slots, old or broken timers).

### Exercise
Open the browser console and type `0.15 / 0.1`, then `Number((0.15 / 0.1).toPrecision(12))`. Why is the second one safe to round? Then try `0.1 * 3` and explain what you see.

## Bug hunt 2: the screens (Dec 2026)

The first bug hunt checked the maths in `lib/`. This one checked the pages in `components/`: double clicks, the keyboard, files, two tabs, a browser that blocks storage. When a bug lived in a page, its decision was moved into a small pure function so a test could catch it (the tests are in `lib/study/screens.test.ts`, and each failed before its fix).

**1. Keyboard shortcuts in Réviser took keys that weren't theirs (`lib/study/review.ts`, `ReviewView.tsx`).** Ctrl+1 (Cmd+1 on a Mac, Alt+1 on Linux) switches browser tabs, but the page saw "1", graded the card "À revoir" and blocked the tab switch with `preventDefault`. And with the keyboard focus on "← Retour" (Tab), Enter flipped the card instead of opening the link. Fix: `keyAction` now gets a small context: with Ctrl/Cmd/Alt held it does nothing, and Enter or Space on a focused link or button is left to that link or button. Typing in the answer box was already safe.

**2. CSV from French Excel lost its accents (`lib/study/csv.ts`, `DeckView.tsx`).** Excel's usual "CSV (séparateur : point-virgule)" is saved in an old encoding, Windows-1252, where "é" is one byte that isn't valid UTF-8. `file.text()` always reads UTF-8, so "Dérivée" became "D�riv�e". Fix: `decodeImportFile` tries UTF-8 strictly and falls back to Windows-1252. Small extra: the file picker is emptied after reading, so picking the same file again (after fixing it) works.

**3. A double click saved twice (`DeckView`, `CourseView`, `SlotPlanner`).** With Supabase, saving takes a moment. During that moment the button still worked, so a second click added the same card, deck or slot again, and "Ajouter N cartes" could import a whole file twice. Fix: a `saving` / `importing` / `adding` state disables the button until the answer comes back (the same pattern the account page already used). No test: it's pure page behaviour.

**4. The focus timer counted twice when open in two tabs (`lib/study/focus.ts`, `FocusView.tsx`).** Both tabs read the same timer from localStorage, both reached 0:00, and both saved the session. Fix: the first tab to finish saves it and removes it from storage; `sameTimer` lets the other tab see it's gone and skip the save. If the browser refused to store the timer, nothing changes (it always saves).

**5. A browser that blocks storage crashed the whole demo (`lib/auth/mock.ts`).** With cookies/site data blocked, just reading `window.localStorage` throws an error (in Firefox with storage off, it's `null`). The demo read it on the first page, so nothing worked. Fix: `pickStorage` uses one shared memory stand-in instead. The app works; nothing survives a reload. Same fix in "Supprimer mon compte", which said it failed AFTER the account was deleted.

**6. A failed delete said nothing.** Deleting a card, a deck or a course offline did nothing and showed no message. They now show the error, like the other buttons.

Checked and fine: typing in the answer box (Space and digits never flip or grade there), card text (math goes through KaTeX with `trust: false`, everything else is plain React text, so no HTML from a card ever runs), the timer in a background tab (the clock comes from the saved end time, and the interval is cleared on every change), old or broken timer JSON.

New tests: 178 before, 189 after.

### Exercise
In the browser console, type `new TextDecoder().decode(new Uint8Array([0x44, 0xe9]))`, then the same with `new TextDecoder("windows-1252")`. Which one says "Dé"? Then explain why `{ fatal: true }` is what lets `decodeImportFile` know it should try the second one.

Follow-up: the .ics download uses the safer pattern from wellbeing-app: the link is added to the page before the click (Firefox), and the file address is freed a second later instead of right away (Safari could cancel the download).

## Map of the code (Dec 2026)

Read the files in this order. The function in brackets is the one to read first.

1. `lib/study/types.ts`: the shapes of a course, deck, card and review, and the `StudyStore` list of everything the app can save or load.
2. `lib/study/index.ts`: picks the real database or the demo store in your browser (`getStudyStore`).
3. `lib/study/mock.ts`: the demo store, easiest to read because it is plain JavaScript objects (`createMockStudyStore`).
4. `lib/study/sm2.ts`: spaced repetition, when each card comes back (`nextState`, then `dueDate`).
5. `lib/study/review.ts`: one review session, card after card (`answer`).
6. `components/ReviewView.tsx`: the review page that uses the two files above (`grade`).
7. `components/useStudy.ts` and `components/AuthProvider.tsx`: who is signed in, and the store for that account (`useStudy`).
8. `components/CoursesView.tsx`, `components/TodayPlan.tsx` and `lib/study/today.ts`: the home page and today's plan (`planToday`).
9. `components/CourseView.tsx` and `components/DeckView.tsx`: one course, one deck, adding and importing cards.
10. `lib/study/csv.ts`: reads a CSV or Anki file into cards (`parseCardsCsv`).
11. `lib/study/mastery.ts` and `lib/study/readiness.ts`: how well you know each card, and the exam readiness line (`cardMastery`).
12. `lib/study/focus.ts` with `components/FocusView.tsx`: the focus timer and its stats (`sessionFrom`).
13. `lib/study/slots.ts` and `lib/study/ics.ts`: weekly study slots and the calendar file (`slotsToIcs`).
14. `lib/practice/random.ts`, then `lib/practice/calculus.ts` and `lib/practice/chemistry.ts`: exercises built from a seed (`seeded`).
15. `lib/lab/uncertainty.ts` with `components/LabView.tsx`: lab uncertainties (`productUncertainty`).
16. `lib/study/supabase.ts` and `supabase/migrations/`: the real database and its security rules (`createSupabaseStudyStore`).

## Speed pass (Dec 2026)

Goal: send less JavaScript before a page can start. "First Load JS" is what the browser downloads (gzipped) before a page works. Next.js 16 no longer prints it after `npm run build`, so it was measured from the build files (`.next/`), before and after, with no Supabase keys (demo mode).

| Route | Before | After |
|---|---|---|
| every page (shared part) | ~200 KB | ~137 KB |
| `/` | 209 KB | 146 KB |
| `/paquet/[id]`, `/paquet/[id]/reviser`, `/cours/[id]/reviser`, `/cours/[id]/erreurs`, `/exercices/[id]` | 283 to 285 KB | 145 to 147 KB |

**New concepts**

- **Dynamic import, `import("...")`.** A normal `import` at the top of a file puts that code in the page's first download. `await import("./file")` asks the bundler to put the file in its own chunk, fetched only when that line runs. Big code that isn't needed right away (KaTeX, the Supabase library) is the best fit.
- **A stand-in object (Proxy).** `lib/lazy.ts` makes an object that looks exactly like the auth service or the study store. When you call one of its methods, it first waits for the real one to download, then calls it. The rest of the app didn't change at all. TypeScript makes you write the few non-async members by hand (`mode`, `onAuthChange`).
- **`useSyncExternalStore`.** A React hook for "a value that lives outside React and can change later". `useMath()` uses it so every `RichText` redraws when KaTeX arrives, and its third argument says "the server never has it", so the first browser render matches the server's HTML.
- **Server-only rendering.** `RichTextStatic` has no `"use client"`, so on `/exercices` KaTeX runs on the server and the browser gets finished HTML with zero KaTeX JavaScript.

**Files**

- `lib/lazy.ts` (+ `lazy.test.ts`): `once()` (load one time, retry after a failure) and `lazyService()` (the stand-in).
- `lib/auth/index.ts`, `lib/study/index.ts`: in Supabase mode, the Supabase code now loads with `import()`. Demo mode never downloads it (about 63 KB off every page).
- `lib/study/math.ts`: `renderMath()` moved here from `rich-text.ts`, so `tokenize()` no longer drags KaTeX along.
- `components/useMath.ts`: downloads KaTeX in the background as soon as a page with card text runs.
- `components/RichTextView.tsx` (draws tokens), `RichText.tsx` (browser, KaTeX later), `RichTextStatic.tsx` (server, KaTeX now).
- `components/PracticeView.tsx`: keeps its skeleton until KaTeX is here, so an exercise never flashes raw LaTeX.

**Looked at and left alone:** the Bitter font (one variable file already), the KaTeX CSS in the layout (CSS, not JavaScript, and math would look broken while it loads), the home page's data loading (already one pass, no double fetch), no images to size.

**Exercise:** in `components/SlotPlanner.tsx`, `slotsToIcs` (the calendar file) only runs when you press the download button. Move its import inside that click handler with `await import("@/lib/study/ics")`, run `npm run build`, and compare the size of the `/concentration` chunks in `.next/static/chunks` before and after. If it didn't shrink by at least 1 KB, undo it: a small file isn't worth its own chunk.

## Bug hunt 3: data and time (Dec 2026)

Third pass, with three new questions: does data come back the same after a save and a load, what happens after a year of use (thousands of cards and reviews), and what happens when time passes with the page open? The tests are in `lib/study/data-time.test.ts`; each "bug:" test failed before its fix.

**1. A full browser storage gave an English error (`lib/study/mock.ts`).** In demo mode everything lives in localStorage, and the browser gives about 5 MB per site. Measured: one review takes about 170 characters, so 5,000 cards and 30,000 reviews (a heavy year, 80 a day) is more than 5 MB. Past that, saving threw the browser's own "The quota has been exceeded.", which doesn't say what happened or what to do. Fix: `save()` catches that one error (`isQuotaError`) and says in French that the storage is full, nothing was saved, and what to do. `setItem` saves all or nothing, so your old data stays. Any other error still goes through unchanged.

**2. The home page and the focus page kept yesterday's date (`components/useToday.ts`).** Pages read the date once, when they opened. Left open past midnight: the home plan still showed yesterday's cards, and after the next re-draw the exam line could say "Examen dans -1 jours" (the plan was made with yesterday's exam, the line counted from today). On the focus page, the week total and the streak only moved while a timer was running. Fix: `useToday()` gives the date and wakes up just after midnight (`msUntilTomorrow` in `lib/study/clock.ts`, which also handles the 23- and 25-hour days when the clocks change) and when the tab comes back from sleep. The home page reloads its plan when the date changes, and passes the SAME date to `TodayPlan`, so the two can't disagree.

**3. A card on the first line starting with "#" vanished (`lib/study/csv.ts`).** The first bug hunt kept "#" cards further down, but at the top every "#" line was still taken for an Anki setting, so a file starting with `# de protons du carbone ?;6` lost that card without a word. Fix: only lines shaped like Anki's settings (`#separator:tab`, `#tags column:3`: "#", words, then ":") are skipped.

Checked and fine: deleting a course or a deck removes its decks, cards, reviews, focus sessions and slots (same as the database's "on delete cascade"); cards saved before explanations existed still load; a 5,000-card deck still gives only 20 new cards a day; a card reviewed every day for a year keeps a sane wait; an exam that passed makes readiness fall back to "no exam"; an empty account shows zeros, never NaN. Speed measured with 5,000 cards and 30,000 reviews: the home overview takes about 0.4 s, one deck's plan about 3 ms. There is no CSV export yet, so there's no round trip to check (only import).

New tests: 193 before, 211 after.

### Review of the speed pass (Dec 2026)

A review of the speed pass found three more bugs:

**Login stuck on "loading" offline (`components/AuthProvider.tsx`, `lib/auth/index.ts`, `lib/lazy.ts`).** Since the speed pass, the first "who is signed in?" downloads a code file. If that download failed (offline, wifi blip), the promise was rejected with no `.catch`, so the page stayed on "loading" forever, and the sign-in listener was never attached, so later sign-in events were lost. Fix: the provider ends loading as "signed out" on failure, and `lazyListen` (tested in `lib/lazy.test.ts`) attaches the listener later, on the "online" event or the next successful download.

**A focus session lost when another tab started a timer (`components/FocusView.tsx`, `finishPlan` in `lib/study/focus.ts`).** The two-tab fix skipped saving whenever storage held a different timer, so a session was never recorded if another tab had just started a new one. Now only an EMPTY storage means "the other tab finished and saved it". Tests in `lib/study/screens.test.ts`.

**The exercise page stuck on the skeleton when KaTeX couldn't download (`components/useMath.ts`).** `useMathSettled()` says "stop waiting" once KaTeX arrived OR failed; then the math shows as raw LaTeX instead.

### Exercise
Open the console and type `new Date(2026, 2, 8 + 1) - new Date(2026, 2, 8)`, then divide by 3,600,000. You get 23, not 24, in Montréal: why? (Hint: March 8, 2026.) Then explain why `msUntilTomorrow` builds the next midnight with `new Date(y, m, d + 1)` instead of adding 24 hours.

## Bug hunt 4: fuzzing (Dec 2026)

Fourth pass, with a new tool: **fuzzing**. Instead of writing each test input by hand, a small program makes thousands of strange ones (random CSV files and bytes, emoji, right-to-left text, combining accents, lone surrogates, null characters, `$$` and `**` everywhere, huge and tiny numbers, every exercise generator with extreme seeds like 0, 2³² and 1e300) and checks simple rules on every answer: never crash, never show NaN or Infinity, nothing slower than 50 ms on 10 KB. The random numbers come from `seeded()` in `lib/practice/random.ts`, the same generator the exercises use, so every run throws the same inputs. Tests: `lib/study/fuzz.test.ts` ("bug:" tests failed before their fix; "fuzz:" tests keep the random checks, under half a second in total).

**1. Excel's « Texte Unicode » file came in as garbage (`decodeImportFile`).** The import accepts `.txt`, and Excel's "Texte Unicode (*.txt)" is saved in UTF-16 (two bytes per letter, starting with the bytes FF FE). It isn't valid UTF-8, so it was read as Windows-1252 and became "ÿþD\0é\0...". Fix: those two first bytes say "UTF-16" (FF FE, or FE FF for the other byte order), so read it that way.

**2. A null character in a card showed as "$" (`lib/study/rich-text.ts`).** `tokenize` uses the invisible character `\u0000` as a stand-in for `\$` while it looks for math. A REAL `\u0000` in the text (it can come from a broken file, like the one in bug 1) was then turned into "$" too. Fix: drop real null characters first; they mean nothing in a card.

**3. Very deep math crashed the whole review page (`lib/study/math.ts`).** 800 nested exponents (`x^{x^{x^{...`, about 3,200 characters, under the 4,000-character card limit) make KaTeX run out of "stack" (the memory for functions calling functions). That's a `RangeError`, which `throwOnError: false` doesn't cover (it only covers LaTeX typos), so React's page crashed. Fix: `renderMath` catches it and shows the formula's source in red, like a typo, with every `<` and `&` escaped so no HTML from a card can run (a test checks that).

**4. A long number typed in a box froze the page for a moment (`parseFrNumber`).** The pattern `\d+\.?\d*` can split "111...1" between `\d+` and `\d*` in thousands of ways, and the regex engine tried them all before saying "not a number": 10,000 digits took 0,1 s, and the Labo page runs it on every key press. Fix: `\d+(\.\d*)?` matches the same numbers but has only one way to split them.

**5. A tiny uncertainty crashed the Labo page (`lib/lab/uncertainty.ts`, `LabView.tsx`).** Typing `1e-200` as an uncertainty (the boxes accept "e" notation, useful for 6,626e-34) made `roundResult` call `toFixed(200)`, which only allows 0 to 100 decimals, and the page crashed. A result can also be too BIG to write: 1e200 squared is `Infinity`, and from 10²¹ up `toFixed` switches to "1e+21". Fix: `resultProblem` says in French that the result is too big or too small and to change units (km instead of m), and the page shows that instead. It keeps a margin (10²⁰), because rounding 9,6 × 10²⁰ gives 10²¹.

**6. Demo data with a list set to null crashed every page (`lib/study/mock.ts`).** `{ ...empty(), ...data }` only fills MISSING lists; a list saved as `null` (a hand edit) replaced the empty one and every page threw "Cannot read properties of null". Fix: only lists that really are lists are kept.

Checked and fine: the CSV import on thousands of random files (no crash, every card within the limits, no slow case on 10 KB of quotes, `<div`, `#` or commas), random bytes always decode, KaTeX output never contains a link (`trust: false`), every exercise generator on hundreds of seeds including 0, 2³²−1 and 1e300 (no NaN, undefined or Infinity, every answer's derivative checks out, every formula renders without a KaTeX error), the email check on 10 KB (under 30 ms).

Needs your choice: with an uncertainty of exactly 0, Labo writes a tiny value in "e" notation ("1e-7 ± 0"), because that path uses `String()`. It never crashes, and a real measurement always has an uncertainty, so it was left alone.

Tests: 217 before, 231 after.

### Exercise
In the browser console, time `/^(\d+\.?\d*)$/.test("1".repeat(20000) + "x")` with `console.time` / `console.timeEnd`, then the same with `/^(\d+(\.\d*)?)$/`. Write down both times. Then explain in one sentence why the first pattern has many ways to match "111" (hint: where can `\d+` stop?), and the second has only one.

## Accessibility pass 2 (Dec 2026)

The automatic checker (axe) already passed: every field had a label, every page had landmarks. This pass is what a person testing with only a keyboard, or with a screen reader (VoiceOver, NVDA), would still trip on. Three ideas carry most of it.

**1. Never lose the focus.** When the button you just pressed disappears (a confirm row closes, a card is deleted, the timer stops), the browser drops the focus back to the top of the page and you have to Tab all the way down again. Now the focus goes somewhere sensible, with `focusSoon()` in `components/useAnnounce.tsx` (it waits one frame, so React has drawn the change first):
- Flashcards (`ReviewView.tsx`): flipping puts the focus on the grade buttons' group; grading puts it on « J'ai ma réponse », so Space or Enter still flips the next card. Not the answer box: on a phone, that would pop the keyboard up on every card.
- « Voir l'explication » / « Voir la solution » / « Je n'ai pas compris »: the focus goes to the text that just appeared, so it is read (`CardExplanation.tsx`, `PracticeView.tsx`). « Nouvel exercice » puts it on the new question.
- Deck page (`DeckView.tsx`): « Modifier » jumps to the form at the top; « Annuler » and « Enregistrer » come back to that card; deleting a card goes to the next card (`neighbourAfterRemoval` in `lib/a11y.ts`, tested). The study slots do the same.
- Delete course / deck: a new `ConfirmRow.tsx`. Escape closes it, and « Garder » puts the focus back on the link that opened it.
- Concentration (`FocusView.tsx`): starting puts the focus on the clock, stopping on the start box. « Masquer » on the first steps goes to « Mes cours ».

**2. Say it once, out loud.** A box with `role="status"` that appears at the same moment as its text is often not read at all. So `useAnnounce()` draws one empty status box from the start and only changes its text. `freshMessage()` (tested) adds an invisible space when the same sentence comes twice, otherwise « Carte supprimée » after a second delete would be silent. Now read out: card added / saved / deleted, file read (« 12 cartes trouvées »), course and deck created, exam dates, timer started and finished (`startSentence` / `endSentence` in `lib/study/focus.ts`, tested), the exercise check. Two places talked too much and were calmed down: the Labo result box was a live region, so it was read again after every key; now it waits until you stop typing for 900 ms. The CSV preview count was read on every key typed in the paste box; now it's said once when a file is read.

**3. Errors belong to their field.** An error under a form used to be read once and then forgotten. Now the field it's about gets `aria-invalid` (« invalide ») and `aria-describedby` pointing to the message (read again each time you come back to the field), and the focus goes there: course name or code, deck name, exam date, the empty side of a card, email or password (`credentialsErrorField` in `lib/auth/validation.ts`, tested), the exercise answer, a Labo box with something that isn't a number. Also in Labo: each box now says its letter (« Valeur B »), not « Valeur » six times. On the deck page, each « Modifier » / « Supprimer » is described by its card's question.

Left for you to choose: the running clock is silent (reading it every second would be unbearable). A screen reader user hears the start and the end only; a « 5 minutes left » announcement could be added if you'd like one.

Files: `lib/a11y.ts` + `lib/a11y.test.ts` (new), `components/useAnnounce.tsx` (new), `components/ConfirmRow.tsx` (new), and ReviewView, CardExplanation, PracticeView, DeckView, CourseView, CoursesView, FirstSteps, FocusView, SlotPlanner, LabView, AuthForm, AccountView.

Tests: 231 before, 250 after.

### Review fixes

- **An error is read once.** Where the focus moves to the box an error is about, the message no longer also has `role="alert"` (the box reads it through `aria-describedby`; with both, it was said twice). It keeps `role="alert"` only when no box is to blame.
- **A network error doesn't blame the Name box.** `courseErrorField` in `lib/study/validation.ts` (tested) points only `checkCourse`'s exact sentences at a box. In Labo, a box that isn't a number always shows « mal écrit » first, so its `aria-describedby` points to a sentence that exists and is about it.
- **Grading the last card** sends the focus to « Terminé ! » instead of a button that no longer exists.
- Checked and left: « Nouvel exercice » did not lose its `useRef` in this Next version (16.4.5 keeps the page mounted when only `?graine=` changes), so no change there.

### Exercise
Turn on VoiceOver (Mac: Cmd+F5) or NVDA (Windows, free). On a deck page, delete two cards in a row with the keyboard only. Listen: is « Carte supprimée » said both times? Now, in `useAnnounce.tsx`, replace `freshMessage(prev, text)` by just `text` and try again. Explain in one sentence why the second delete went silent.

## Exam mode shows every card, and « Renommer » (Dec 2026)

**1. Every card is seen before the exam.** The course page promised « les cartes seront planifiées pour que tu les revoies toutes avant », but a deck never started more than 20 new cards a day. With 100 new cards and an exam in 3 days, 40 were never shown. Now `newLimit()` in `lib/study/sm2.ts` works backwards from the date: 100 cards / 3 days, rounded up, is 34 a day. It never goes under 20, so a far exam changes nothing. The division counts today but not the exam day, like « environ 34 par jour » in `readiness.ts`, so the two numbers agree.

**Why count the cards you already started today?** `unseen` includes them. Without that, the limit would shrink while you review: after 10 cards, 90 / 3 = 30 minus the 10 done leaves 20 instead of 24.

**The home screen's cap.** Home stops at 80 cards a day. Early on that's fine: a card cut today comes back tomorrow, and the limit is worked out again each day. In the last 7 days there may be no tomorrow, so that course isn't cut any more (`EXAM_RUSH_DAYS` in `lib/study/today.ts`). The other courses get what's left of the 80, and the line under the list says « ton examen passe d'abord ». The test in `today.test.ts` plays every day until the exam, doing only what the home screen offers, and checks that every card was seen.

**2. A typo no longer costs you your cards.** The stores could already rename (`updateCourse`, `renameDeck`), but no button used them. `components/RenameForm.tsx` is one form for both: the page gives it the current name and an `onSave` function, and the form doesn't know if it's saving a course or a deck. That's "passing a function as a prop". A course also gets the code box; a deck leaves `code` out, so the box isn't drawn. While it saves, Escape and « Annuler » do nothing: the change is already on its way, so closing would look like a cancel that didn't work.

**Files.** `lib/study/sm2.ts`, `lib/study/today.ts`, `lib/study/validation.ts` (`deckErrorField`), `components/RenameForm.tsx` (new), `components/CourseView.tsx`, `components/DeckView.tsx`, `components/TodayPlan.tsx`. Tests: 250 before, 262 after.

### Exercise
You may want the eve of the exam free of NEW cards, just for reviewing. In `newLimit`, spread the cards over one day less (`daysBetween(today, exam) - 1`), but never divide by 0: what should happen on the eve itself? Predict what the four « every card is seen before the exam » tests will say, then run them.

## Design pass (Dec 2026)

A review of the real screens (phone and laptop, light and dark) found five things worth fixing. No new feature, nothing changes in what is saved.

**1. Home cut the deck name.** A row read « Calcul intégral · Intégration par par… »: the course name whole, and the part that tells two rows apart cut off. The deck name is now on its own line and wraps; the course and the exam are on the small line under it (`components/TodayPlan.tsx`).

**2. Four grade buttons that looked the same.** « À revoir » now has a red border and red text, « Bien » (the usual answer) a blue border on a light blue background. « Difficile » and « Facile » stay plain (`components/ReviewView.tsx`). The word is still on each button, so colour is never the only clue, and each colour pair was checked: at least 5.3:1 for text in both themes (the rule is 4.5:1).

**3. The decks come first on the course page.** You open a course to press « Réviser », but on a phone the decks started two screens down, under the exam dates and the stats. The block was moved up in `components/CourseView.tsx`.

**The concept: order in the code = order for the keyboard.** CSS can show things in another order (`order-first`, `flex-col-reverse`), but the Tab key and screen readers follow the order in the code. So when the reading order should change, move the block itself. Then eyes, keyboard and screen reader all agree.

**4. « Modifier » and « Supprimer » were 20px tall and close together.** A thumb needs about 44px. `tapLink` in `components/ui.ts` is the usual link, 44px tall: only the touch area grows, the words keep their size. It is also used for « Retirer » (exam dates, study slots), « Voir la réponse » and « Supprimer ce cours / ce paquet ». Negative margins (`-mb-3`) give most of the extra height back, so a flashcard grows by only 4px. The exam dates and study slots do get taller.

**5. « mode examen » explained nothing.** The deck page now says « examen prévu : les cartes reviennent plus souvent quand il approche ». That is what `dueDate()` in `lib/study/sm2.ts` does: with an exam ahead, a card never waits more than half the days left before the eve.

**Files.** `components/TodayPlan.tsx`, `ReviewView.tsx`, `CourseView.tsx`, `DeckView.tsx`, `MistakesView.tsx`, `SlotPlanner.tsx`, `ConfirmRow.tsx`, `ui.ts`, `README.md`. Tests: 262 before, 262 after (no logic changed).

### Exercise
On the course page, press Tab from the top and say out loud what gets the focus. Then, only as an experiment, add `flex flex-col-reverse` to the page's outer `<div>`: the screen is upside down, but what does Tab do? Undo it afterwards.

## Screenshot pass (Jan 2)
**1. Two screens, two counts.** The home ring said 6 cards « acquises » and the course page said 4. Each had its own rule. The ring (`lib/study/progress.ts`) now calls `cardMastery()` from `mastery.ts`, and a test keeps the two equal.

**The concept: one rule, one place.** When two files each decide what « acquise » means, they drift apart without any error. Write the rule once and call it everywhere.

**2. Sideways scroll on small phones.** At 360px the menu was wider than the screen, so the whole page slid. The links in `NavBar.tsx` are a bit smaller and closer together.

**3. « R é vise ».** The highlighter adds space around a word, which split the logo. `.mark-in-word` in `globals.css` cancels it inside a word.

**4. Lonely punctuation.** A « . » or « ) » after a formula could fall alone on the next line. `RichTextView.tsx` keeps it with a short formula.

**Exercise.** In DevTools, set the width to 360px and make the menu text bigger until the page slides sideways. What is the biggest size that still fits?

## Exercices d'anatomie (Jan 2)
The plan's goal named three subjects (Calcul 2, chimie, anatomie), and the third one was missing. Now `/exercices` has « Termes de position » (proximal, latéral, profond...) and « Mouvements » (flexion, abduction, supination...). You tap one of four answers, and the solution has the same three levels as the others.

**The concept: put the facts in a table, and let the code ask the questions.** `AXES` in `lib/practice/anatomy.ts` lists body parts in order: épaule, coude, poignet, doigts. That one line gives 12 questions, because the code picks two parts and compares their places in the list. To add questions, you add a word to a list, not a question.

**Wrong choices have to be wrong for sure.** The elbow is « distal » to the shoulder, but it's also lower. If « inférieure » were one of the choices, there would be two right answers. Each table has an `other` line with terms that can't apply, and a test guards it.

**Files.** `lib/practice/anatomy.ts` (the tables and the two generators), `anatomy.test.ts` (answers compared with facts written by hand), `types.ts` (an exercise can now have `choices`), `components/PracticeView.tsx` (the four buttons).

**Exercise.** Add « le tibia » and its neighbours as a new axis, from the surface to the inside: la peau, le mollet, le tibia. Before you run it, write down the answers you expect.

## La semaine passée (Jan 2)
From Monday to Wednesday, the home page shows last week: time studied, cards that became « acquises », and the share you remembered. It stays hidden if last week was empty. Nothing new is saved: it only reads your answers and focus sessions.

**The concept: decide what a number means before you count it.** « Retenu » could be every good answer, but a card you miss and get right two minutes later would push it up. So it only counts the first answer of a day, on a card you already saw on an earlier day. « À revoir » is the only answer that counts as forgotten.

**Files.** `lib/study/recap.ts` (the rules), `recap.test.ts`, `components/WeekRecap.tsx` (the card), `lib/study/overview.ts` (now also hands over the reviews it had already loaded).

**Exercise.** In `recap.ts`, set `RECAP_DAYS` to 7 to see the card all week. Which test fails, and why is it right to fail?

## Trois nouveaux exercices (Jan 2, second round)
**Fractions partielles.** A fraction like (3x - 2)/(x(x - 1)) has no direct antiderivative, so you split it into A/x + B/(x - 1), and each piece gives a logarithm. To find A and B, replace x by each root: one term disappears each time. The code works backwards: it picks A and B first and builds the question from them, so the answer is always clean.

**Intégrale définie.** The answer is a number, F(b) - F(a). Between two curves, find where they cross, test a point to see which one is on top, then integrate top minus bottom. The tests use Simpson's rule, which adds up thin slices without any antiderivative, so it checks the answer a different way.

**pH et pOH.** pH = -log[H3O+], and pH + pOH = 14 at 25 °C. The decimals of a pH match the significant figures of the concentration. "Within 1 %" is a bad rule for a logarithm: 1 % of pH 12 is 0,12, about 30 % off in concentration. So `isClose` can also use a plain distance.

**Files.** `lib/practice/partial-fractions.ts`, `definite-integral.ts`, `ph.ts` and a test next to each.

**Exercise.** Open `definite-integral.ts` and find where the bounds are picked. Make the numbers bigger, then run `npm test`: does Simpson still agree?

## Annuler, notes and sauvegarde (Jan 2, second round)
**Undo.** Before each answer, the review page keeps a copy of how things were (`before` in `ReviewView.tsx`). "Annuler" puts the copy back. This is easy because `answer()` never changes the old session, it returns a new one: that habit is called **immutability**.

**A note after a miss.** "Écrire une note" (`CardNote.tsx`) saves into the Rapide version of the card's explanation, so the database didn't change.

**A backup file.** On /compte you can download everything as one JSON file and add it back later. Three functions in `lib/study/backup.ts` do it: `makeBackup`, `parseBackup`, `planRestore`. The strongest test is a **round trip**: save, restore in an empty account, save again, and the two files must be identical.

**The concept: never trust a file.** Someone can edit it, or it can be cut in half. `parseBackup` checks every value with the same rules as the forms, leaves out the bad ones and counts them.

**Worth knowing.** If you restore into the same account, your hours and study slots stay with the original course (they are never counted twice). Delete the original and they go with it.

**Exercise.** Download your backup, open it in a text editor, break one date, and add it back. What does the page say?

## Acquise: two different days (Jan 2, second round)
A card used to be « acquise » after two good answers in a row, even ten minutes apart. Now they have to be on two different days, and « Difficile » doesn't count as a good answer. For the same reason, passing a card again the same evening no longer makes its next wait longer: four times through a deck used to send its cards 38 days away. One constant, `SAME_DAY_COUNTS` in `lib/study/sm2.ts`, brings the old rule back.

Nothing saved was changed. The state of a card is always computed from its answers, so changing the rule updates every card at once, both ways.

## Bugs found by using the app on a phone (Jan 2, second round)
**1. A double tap graded the card unseen.** The card flips, the grades arrive under your finger, and the second tap picks one. `components/tapGuard.ts` ignores taps for 0,4 s after the page changes.

**2. Deleting a card asked nothing.** A double tap deleted two cards. Now it asks first, like decks and courses.

**3. A long formula was cut off on the left in review.** A CSS grid column grows with its content unless you write `minmax(0, 1fr)`.

**4. Importing ate the math.** « 0<p<1 et q>0 » looked like an HTML tag `<p ...>`. The pattern in `csv.ts` now wants a real tag.

**The concept: a test checks what you thought of, a person finds the rest.** Every test passed while these bugs were there. Using the app like a tired student at midnight found them in a few minutes.

**Exercise.** Set `QUIET_MS` to 0 in `tapGuard.ts`, run the app on your phone and double tap « J'ai ma réponse ». Then find the smallest value that fixes it for you.
