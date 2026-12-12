# LEARNING.md: Go under

## Stage 1: indoor route + weather (Dec 11)

**What was built.** Pick From and To; the page lists the indoor steps (walk inside, or a
métro ride) and a sign says "Go under." when the next 3 hours are very cold, rainy or snowy.

**The one concept: breadth-first search (BFS).** The map is a graph: places are nodes,
indoor links and métro stops are edges. BFS explores every place 1 step away, then 2
steps away, and so on, using a queue (first in, first out). The first time it reaches
the goal, no shorter route can exist, because every shorter route was checked in an
earlier round. `cameFrom` remembers how each place was reached, so the route is
rebuilt by walking backwards from the goal. See `findRoute` in logic.js.

**A trap worth knowing.** Open-Meteo stores the rain that falls from 18:00 to 19:00 at
19:00 (the hour *before* the time). Reading it at 18:00 would show rain that already
fell. The test "rain and snow are read one hour later" guards this.

**Try it:** in tests.js, add a walk link that makes a shortcut and predict the new
route before running `node tests.js`.
