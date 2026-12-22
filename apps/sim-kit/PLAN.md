# PLAN.md: Sim Kit

## Goal
Turn a physics question into a 45 to 60 second vertical clip in a few minutes:
pick a preset, type the hook, press Record, get a .webm file to drop into the
editor under the voiceover. The simulation is real (numerically integrated),
not an animation drawn by hand, so the numbers on screen are true.

## The gap
PhET (University of Colorado) has excellent projectile and pendulum sims, and
myPhysicsLab shows the large-angle pendulum, but they are landscape,
classroom-styled, and you would have to screen-record them. Manim and
Blender make beautiful vertical video but take hours per clip and a Python
or 3D setup. Sim Kit sits in between: vertical, Shorts-safe, branded, one
click to a file, and the physics is tested.

## Stages

### Stage 1: Two presets + recording (done Dec 22, 2026)
- Projectile: no air vs quadratic air drag on the same axes, quick-fill
  objects (baseball, ping-pong, soccer ball, shot put), live time / height /
  distance, landing distances and "air cut the range by X%".
- Pendulum: small-angle formula vs the real pendulum at a big start angle,
  both from one pivot, plus an angle-over-time graph that shows them drift.
- Auto-scale with one scale for x and y, Shorts safe area, hook title (3 lines).
- Play, Reset, Record (captureStream(60) + MediaRecorder, best supported type).
- Playback speed (0.25x to 2x, labelled on the video) and a hold on the last frame.
- 35 tests against textbook answers.

### Stage 2: Deterministic export + the EP.001 look (next, from the Dec 22 review)
Live recording (MediaRecorder) can drop frames at 1080x1920 and gives a
variable frame rate, which shows up as stutter in a Short. So:
- Add "Export frames": step the sim a fixed dt per frame (1/60 s), draw each
  frame, save it as f_00001.png, f_00002.png... (canvas.toBlob), with no clock
  involved, so every export is identical.
- Assemble on the PC: `ffmpeg -framerate 60 -i f_%05d.png -pix_fmt yuv420p out.mp4`.
- Keep Record as a quick preview only.
- Draw in the EP.001 look: flat shapes on navy/black, pixel font (Press Start 2P,
  bundled as a file), labels small, one key word in yellow.
- Then check on the PC: import into the editor, look at it on a phone.
- Note: "satisfying physics sim" Shorts are a saturated niche. This is B-roll
  for his own Shorts, not a sim channel.

### Stage 3: Third preset (pick one)
- Falling objects with drag (ping-pong ball vs steel ball, terminal velocity), or
- Bouncing ball with a coefficient of restitution (where does the energy go?), or
- Two-body orbit (why the Moon doesn't fall), with an energy check test.

### Stage 4: Polish for the channel
- Optional subtitles track: type lines with start times, drawn in the safe area.
- Save and load a preset's numbers (a small storage.js, like car-check).
- Optional 3-2-1 intro frame and end frame with the answer.
