# Révise (study-tools)

Flashcards for cégep courses, in French. Make a course (Calcul 2, Chimie générale...), put decks of cards in it, and review them with the keyboard. Cards understand a little Markdown (`**gras**`, `*italique*`, `` `code` ``) and LaTeX math (`$\int x\,dx$` or `$$...$$` on its own line).

Stage 1 of 4 is done (see `PLAN.md`). Spaced repetition, the focus timer and the exercise generators come later.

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
6. Type `<b>test</b>` on a card: it must show as plain text, not bold (that's the XSS protection working).

## How it's built

- `lib/auth/`: login, with a Supabase version and a demo version behind one interface (same idea as media-log).
- `lib/study/`: the data (courses, decks, cards, reviews), the card text renderer and the review session logic. Pure functions, all tested in `study.test.ts`.
- `components/`: the screens. `app/`: the URLs (`/cours/[id]`, `/paquet/[id]`, `/paquet/[id]/reviser`).
- `supabase/migrations/`: the 4 `study_` tables with Row Level Security (each person sees only their own data).
