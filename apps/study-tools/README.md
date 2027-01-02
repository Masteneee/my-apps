# Révise (study-tools)

Flashcards for cégep courses, in French. Make a course (Calcul 2, Chimie générale...), put decks of cards in it, and review them with the keyboard. Cards understand a little Markdown (`**gras**`, `*italique*`, `` `code` ``) and LaTeX math (`$\int x\,dx$` or `$$...$$` on its own line).

Stages 1 to 4 are done (see `PLAN.md`), except putting it online: flashcards, spaced repetition (SM-2), exam mode, CSV/Anki import, a focus timer ("Juste 5 minutes" and pomodoro) with weekly stats and a streak, and practice exercises (Calcul 2 integrals, chemistry with pH, anatomy) with solutions in three levels of detail. Stage 5 (the must-haves: answer before you flip, exam-aware spacing, today's plan, mixed review, study slots and their .ics file, explanation levels) is done too. Extras: a mastery map, a recap of last week on the home page, a mistake notebook ("Carnet d'erreurs"), "Prêt pour l'examen ?" and a lab uncertainty calculator ("Labo"). Not online yet.

## Run it

```bash
cd apps/study-tools
npm install
npm run dev        # http://localhost:3002
npm test           # logic tests (Vitest)
npm run lint
npm run build      # production build (also checks the TypeScript types)
```

Without Supabase keys the app runs in **demo mode**: accounts and cards are saved only in this browser (a yellow strip says so). Don't use a real password in demo mode.

With keys: copy `.env.example` to `.env.local`, use the **same Supabase project as media-log**, and run every file in `supabase/migrations/` in its SQL Editor, in filename order (see `docs/SETUP-NEEDED.md`).

## Test it by hand

1. `npm run dev`, open http://localhost:3002, click "Créer un compte".
2. Add a course "Calcul 2", code "MAT-203".
3. Open it, add a deck "Intégrales".
4. Add a card: front `Primitive de $x^2$ ?`, back `$$\frac{x^3}{3} + C$$`. The preview under the form shows the math.
5. Click "Réviser": type your answer in the box (or not) and press Entrée, or press Espace without typing, to flip the card. What you typed shows above the real answer. 1 to 4 grades it. "À revoir" (1) puts the card back at the end.
6. Back on the deck, the plan now says "Rien à réviser aujourd'hui" and when the next card comes back. "Tout revoir" reviews them anyway.
7. In the course, add an exam date 3 days from now: the deck page says "examen prévu : les cartes reviennent plus souvent quand il approche", and no card will wait past the day before.
8. In the deck, open "Importer des cartes" and paste `recto,verso` then `"2 + 2, en mots",quatre`: the preview shows 1 card, with the comma kept in the front.
9. Type `<b>test</b>` on a card: it must show as plain text, not bold (that's the XSS protection working).
10. Click "Concentration" at the top. Pick a course, press "Juste 5 minutes": a 5:00 clock counts down and the tab title shows it. Refresh the page: the clock keeps going.
11. Press "Arrêter" after a minute or two: it says how many minutes were saved, and "Ta semaine" shows them under the course, with "1 jour de suite".
12. Start "Juste 5 minutes" again and wait until the end: it offers "Continuer 20 minutes".
13. Open the course page: it shows this week's focus time and a "Juste 5 minutes" button that starts on that course.
14. Optional, with the Shorts blocker loaded in Chrome: switch YouTube off in its popup, start a pomodoro here, and open youtube.com: Shorts are hidden anyway, and the popup says "Focus session until ...". Press "Arrêter": your switch is back to off.
15. Back on the home screen, "Aujourd'hui" lists the decks to review today, the course with the soonest exam first, never more than 80 cards in total (except in the last 7 days before an exam: that course then shows its whole share, so you see every card in time). A line opens that deck's review, which stops after its share.
16. In a course with 2 or more decks of cards, "Révision mélangée": untick one deck, press "Réviser 2 paquets mélangés": cards of both decks come mixed.
17. On the Concentration page, "Mes plages d'étude": add today's day, a time and "Bibliothèque". The home screen then shows "Prévu aujourd'hui : ...". "Ajouter à mon calendrier (.ics)" downloads the slots as a calendar file; open it in Google Agenda or Apple Calendar.
18. Open a deck, write a card, open "Explication (facultatif)" and fill Rapide and Pas à pas (leave Standard empty). In review, flip the card: "Voir l'explication" shows Pas à pas first (the closest more detailed version). Pick Rapide, then "Je n'ai pas compris" goes back to Pas à pas. Your last choice is remembered for that course.
19. Click "Exercices", then "Intégration par parties": an integral with random numbers. "Voir la solution" shows the Standard version; "Je n'ai pas compris" switches to "Pas à pas". Press "Nouvel exercice" and open the solution: it remembers "Pas à pas".
20. In "Stœchiométrie", type a wrong number, then the answer from the solution (with a comma): the first says "Pas tout à fait", the second "Bonne réponse".
21. In "Termes de position" (Anatomie), tap a wrong answer, then the right one: "Pas tout à fait", then "Bonne réponse". "Voir la solution" has the three levels.
22. Study one week, then open the home page the next Monday, Tuesday or Wednesday: "La semaine passée" shows your time, the cards you learned and the share you remembered.
23. In a review, tap the wrong grade, then "Annuler ma dernière réponse": the card comes back, flipped. "Écrire une note" under a flipped card saves into its Rapide explanation.
24. On "Compte", "Télécharger mes cours" gives a .json file. Choose it under "Ramener une sauvegarde": it says what's inside, and "Ajouter" adds a copy next to your courses.
25. Pass a card twice in one evening: it stays "En cours" on the course page. Pass it again another day: "Acquise".

## How it's built

- `lib/auth/`: login, with a Supabase version and a demo version behind one interface (same idea as media-log).
- `lib/study/`: the data (courses, decks, cards, reviews), the card text renderer, the review session, SM-2 spaced repetition (`sm2.ts`) and the CSV import (`csv.ts`). Pure functions, tested in `study.test.ts` and `sm2.test.ts` (and with random inputs in `fuzz.test.ts`).
- `lib/lab/uncertainty.ts`: the "Labo" calculator (sums add absolute uncertainties, products add relative ones), tested in `uncertainty.test.ts`.
- `lib/practice/`: the exercise generators (Calcul 2, Chimie, Anatomie), their three explanation levels, and the tests that check every answer. Adding a subject = one file + one line in `index.ts`.
- `lib/study/clock.ts` with `components/useToday.ts`: "today" that changes at midnight while a page stays open. A year of data, a full browser storage and time passing are tested in `data-time.test.ts`.
- `lib/study/focus.ts`: the focus timer and its stats (week per course, streak), tested in `focus.test.ts`. `focus-signal.ts` tells the Shorts blocker extension a session is running.
- `lib/study/backup.ts`: the backup file (save, check, bring back), tested in `backup.test.ts`.
- `lib/study/recap.ts`: last week's numbers for the home page, tested in `recap.test.ts`.
- `components/`: the screens. `app/`: the URLs (`/cours/[id]`, `/paquet/[id]`, `/paquet/[id]/reviser`, `/concentration`, `/exercices`).
- `supabase/migrations/`: the `study_` tables with Row Level Security (each person sees only their own data). `supabase/tests/` checks those rules on a throwaway database: `tools/supabase-test/run.sh apps/study-tools` from the repo root.
