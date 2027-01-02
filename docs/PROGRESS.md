# PROGRESS.md

Legend: `[ ]` to do, `[x]` done, `[?]` needs my choice, `[!]` failed (reason noted)

## Status
Done: shorts-blocker (3/3), wondered-site (4/4), media-log (7/7), wellbeing-app (5/5), budget-app phases 0 to 5, workout-app phases 0 to 5, study-tools stages 1 to 5. Nothing is deployed, and media-log and wellbeing-app run in demo mode with sample data until Supabase/TMDB/IGDB keys exist.
Waiting on me: allow Health Canada sites (food diary data) and pick how PR 4 lands. Optional: a free Finnhub key for live prices in budget-app's Practice tab.
Best next thing for me to do: create one Supabase project and run the media-log migrations (SETUP-NEEDED.md), so the flagship app can be tested for real before deploying.

## 1. shorts-blocker (Chrome extension)
- [x] Stage 1: Skeleton + YouTube
- [x] Stage 2: Other sites + settings
- [x] Stage 3: Polish + tests

## 2. wondered-site ("Have you ever wondered")
- [x] Stage 1: Skeleton + content system
- [x] Stage 2: Discovery
- [x] Stage 3: Video + interactivity
- [x] Stage 4: Ship it
- [x] Extra (marathon, Dec 11): "Did it stick?" quiz and "Jump to the answer".
  Each question can end with one multiple-choice question. Tap a choice and the page says right or not, with one line on why.
  Nothing is saved or sent. A video can also get an `answer_at` time, which adds a button that starts it at the answer.
  All three questions have a quiz now; none has a video yet, so the jump button waits for your first upload.
  Concept: the quiz text is checked when the site builds (zod `superRefine`), so a typo like a wrong answer number stops the build instead of reaching readers.

## 3. media-log (flagship)
- [x] Stage 1: Skeleton + accounts
- [x] Stage 2: Database + movies
- [x] Stage 3: Unified search
- [x] Stage 4: Tracking + diary
- [x] Stage 5: Social
- [x] Stage 6: Stats + bridge recommendations
- [x] Stage 7: Ship + portfolio
- [x] Extra: home screen (friends' activity + picks per type)
- [x] Extra: title pages, endless home, AniList + Steam import
- [x] Extra: search tags, filters and browse by tag
- [x] Extra: smarter picks (same creator, fans also loved, everyone's ratings, dislikes)
- [x] Extra: recent news on title pages
- [x] Extra: albums (MusicBrainz) as a seventh section
- [x] Extra (marathon, Dec 11): taste match on other people's profiles.
  Built: a percentage of how close your ratings are to theirs, a word for it ("Close"), and up to 3 titles you disagree on most.
  Hidden until you share 5 rated titles; private profiles never show it (their logs never load).
  Logic in lib/media/taste.ts with 4 tests; the card is components/TasteMatchCard.tsx.
  Concept worth understanding: turning an average gap into a percentage you can check by hand.
- [x] Extra (marathon, Dec 11): diary heatmap on the stats page.
  Built: the last 6 months as a film strip, one frame per day, brighter the more you logged, plus your busiest day.
  Days follow the diary's own rule (finished day, or logged day in your time zone).
  Logic in lib/media/stats.ts (diaryHeatmap) with 2 tests; drawn in StatsView.tsx with CSS only.
  Concept worth understanding: count into a Map first, then build the grid.
- [x] Extra (marathon, Dec 11): challenges on your own stats page.
  Set goals like "52 movies this year" or "100 of anything", up to 5, each with a bar and one calm line ("3 to go, and you're on pace").
  Counts different titles you finished this year, so a rewatch counts once. Kept on this device, so no new database table.
  Logic in lib/media/challenges.ts with 5 tests; the card is components/ChallengesCard.tsx.
  Concept worth understanding: never trust what comes back from localStorage. cleanChallenges checks every value before the app uses it.
- [x] Extra (marathon, Dec 11): tier lists (/u/<name>/tiers, linked from the profile next to Stats).
  Every rated title sits in an S, A, B, C or D row from its newest star rating (5★ = S, under 2★ = D), with tabs per media type.
  On your own list, tap a poster then a row to move it; moves stay on this device, and "Put everything back by rating" undoes them. Others see rating rows only.
  Logic in lib/media/tiers.ts with 5 tests; the page is components/TierListView.tsx. Tap-to-move instead of drag, because dragging is fiddly on phones.
  Concept worth understanding: storing only the differences (the moves), not the whole board, so new ratings still land in the right row.
- [x] Extra (marathon, Dec 11): Letterboxd import (third panel on /import).
  Pick diary.csv, ratings.csv, watched.csv or watchlist.csv from Letterboxd's export; the file is read in the browser.
  Only names and years go to POST /api/import/letterboxd, 20 at a time, which finds each film on TMDB (own rate limit, 30 a minute).
  A film is matched only on the same title and a year within one; anything else is listed as "couldn't be matched" instead of guessed.
  Concept worth understanding: a CSV reader has to handle quotes, because "Crouching Tiger, Hidden Dragon" has a comma inside the name.
- [x] Extra (marathon, Dec 11): Goodreads import (fourth panel on /import), and one shared match route.
  Pick goodreads_library_export.csv; Read, Currently reading and Want to read keep their shelf, whole stars become our stars.
  Books are matched on Open Library by main title (series like "(Dune, #1)" and subtitles left out) plus the author's last name.
  Letterboxd and Goodreads now share lib/import/csv.ts, lib/import/match.ts and POST /api/import/match (the Letterboxd-only route is gone).
  Concept worth understanding: a generic function (matchInBatches<Row>) that works for any kind of row, given small functions that say how to read it.

## 4. wellbeing-app
- [x] Stage 1: Skeleton + accounts + PWA
- [x] Stage 2: Daily check-in
- [x] Stage 3: Streaks + calendar
- [x] Stage 4: Friends + shared streaks
- [x] Stage 5: Insights + ship
- [x] Extra (marathon, Dec 11): gentle patterns on the Insights page.
  Built: a Patterns card with average mood per weekday and a "bounce back" line (after a low day, how often the next day was better).
  It stays hidden until there are enough check-ins (3 per weekday, 3 low days).
  Logic in lib/patterns.ts with 7 tests; the card is in InsightsView.tsx.
  Concept worth understanding: bucketing, which means sorting values into groups first and then averaging each group.
- [x] Extra (marathon, Dec 11): daily reminder on the profile page.
  Pick a time and download a small calendar file (.ics); your phone's calendar then reminds you every day, with a link to the check-in page.
  A web app can't wake your phone at a set time without a push server, but your calendar already can. Nothing is sent anywhere.
  Logic in lib/reminder/ics.ts with 3 tests; the card is components/ReminderCard.tsx.
  Concept worth understanding: RRULE:FREQ=DAILY. One event, repeated by the calendar itself, instead of 365 events.

## 5. budget-app (plain HTML/JS, see its CLAUDE.md)
Group small tasks: one subagent per phase is fine for phases 0 to 2.
- [x] Phase 0: Setup (0.1)
- [x] Phase 1: Log money (1.1 to 1.6)
- [x] Phase 2: See it (2.1 to 2.4)
- [x] Phase 3: Goals without guilt (3.1 to 3.5)
- [x] Phase 4: Learn investing (Finnhub with your own key, Claude's call on 2026-12-04)
- [x] Phase 5: Must-haves (5.1 to 5.5: fair vs last month, bills, month recap, bank CSV import, quick add; done 2026-12-10)
- [x] Extra (marathon, Dec 11): goal pictures.
  Each savings goal shows a small hand-drawn picture (suitcase, laptop, car, bike, phone, console, home, gift, or a savings jar) that fills with copper from the bottom as you save.
  It's guessed from the goal's name ("Trip to Japan" gets the suitcase, "Nouvel ordi" the laptop), or you pick one when you create the goal. Older goals just get a guess.
  Logic in logic.js (guessGoalPicture, goalPictureFor, goalFillHeight) with 2 tests; the drawing is makeGoalPicture in app.js.
  Concept worth understanding: an SVG clipPath. The same shape is drawn twice, and the filled copy is cut to a box whose height is your progress.

## 6. workout-app (plain HTML/JS, see its CLAUDE.md)
Group small tasks: one subagent per phase is fine for phases 0 to 3.
- [x] Phase 0: Setup (0.1)
- [x] Phase 1: Routine builder (1.1 to 1.5)
- [x] Phase 2: Log workouts (2.1 to 2.5)
- [x] Phase 3: Beginner layer (3.1 to 3.4)
- [x] Phase 4: Accounts (4.1 to 4.3; stays off until config.js has the shared Supabase project's URL and anon key)
- [x] Phase 5: Community (sharing, upvotes, comments, forks, moderation, 18+)
- [ ] Phase 6: Must-haves (muscle map, food diary, reading cards...). 6.1, 6.2 and 6.6 done; 6.3 to 6.5 wait on the Canadian Nutrient File.
  6.6 (marathon, Dec 11): a "card of the day" at the top of the Learn tab, 31 cards on training, sleep and food.
  Each card is written from Canada's movement guidelines, Canada's food guide or the WHO fact sheet, and links to that page.
  The day picks the card (days since Jan 1 modulo 31), so it changes at midnight and every card shows before one repeats.
  Concept worth understanding: the % (modulo) operator to wrap a growing number around a list, and the trick that keeps it positive.
- [x] Extra (marathon, Dec 11): road to a goal lift on the Progress card.
  Built: type a goal weight per exercise and get a rough date, from a straight line fitted to your strongest set per workout day.
  It only guesses with 3 workout days over 2 weeks, and says "flat" or "more than a year" instead of an unreal date.
  Logic in logic.js (goalProjection) with 3 tests; goals are saved on the device in storage.js.
  Concept worth understanding: the line of best fit (least squares), the same maths as a lab report's trend line.

## 7. study-tools
- [x] Stage 1: Courses + flashcards
- [x] Stage 2: Spaced repetition + exam mode
- [x] Stage 3: Focus timer + anti-procrastination (with the Shorts blocker link)
- [x] Stage 4: Practice generators (with the explanation levels; going online waits for the owner)
- [x] Stage 5: Must-haves + explanation levels (5.1 to 5.7, done 2026-12-10)
- [x] Extra (marathon, Dec 11): exam readiness and review calendar on each course's page.
  Built: a "Prêt pour l'examen ?" card (share of cards acquises, cards left, cards per day until the exam).
  Under it, 12 weeks of squares, darker the more answers that day.
  Logic in lib/study/readiness.ts with 7 tests; drawn by components/ExamReadiness.tsx.
  Concept worth understanding: rounding on purpose (floor for the percentage, ceil for the daily pace).
  Also a gentle streak under the calendar: one free day per week, so one missed day never wipes it.
- [x] Extra (marathon, Dec 11): Labo tab (/labo), an uncertainty calculator for lab reports.
  Type each measurement with its ±, pick "produit/quotient/puissance" or "somme/différence", and read the result as (2,50 ± 0,08) g/mL with the relative uncertainty.
  Rounds ± to 1 significant figure (or 2) and the value to the same decimal place. No account needed; nothing is saved.
  Logic in lib/lab/uncertainty.ts with 8 tests; the page is components/LabView.tsx; a "Labo" link is in the top bar.
  Concept worth understanding: sums add absolute uncertainties, products add relative ones (times the power). Check it matches your teacher's rule.

## Review pass (marathon, Dec 11, 05:35 run)
Every app's tests pass (media-log 583, study-tools 144, wellbeing-app 381, wondered-site 55, budget-app 166, workout-app 136, shorts-blocker 85) and lint is clean. The three Next.js builds stop at next/font here because Google Fonts is blocked in the cloud; `tsc --noEmit` is clean, so run `npm run build` once on your PC.
- [x] media-log: a stray quote mid-cell (The 12" Single) no longer eats the rest of a CSV; "Kurt Vonnegut Jr." matches on Goodreads; big imports wait for the server's Retry-After instead of a fixed 20 s; a file that can't be read says so.
- [x] study-tools: readiness % exact (29 of 100 cards = 29 %, not 28 %); Labo rounds negatives like positives, hides 0,30000000000000004, refuses a square root of a negative, says "Il manque un nombre" for an empty box, and shows 9,96 % as 10 %.
- [x] wellbeing-app: long lines in the reminder .ics are folded at 75 characters. wondered-site: a quiz choice of only spaces stops the build.
- [x] budget-app: goal pictures only full at 100 %, only real picture names and categories accepted from storage or a backup, "Transaction Date" is never the bank description column. workout-app: a climb under 0.05 kg a week counts as flat; goal texts follow kg/lb and the real number of weeks; a lift logged only with bodyweight or 12+ rep sets says why it gets no date.
- [x] wondered-site: answer_at can be written "1:05" or "1:02:30" like YouTube shows it (or seconds), and the jump button shows 1:00:00 instead of 60:00.
Concept worth understanding: computers store most decimals as close guesses (0,29 × 100 = 28,999...), so round or compare on purpose, and multiply before dividing when you'll cut decimals with floor.

## UI pass (2026-12-18, branch claude/project-thread-4eeyrl, not merged)
- [x] Craft layer on all 10 apps (motion tokens + reduced motion, focus rings, press states, tabular numbers, 44px targets)
- [x] New identities: wondered-site (museum label), go-under (metro platform), threshold-plans (tokens + light mode)
- [x] Signature moves: media-log posters/diary/stars, study-tools card flip + timer, wellbeing mood colours, budget goal states, workout rest timer, puzzle stamp, shorts-blocker breathing pause
- [x] Second pass: axe check on all pages (0 issues left), 8 review fixes, skip links, browser-bar colours and icons, design/README.md as the shared craft guide
- [x] Dec 19: 4 bug-hunt waves (logic, screens, data and time, fuzzing): 109 bugs fixed plus 13 regressions caught by review, each with a test or a written reason; tests 1,710 -> 2,308
- [x] Dec 19: security review (2 holes fixed by new migrations), 158 real database rule checks for media-log and wellbeing-app (in CI), speed pass (Next.js pages about 30% lighter), keyboard and screen-reader pass on every screen, beginner comments and a code map in each LEARNING.md, tools/design-check.js in CI
- [?] Look at it in a browser and say if it merges into main

## Night on the PC (Dec 21 to 22, branch claude/project-thread-4eeyrl, not merged)
Lint, tests and builds ran on Windows this time, then every app got a review of its bugs and its screens. Whoever reviewed a change never wrote it.
Tests now: media-log 793, study-tools 262, wellbeing-app 472, wondered-site 154, shorts-blocker 156, budget-app 232, workout-app 183, go-under 38, puzzle-grids 66, threshold-plans 40.
- [x] Windows: the media-log tests that read SQL files work with Windows line endings (one check was passing without checking anything).
- [x] Security updates for the packages of the five apps that have some. Left: a low one in study-tools (KaTeX) and four medium ones in wondered-site (Astro), because the fixes change major versions.
- [x] media-log: change the rating, review and finished date of a saved log; an old tab no longer overwrites newer data; "1,000" pages is refused instead of read as 1; the home page no longer scrolls sideways.
- [x] study-tools: exam mode shows enough new cards to finish in time; rename a course or a deck; decks come first on the course page.
- [x] wellbeing-app: edit a habit's name and goal; honest "3 of 5 parts answered"; a real empty state for Insights and Streaks.
- [x] budget-app: Safe to spend counts the bills list; Windows bank files read correctly; two steady columns on a laptop; colours that colour-blind readers can tell apart.
- [x] workout-app: delete a workout, add your own exercise, planks count in seconds. shorts-blocker: TikTok stays visible after "Watch anyway".
- [x] puzzle-grids: long clues wrap and print whole. go-under: shorter weather sign, route drawn like a line map. threshold-plans: the ticket says where you stand. wondered-site: numbered lists, longer search excerpts.
- [?] study-tools: passing a card twice the same evening counts as "acquise". Changing it would re-score past reviews, so it's your call.
- [ ] Never tried yet: a real Supabase database, a real bank CSV, real TikTok, a real phone.
Concept worth understanding: when you save a form, send only what changed. If you send everything, an old tab quietly puts yesterday's values back.

## Screenshot pass (Jan 2, branch claude/project-thread-1c2187, not merged)
Every app except wondered-site (on hold) was opened in a real browser at phone and laptop width, with sample data, and compared before and after.
- [x] Three real bugs: budget-app's + button switched off the Simple / 50/30/20 choice in Plan; study-tools scrolled sideways on 360px phones; its home ring counted more cards "acquises" than the course page.
- [x] Looks: workout-app record stamps and dates, go-under's route line, budget-app's calendar colours, the Révise logo, media-log's film strip and year review, wellbeing-app's export buttons, small wording fixes.
- [?] Look at the before/after page and say if it merges into main.
- [ ] Still not tried: a real phone, real posters and real accounts (the screenshots used stand-ins).
Concept worth understanding: a class used for looks can also be a handle for JavaScript. `.type-button` styled two different groups of buttons, so code meant for one group changed the other. Select by what the code needs (`[data-type]`), not by how it looks.

## Go under and Wellbeing (Jan 2, branch claude/project-thread-tz9v90, not merged)
- [x] go-under step 2a: the map knows the REM (McGill to Gare Centrale, one stop since November 2025), Gare Lucien-L'Allier, Place de la Cité internationale and Promenades Cathédrale. Complexe Les Ailes left: it's part of Centre Eaton now. 41 places, 39 indoor links. The links come from Wikipedia, not from the city's plan.
- [x] wellbeing-app: nothing left to build in its plan. Lint, 472 tests and the build pass. In a real browser with the network off (demo mode), 10 pages opened and a mood picked offline was still there after a reload.
- [x] Phone test of both apps by a separate reviewer, then fixes. wellbeing-app: a check-in left open overnight no longer changes yesterday's answers; "habits done" follows the goals; no "Your turn!" for an archived habit; long names don't scroll the page sideways; demo "Delete my account" really removes the check-ins; small layout fixes. 477 tests.
- [x] go-under: fewest trains when two routes are equally short (Place Ville Marie to Atwater took the REM for one stop for nothing), clearer words ("All inside, on foot. No ticket.", "Or take the REM, 1 stop"). 40 tests.
- [ ] go-under step 2b: needs the city's RÉSO plan as a PDF. Step 3: needs your real walk.
- [ ] wellbeing-app: needs your Supabase project, then the deploy (SETUP-NEEDED.md).
- [x] go-under: a free indoor walk goes first when it's at most 2 steps longer than the ride (McGill to Gare Centrale: on foot, 3 steps). The other way is folded under it. My default, easy to change: `WALK_EXTRA_STEPS` in logic.js.
Concept worth understanding: data-driven code. The route search didn't change; adding a train line was one line of data.
