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

## 4. wellbeing-app
- [x] Stage 1: Skeleton + accounts + PWA
- [x] Stage 2: Daily check-in
- [x] Stage 3: Streaks + calendar
- [x] Stage 4: Friends + shared streaks
- [x] Stage 5: Insights + ship

## 5. budget-app (plain HTML/JS, see its CLAUDE.md)
Group small tasks: one subagent per phase is fine for phases 0 to 2.
- [x] Phase 0: Setup (0.1)
- [x] Phase 1: Log money (1.1 to 1.6)
- [x] Phase 2: See it (2.1 to 2.4)
- [x] Phase 3: Goals without guilt (3.1 to 3.5)
- [x] Phase 4: Learn investing (Finnhub with your own key, Claude's call on 2026-12-04)
- [x] Phase 5: Must-haves (5.1 to 5.5: fair vs last month, bills, month recap, bank CSV import, quick add; done 2026-12-10)

## 6. workout-app (plain HTML/JS, see its CLAUDE.md)
Group small tasks: one subagent per phase is fine for phases 0 to 3.
- [x] Phase 0: Setup (0.1)
- [x] Phase 1: Routine builder (1.1 to 1.5)
- [x] Phase 2: Log workouts (2.1 to 2.5)
- [x] Phase 3: Beginner layer (3.1 to 3.4)
- [x] Phase 4: Accounts (4.1 to 4.3; stays off until config.js has the shared Supabase project's URL and anon key)
- [x] Phase 5: Community (sharing, upvotes, comments, forks, moderation, 18+)
- [ ] Phase 6: Must-haves (muscle map, food diary, reading cards...). 6.1 and 6.2 done.

## 7. study-tools
- [x] Stage 1: Courses + flashcards
- [x] Stage 2: Spaced repetition + exam mode
- [x] Stage 3: Focus timer + anti-procrastination (with the Shorts blocker link)
- [x] Stage 4: Practice generators (with the explanation levels; going online waits for the owner)
- [x] Stage 5: Must-haves + explanation levels (5.1 to 5.7, done 2026-12-10)

## 8. car-check (plain HTML/JS, see its CLAUDE.md)
- [x] Stage 1: Deal check (verdict vs market median, Quebec taxes, first-year cost, shortlist). Built Dec 22, 2026.
- [x] Stage 2: Paste an ad's text and pull out year, km and price automatically (Dec 22, plus fixes from a critique pass)
- [x] Fixes after stage 1 (Dec 22): French decimals like 1,65 are read right, several prices can sit on one line, unreadable prices are counted in a warning,
  gas left out of the total gives a warning, a double click saves a car once, and the verdict no longer covers the list on a laptop.
  Concept worth understanding: a comma is a decimal point in French and a thousands separator in English, so the code looks at what follows it.
- [x] Design pass (Dec 22, on branch claude/car-check-look): its own look, a windshield "À VENDRE" sign (grey page, paper cards, one yellow block for the verdict),
  light and dark. The verdict now comes right after the prices on a phone, "Tes coûts" is its own card after it, and the "Valeur estimative" field
  really hides for a dealer. The stage 2 parts (paste box, "Remplir", "À vérifier", "Prix illisible") wear the same look. 37 tests. Concept worth understanding: design tokens, colours named by their job in one list at the top of style.css.
- [ ] Stage 3: Compare 2 or 3 saved cars side by side, plus a 3-year cost view

## 9. sim-kit (plain HTML/JS, see its CLAUDE.md)
- [x] Stage 1: Projectile (no air vs drag) and pendulum (formula vs real) on a 1080x1920 canvas, live Record to .webm. Built Dec 22, 35 tests.
- [ ] Stage 2: Deterministic frame export for ffmpeg + the EP.001 look (see PLAN.md)
- [ ] Stage 3: Third preset
- [ ] Stage 4: Polish for the channel

