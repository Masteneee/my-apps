# LEARNING.md: Sim Kit

## Stage 1: Two presets + recording

### New concepts
- **Simulating with time steps.** A computer can't solve "the ball moves continuously". Instead it repeats a tiny recipe 1200 times per second: work out the acceleration from the forces (F = m·a), nudge the velocity by a·dt, nudge the position by v·dt. With a small enough dt the result matches the real curve. The tests prove it: with no air, the simulated range lands within 0.02% of v²·sin(2θ)/g.
- **Why semi-implicit Euler (and not velocity Verlet).** Semi-implicit Euler is "update the velocity first, then move with the NEW velocity". It is as simple as the obvious method (plain Euler, which moves with the OLD velocity) but much more honest about energy: plain Euler slowly adds energy to anything that swings. Try it: in this pendulum at 70°, plain Euler's swing grows to about 74° after 30 s, semi-implicit Euler stays at 70°. Velocity Verlet would be even more accurate for gravity alone (it's exact for a constant force), but it needs the acceleration at the NEXT position, and air drag depends on the velocity, which Verlet only knows halfway through the step. Making it work with drag means guessing that velocity, which adds code and hides the idea. With dt = 1/1200 s, semi-implicit Euler is already far more accurate than anything you can see on a phone (halving dt changes the drag range by under 0.1%, see the tests).
- **Quadratic air drag.** Drag force = ½ · ρ · Cd · A · v². ρ is air density, Cd says how "slippery" the shape is, A is the area facing the wind. Because it grows with v², doubling the speed makes drag 4 times bigger, which is why fast, light balls (ping-pong) lose most of their range and heavy ones (shot put) barely notice. In code it's `-(k/m)·|v|·v`: multiplying by the vector v (not by v²) makes the force point backwards along the motion, and its size is still k·v².
- **Checking a simulation against what you already know.** Good simulation code is tested on cases with a known answer: no-drag range and peak, energy that must stay constant, terminal velocity √(2mg/(ρ·Cd·A)) where drag equals weight. If those pass, you can trust the cases with no formula (drag at any angle).
- **The small-angle approximation.** For small angles sin θ ≈ θ (in radians), which turns the pendulum into a perfect cosine with period T = 2π√(L/g). At 70° that's wrong: sin(70°) = 0.94 but 70° = 1.22 rad. The real pendulum feels less pull back to the middle than the formula assumes, so it is slower: 3.13 s instead of 2.84 s for a 2 m rope. That 0.29 s per swing adds up, which is what the video shows.
- **The exact period with the AGM.** The true period needs an "elliptic integral", which has no simple formula. But T = 2π√(L/g) / AGM(1, cos(θ0/2)) gives it exactly, where AGM (arithmetic-geometric mean) repeats "average two numbers two ways" until they agree, in about 5 rounds. We use it to check that the step-by-step pendulum is right (within 0.5% even at 150°).
- **One scale for both axes.** The canvas shows 163 m of distance and 41 m of height. If x and y used different scales, a 45° launch would look like 60° and the video would lie. `fitToBox` picks the smaller of the two scales so everything fits, and centres what's left.
- **Recording a canvas.** `canvas.captureStream(60)` turns the canvas into a live 60 fps video source. `MediaRecorder` encodes it into a file as it plays. Not every browser can make every format, so `pickMimeType` asks `MediaRecorder.isTypeSupported` about each one, best first (VP9, then VP8, then plain WebM, then MP4 for Safari).
- **Real clock, not frame count.** The animation asks `performance.now()` how much time has really passed, instead of assuming each frame is 1/60 s. If the computer skips a frame, the ball still arrives at the right time, so the video plays at true speed.

### Files
- `logic.js`: constants, projectile step and simulation, ideal formulas, energy, pendulum step and simulation, exact period, period measuring, auto-scale, nice ruler steps, sample blending, title wrapping, video type picking.
- `app.js`: form reading, canvas drawing for both presets, play loop, recording and download.
- `index.html` / `style.css`: the page (controls left, 9:16 preview right; one column on a phone).
- `tests.js`: 35 tests for logic.js.

### Decisions
- **dt = 1/1200 s for physics, 1/60 s for samples.** The physics needs small steps; the video only needs one picture per frame. 20 physics steps per frame costs nothing.
- **Landing is found by blending the last two steps** (where did y cross 0?) instead of stopping at the first step below ground, which would make the range up to one step too long.
- **Slow motion is labelled on the video.** A slowed-down clip without a label teaches the wrong sense of time.
- **The "formula" pendulum uses the analytic cosine**, not a second simulation, because the formula IS the prediction we're testing.
- **Quick-fill Cd values are typical, not measured.** See the README.

### Try it yourself
Add a "Moon" checkbox that sets g to 1.62 m/s² for the projectile. Hint: right now `G` is a constant in logic.js. Make `stepProjectile` and `projectileAcceleration` read `params.g` (falling back to `G`), add a test that the no-drag range on the Moon is 9.81 / 1.62 ≈ 6.06 times longer, then add the checkbox in index.html and read it in `buildScene` in app.js.

<details><summary>Quiz: why does a heavier ball of the same size lose LESS range to air?</summary>

The drag force depends only on size, shape and speed (½·ρ·Cd·A·v²), not on mass. But the slowing-down is force ÷ mass (a = F/m). Same force on a heavier ball means a smaller deceleration. That's why the 7.26 kg shot put loses about 1% of its range and the 2.7 g ping-pong ball loses about 77%.
</details>
