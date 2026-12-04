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
