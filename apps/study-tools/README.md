# Révise (study-tools)

Flashcards for cégep courses, in French. Make a course (Calcul 2, Chimie générale...), put decks of cards in it, and review them with the keyboard. Cards understand a little Markdown (`**gras**`, `*italique*`, `` `code` ``) and LaTeX math (`$\int x\,dx$` or `$$...$$` on its own line).

Stages 1 and 2 of 4 are done (see `PLAN.md`): flashcards, spaced repetition (SM-2), exam mode and CSV/Anki import. The focus timer and the exercise generators come later.

## Run it

```bash
cd apps/study-tools
npm install
npm run dev        # http://localhost:3002
npm test           # logic tests (Vitest)
npm run lint
```

Without Supabase keys the app runs in **demo mode**: accounts and cards are saved only in this browser (a yellow strip says so). Don't use a real password in demo mode.

With keys: copy `.env.example` to `.env.local`, use the **same Supabase project as media-log**, and run `supabase/migrations/20261204100000_study_tables.sql` in its SQL Editor (see the root `SETUP-NEEDED.md`).

## Test it by hand

1. `npm run dev`, open http://localhost:3002, click "Créer un compte".
2. Add a course "Calcul 2", code "MAT-203".
3. Open it, add a deck "Intégrales".
4. Add a card: front `Primitive de $x^2$ ?`, back `$$\frac{x^3}{3} + C$$`. The preview under the form shows the math.
5. Click "Réviser": Space flips the card, 1 to 4 grades it. "À revoir" (1) puts the card back at the end.
6. Back on the deck, the plan now says "Rien à réviser aujourd'hui" and when the next card comes back. "Tout revoir" reviews them anyway.
7. In the course, add an exam date 3 days from now: the deck page says "mode examen", and no card will wait past the day before.
8. In the deck, open "Importer des cartes" and paste `recto,verso` then `"2 + 2, en mots",quatre`: the preview shows 1 card, with the comma kept in the front.
9. Type `<b>test</b>` on a card: it must show as plain text, not bold (that's the XSS protection working).

## How it's built

- `lib/auth/`: login, with a Supabase version and a demo version behind one interface (same idea as media-log).
- `lib/study/`: the data (courses, decks, cards, reviews), the card text renderer, the review session, SM-2 spaced repetition (`sm2.ts`) and the CSV import (`csv.ts`). Pure functions, tested in `study.test.ts` and `sm2.test.ts`.
- `components/`: the screens. `app/`: the URLs (`/cours/[id]`, `/paquet/[id]`, `/paquet/[id]/reviser`).
- `supabase/migrations/`: the 4 `study_` tables with Row Level Security (each person sees only their own data).
