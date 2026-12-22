# Sim Kit

Real physics clips for Shorts: a simulation on a vertical 1080 x 1920 canvas,
recorded straight to a video file.

## Use it
Open `index.html` in Chrome, Edge or Firefox on a computer. Nothing to
install, nothing is sent anywhere.

1. Pick a simulation: **Projectile** (no air vs air drag) or **Pendulum**
   (small-angle formula vs the real thing).
2. Type the hook in "Title on the video". The preview updates as you type.
3. Set the numbers, or use "Quick fill" for a baseball, ping-pong ball,
   soccer ball or shot put.
4. Press **Play** to watch it, **Reset** to go back to the first frame.
5. Press **Record video**. It plays once and downloads a `.webm` file
   (or `.mp4` in Safari). Keep the tab in front while it records: browsers
   pause animations in hidden tabs, and the video would freeze.

The red dashed box ("safe-area guides") shows where the Shorts buttons and
caption will sit. It is never drawn into the recording.

Tips for a 45 to 60 s Short: a baseball flight lasts about 5 s, so record it
at 0.5x or 0.25x (the video says "slow motion" so it stays honest) and hold
the last frame a few seconds while you explain. The pendulum is best at
60° to 90° and 30 s: the two drift visibly apart after about 5 swings.

YouTube accepts .webm directly. If your editor doesn't, convert it with
HandBrake (free) to .mp4.

## Test it
```
node tests.js
```
The tests compare the simulation with textbook answers: range v²·sin(2θ)/g,
peak height v²·sin²θ/(2g), flight time, energy conservation, terminal
velocity, the pendulum period 2π√(L/g) at small angles, and the exact
large-angle period.

## The physics model (what is simplified)
- **Projectile:** the ball is a point; gravity is 9.81 m/s² everywhere; air
  density is 1.225 kg/m³ (sea level, 15 °C); drag is ½·ρ·Cd·A·v² against the
  motion with a **constant Cd**. No wind, no spin (so no Magnus effect: no
  curveballs), launched from ground level onto flat ground.
- **Cd values in Quick fill are typical, not exact.** A real ball's Cd
  changes with speed (a baseball drops from about 0.5 to about 0.3 around
  40 m/s, the "drag crisis"), and with seams and spin. The 42% range loss for
  the baseball is the right size, not a measurement.
- **Pendulum:** massless rigid rod, point bob, no friction, no air. In real
  life friction slowly shrinks the swing; here only the timing differs.
- "Formula" means θ(t) = θ0·cos(√(g/L)·t), what the small-angle formula
  predicts. "Real" is the full equation θ'' = -(g/L)·sin θ solved step by step.
