# PLAN.md: Study Tools (anti-procrastination + make it stick)

> **Colours:** use the shared navy-ink palette in `design/theme.css` (white + navy in light mode, black + navy in dark mode). Copy its variables into this app's stylesheet when styling starts.

## Goal
Tools that make cégep studying stick and beat procrastination: spaced-repetition flashcards, a focus timer that tracks real study time per course, and subject-specific practice generators (Calcul 2, chimie, anatomie). Built from what I actually need for my own courses.

## The gap
Anki is powerful but ugly and hard to start with. Quizlet removed most free features. Neither knows that a Calcul 2 integral can be generated with infinite variations, or ties focus time to a course.

## Stack
Default. KaTeX for math rendering. Interface in French by default.

## Data model
- `courses`: id, user_id, name, code, color, exam_dates[]
- `decks`, `cards`: front, back (Markdown + LaTeX), course_id
- `reviews`: card_id, reviewed_at, grade, interval_days, ease (spaced repetition)
- `focus_sessions`: user_id, course_id, started_at, minutes, completed

## Stages

**Status (Dec 2026):** Stages 1 to 5 are built and tested; Stage 4's "Deploy" is not done yet. Built on top of the plan: a mastery map, a mistake notebook, "Prêt pour l'examen ?" and a lab uncertainty calculator (`/labo`).

### Stage 1: Courses + flashcards
- Login (reuse), courses, decks, cards with LaTeX support.
- Review mode with keyboard shortcuts.

### Stage 2: Spaced repetition + exam mode
- Implement the SM-2 algorithm in a pure, heavily tested module. LEARNING.md explains it step by step (good practice for an engineer).
- "Exam in X days" mode that schedules reviews to finish before the exam date.
- CSV/Anki import.

### Stage 3: Focus timer + anti-procrastination
- Pomodoro timer linked to a course, with stats on hours per course per week.
- "Just 5 minutes" start button (the hardest part is starting), streaks.
- Integrate with the shorts blocker: the extension can check if a focus session is running and block more sites during it (optional, explain how they talk).

### Stage 4: Practice generators
- Calcul 2: random integration by parts / substitution exercises with step-by-step solutions (use a math library to verify answers).
- Chimie: stoichiometry and unit conversion problems with random values.
- Each generator is a small, tested module so I can add new subjects myself.
- Deploy, README.

### Stage 5: The must-haves (approved 2026-12-04)
See the research report for reasons and sources: https://claude.ai/artifact/TAAdBXL2sUujkyVNCUc5EH (approved by Mastene on 2026-12-04). One stage at a time, in this order.
- **5.1 Answer before you flip (S).** *(Done 2026-12-05.)* Before seeing the back, you commit to an answer (type it, or tap "I have my answer"), then grade yourself. Retrieval works better when you actually try.
- **5.2 Exam-aware spacing (M).** *(Done 2026-12-05.)* Builds on Stage 2's exam mode: as an exam gets close, the gaps between reviews shrink so every card is seen a few times in the last days, not only once. Keep SM-2; FSRS can come later.
- **5.3 Today's plan across courses (M).** *(Done 2026-12-05.)* One home screen: the cards due today in every course, the course with the soonest exam first, and a daily cap so a big import never becomes a wall of 300 cards. (Stage 2 already does this per deck.)
- **5.4 Mixed review (S).** *(Done 2026-12-05.)* A toggle to review several decks (chapters) of a course mixed together instead of one by one ("interleaving").
- **5.5 Study slot planner (M).** *(Done 2026-12-05.)* Pick when and where you'll study ("Tuesday 4 PM, library"). Concrete plans make starting much more likely.
- **5.6 Download study slots as an .ics file (S).** *(Done 2026-12-10.)* One file that adds the slots to any calendar app. No calendar account needed.
- **5.7 Explanation levels (M, Mastene's request).** *(Generator half done with Stage 4 on 2026-12-05; card explanations done 2026-12-10.)* Every step-by-step solution (Stage 4 generators) and every card's optional explanation comes in three versions: **Step by step** (every small step, plain words, nothing skipped), **Standard**, and **Quick** (just the key steps). Rules:
  - The levels are never named or described with percentiles, grades or words like "below average" or "weak". They describe the explanation, never the student.
  - You can switch anytime, on any explanation. An "I didn't get it" button under each explanation opens the next, more detailed version, with no comment and no penalty.
  - The app remembers your last choice per course, privately, and never shows or counts how often you asked for more detail.
  - Tone: honest and calm. Needing more steps is normal; the detailed version is the same content with more of the path shown.

### After Stage 5 (2027-01-02)
- **Anatomie exercises.** *(Done.)* The third subject from the Goal: position terms and joint movements, multiple choice.
- **Weekly recap.** *(Done.)* A nice-to-have from the research report: last week's hours, cards learned and share remembered, Monday to Wednesday.
- **More exercises.** *(Done.)* Fractions partielles, intégrale définie, pH et pOH.
- **Undo, notes, backup.** *(Done.)* Take back a wrong tap, write yourself a note on a card you missed, save everything to a file and bring it back.
- **"Acquise" takes two different days.** *(Done, a default: `SAME_DAY_COUNTS` in `lib/study/sm2.ts`.)*
- **Needs Mastene first:** putting it online, FSRS instead of SM-2 (a new library), phone push reminders (needs a server).

## Kickoff prompt
```
Read CLAUDE.md and PLAN.md. Do Stage 1 only. Start with a short plan,
then build it, commit and push. Update LEARNING.md.
```
