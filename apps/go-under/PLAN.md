# Go under: plan

#6 in the App Ideas build order (Weather-aware Montreal directions), cut to one
feature: which indoor route links two downtown points, and whether the next
3 hours call for it. Plain HTML/JS, no server, no key. Test with `node tests.js`.

- [x] **1. Indoor route + weather verdict (Dec 11).** data/reso.js holds 39 downtown
  places and 36 indoor links, each with the Wikipedia page that states it, plus the
  green and orange line order. logic.js finds the shortest indoor route
  (breadth-first search) and reads the Open-Meteo forecast. 17 tests.
- [x] **2a. Links found without the city's plan (Jan 2).** The REM between McGill and Gare
  Centrale, Gare Lucien-L'Allier, Place de la Cité internationale and Promenades Cathédrale,
  from Wikipedia. Now 41 places and 39 indoor links (Complexe Les Ailes is part
  of Centre Eaton now). The free walk goes first when it's at most 2 steps longer than the
  ride, and the other way is folded below.
- [ ] **2b. Check the map against the city's RÉSO plan.** Needs the PDF from
  https://montreal.ca/articles/reso-le-reseau-souterrain-de-montreal-13713 attached in a
  chat (runs can't download it). Add missing links (McGill's other towers, Le 2000 Peel), drop closed ones.
  Check McGill to Promenades Cathédrale first: no source says whether that corridor is open today.
- [ ] **3. Your own tweak after a real walk.** Change the thresholds at the top of the
  weather part of logic.js (-15 °C feels-like, 0.5 mm rain, 0.2 cm snow) if they're off for you.
