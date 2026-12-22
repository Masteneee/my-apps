// logic.js: pure functions only (no page, no canvas, no recording).
// The physics lives here so `node tests.js` can check it against textbook
// answers without a browser. The same file runs in the browser (functions
// become globals) and in Node for tests (exported at the bottom).
//
// Units everywhere: metres, seconds, kilograms, radians inside the math.
// Degrees only appear at the edges (what the user types, what we show).

// --- Constants ---
const G = 9.81;              // gravity at Earth's surface, m/s²
const AIR_DENSITY = 1.225;   // kg/m³, sea level at 15 °C (standard atmosphere)

// The physics takes many tiny steps (1200 per second) but we only keep one
// sample per video frame (60 per second). Small steps keep the error tiny;
// keeping fewer samples keeps memory and drawing cheap.
const PHYSICS_DT = 1 / 1200;
const FRAME_DT = 1 / 60;

// Safety cap so a weird input (a feather thrown at 1000 m/s) can't loop forever.
const MAX_SIM_SECONDS = 600;

function degToRad(degrees) { return degrees * Math.PI / 180; }
function radToDeg(radians) { return radians * 180 / Math.PI; }

// =====================================================================
// PROJECTILE
// =====================================================================

// Quadratic air drag: F = ½ · ρ · Cd · A · v², pointing against the motion.
// We group the constant part into k = ½ρCdA so the force is k·v².
function dragConstant(params) {
  return 0.5 * AIR_DENSITY * params.cd * params.area;
}

// Terminal velocity: the falling speed where drag equals weight (k·v² = m·g).
// Used in tests to check the drag formula, and handy for a fact on screen.
function terminalVelocity(params) {
  return Math.sqrt((params.mass * G) / dragConstant(params));
}

// Acceleration of the ball right now. Gravity always pulls down. With drag,
// the drag acceleration is -(k/m)·|v|·v: multiplying by the vector v (not v²)
// makes it point opposite the motion, and |v|·v has size v², as the formula says.
function projectileAcceleration(vx, vy, params, withDrag) {
  if (!withDrag) return { ax: 0, ay: -G };
  const speed = Math.hypot(vx, vy);
  const kOverM = dragConstant(params) / params.mass;
  return { ax: -kOverM * speed * vx, ay: -G - kOverM * speed * vy };
}

// One time step with semi-implicit Euler (see LEARNING.md for why):
// first update the velocity with the acceleration, THEN move using the NEW
// velocity. Swapping those two lines gives plain Euler, which slowly gains
// energy and spirals out (try it on the pendulum!).
function stepProjectile(state, params, withDrag, dt) {
  const a = projectileAcceleration(state.vx, state.vy, params, withDrag);
  const vx = state.vx + a.ax * dt;
  const vy = state.vy + a.ay * dt;
  return { x: state.x + vx * dt, y: state.y + vy * dt, vx, vy };
}

// Blends two samples: f = 0 gives a, f = 1 gives b. Used to find the exact
// moment the ball crosses the ground between two steps.
function lerpPoint(a, b, f) {
  const out = {};
  for (const key of Object.keys(a)) out[key] = a[key] + (b[key] - a[key]) * f;
  return out;
}

// Runs one flight from the ground (x = 0, y = 0) until it lands again.
// Returns the samples (one per video frame plus the exact landing point),
// the range, the peak height and the flight time.
// params: { speed (m/s), angleDeg, mass (kg), cd, area (m²) }
function simulateProjectile(params, withDrag, options) {
  const dt = (options && options.dt) || PHYSICS_DT;
  const sampleDt = (options && options.sampleDt) || FRAME_DT;
  // Keep a sample every N physics steps. Counting steps (not adding dt over
  // and over) avoids rounding drift in the time labels.
  const stepsPerSample = Math.max(1, Math.round(sampleDt / dt));
  const angle = degToRad(params.angleDeg);

  let state = { x: 0, y: 0, vx: params.speed * Math.cos(angle), vy: params.speed * Math.sin(angle) };
  const points = [{ t: 0, ...state }];
  let peak = 0;
  let step = 0;
  const maxSteps = Math.ceil(MAX_SIM_SECONDS / dt);

  while (step < maxSteps) {
    const next = stepProjectile(state, params, withDrag, dt);
    step += 1;
    if (next.y < 0) {
      // It went through the ground during this step. Find where it crossed
      // y = 0 by straight-line blending: f is how far into the step that was.
      const f = state.y / (state.y - next.y);
      const landing = lerpPoint({ t: (step - 1) * dt, ...state }, { t: step * dt, ...next }, f);
      landing.y = 0;
      points.push(landing);
      return { points, range: landing.x, peak, flightTime: landing.t, landed: true };
    }
    state = next;
    if (state.y > peak) peak = state.y;
    if (step % stepsPerSample === 0) points.push({ t: step * dt, ...state });
  }
  // Never landed inside the cap: report what we have, flagged.
  const last = points[points.length - 1];
  return { points, range: last.x, peak, flightTime: last.t, landed: false };
}

// The two paths the video shows side by side.
function simulateBoth(params, options) {
  return {
    noAir: simulateProjectile(params, false, options),
    withAir: simulateProjectile(params, true, options),
  };
}

// Textbook answers with no air (used by tests and shown on screen as a check).
function idealRange(speed, angleDeg) {
  return (speed * speed * Math.sin(2 * degToRad(angleDeg))) / G;
}
function idealPeak(speed, angleDeg) {
  const s = Math.sin(degToRad(angleDeg));
  return (speed * speed * s * s) / (2 * G);
}
function idealFlightTime(speed, angleDeg) {
  return (2 * speed * Math.sin(degToRad(angleDeg))) / G;
}

// Kinetic + potential energy per kilogram (J/kg). With no air this should stay
// the same the whole flight: a quick way to check the integrator is honest.
function energyPerKg(point) {
  return 0.5 * (point.vx * point.vx + point.vy * point.vy) + G * point.y;
}

// By how many percent drag shortened the range (40 means 40% shorter).
function percentShorter(noAirRange, withAirRange) {
  if (noAirRange <= 0) return 0;
  return ((noAirRange - withAirRange) / noAirRange) * 100;
}

// Checks typed values. Returns a list of plain-English problems ([] = fine).
function validateProjectile(params) {
  const errors = [];
  const ok = (value) => typeof value === 'number' && Number.isFinite(value);
  if (!ok(params.speed) || params.speed <= 0 || params.speed > 2000) errors.push('Speed must be more than 0 and at most 2000 m/s.');
  if (!ok(params.angleDeg) || params.angleDeg <= 0 || params.angleDeg >= 90) errors.push('Angle must be between 0 and 90 degrees (not 0 or 90).');
  if (!ok(params.mass) || params.mass <= 0) errors.push('Mass must be more than 0 kg.');
  if (!ok(params.cd) || params.cd < 0 || params.cd > 3) errors.push('Drag coefficient Cd must be between 0 and 3.');
  if (!ok(params.area) || params.area < 0 || params.area > 10) errors.push('Area must be between 0 and 10 m².');
  return errors;
}

// Cross-section of a ball from its diameter: A = π·r². Most people know a
// ball's diameter, not its area, so the UI offers this.
function circleArea(diameter) {
  const r = diameter / 2;
  return Math.PI * r * r;
}

// =====================================================================
// PENDULUM
// =====================================================================

// Period from the small-angle formula: T = 2π·√(L/g). It assumes sin θ ≈ θ,
// which is only true for small angles (about 1% off at 23°).
function smallAnglePeriod(length) {
  return 2 * Math.PI * Math.sqrt(length / G);
}

// What the small-angle formula predicts the angle is at time t:
// θ(t) = θ0 · cos(√(g/L) · t). A perfect cosine that never changes its rhythm.
function smallAngleTheta(theta0, length, t) {
  return theta0 * Math.cos(Math.sqrt(G / length) * t);
}

// The real period at any amplitude, from the exact formula
// T = 2π√(L/g) / AGM(1, cos(θ0/2)). AGM is the arithmetic-geometric mean:
// average two numbers two ways (normal mean and √(a·b)), repeat; both
// meet very fast. It is an exact shortcut for the elliptic integral that
// the real pendulum needs. We use it to check the numeric pendulum.
function exactPendulumPeriod(length, theta0) {
  let a = 1;
  let b = Math.cos(theta0 / 2);
  for (let i = 0; i < 30 && Math.abs(a - b) > 1e-15; i += 1) {
    const mean = (a + b) / 2;
    b = Math.sqrt(a * b);
    a = mean;
  }
  return smallAnglePeriod(length) / a;
}

// The real equation of a pendulum: angular acceleration = -(g/L)·sin θ.
// One semi-implicit Euler step: speed first, then angle with the new speed.
function stepPendulum(state, length, dt) {
  const omega = state.omega - (G / length) * Math.sin(state.theta) * dt;
  return { theta: state.theta + omega * dt, omega };
}

// Both pendulums from the same start, released at rest.
// Returns one sample per video frame: { t, small, real } (angles in radians).
// params: { length (m), angleDeg, duration (s) }
function simulatePendulum(params, options) {
  const dt = (options && options.dt) || PHYSICS_DT;
  const sampleDt = (options && options.sampleDt) || FRAME_DT;
  const stepsPerSample = Math.max(1, Math.round(sampleDt / dt));
  const theta0 = degToRad(params.angleDeg);
  const totalSteps = Math.round(Math.min(params.duration, MAX_SIM_SECONDS) / dt);

  let state = { theta: theta0, omega: 0 };
  const points = [{ t: 0, small: theta0, real: theta0 }];
  for (let step = 1; step <= totalSteps; step += 1) {
    state = stepPendulum(state, params.length, dt);
    if (step % stepsPerSample === 0) {
      const t = step * dt;
      points.push({ t, small: smallAngleTheta(theta0, params.length, t), real: state.theta });
    }
  }
  return { points, theta0 };
}

// Measures a period from samples: finds each time the angle crosses zero
// going from + to - (the bob passing the bottom, swinging the same way),
// and averages the gaps. Needs at least 2 crossings, else returns null.
function measurePeriod(points, key) {
  const crossings = [];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1][key];
    const b = points[i][key];
    if (a > 0 && b <= 0) {
      const f = a / (a - b); // straight-line guess of the exact moment
      crossings.push(points[i - 1].t + (points[i].t - points[i - 1].t) * f);
    }
  }
  if (crossings.length < 2) return null;
  return (crossings[crossings.length - 1] - crossings[0]) / (crossings.length - 1);
}

// The box (in metres, pivot at 0,0, y up) that the bob can reach.
// Past 90° the bob rises above the pivot, so the box grows upward.
function pendulumBounds(length, theta0) {
  const a = Math.abs(theta0);
  const reachX = a >= Math.PI / 2 ? length : length * Math.sin(a);
  const top = a > Math.PI / 2 ? -length * Math.cos(a) : 0;
  return { minX: -reachX, maxX: reachX, minY: -length, maxY: top };
}

function validatePendulum(params) {
  const errors = [];
  const ok = (value) => typeof value === 'number' && Number.isFinite(value);
  if (!ok(params.length) || params.length <= 0 || params.length > 1000) errors.push('Length must be more than 0 and at most 1000 m.');
  if (!ok(params.angleDeg) || params.angleDeg <= 0 || params.angleDeg >= 180) errors.push('Start angle must be more than 0 and less than 180 degrees.');
  if (!ok(params.duration) || params.duration < 1 || params.duration > 120) errors.push('Duration must be between 1 and 120 s.');
  return errors;
}

// =====================================================================
// DRAWING MATH (still pure: numbers in, numbers out)
// =====================================================================

// Fits a world box (metres) inside a screen box (pixels) with ONE scale for
// both directions. Using two different scales would squash the picture and
// the launch angle on screen would lie. Screen y grows downward, world y
// grows upward, so we flip it. align: 'bottom' puts the ground on the
// bottom edge (projectile), 'center' centres it (pendulum).
function fitToBox(bounds, box, align) {
  const spanX = Math.max(bounds.maxX - bounds.minX, 1e-9);
  const spanY = Math.max(bounds.maxY - bounds.minY, 1e-9);
  const scale = Math.min(box.width / spanX, box.height / spanY);
  const usedW = spanX * scale;
  const usedH = spanY * scale;
  const left = box.x + (box.width - usedW) / 2;
  const bottom = align === 'center' ? box.y + (box.height + usedH) / 2 : box.y + box.height;
  return { scale, originX: left - bounds.minX * scale, originY: bottom + bounds.minY * scale };
}

function worldToScreen(transform, x, y) {
  return { x: transform.originX + x * transform.scale, y: transform.originY - y * transform.scale };
}

// The world box that holds both projectile paths.
function projectileBounds(both) {
  let maxX = 0;
  let maxY = 0;
  for (const path of [both.noAir, both.withAir]) {
    for (const p of path.points) {
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
  }
  return { minX: 0, maxX, minY: 0, maxY };
}

// A "nice" spacing for ruler ticks: 1, 2 or 5 times a power of ten, chosen
// so a span gets at most about `target` ticks. Example: 163 m / 6 = 27 m,
// and the next nice number up from 27 is 50, so ticks go 0, 50, 100, 150.
// Readers can do "50, 100, 150" in their head; "27, 54, 81" they can't.
function niceStep(span, target) {
  const raw = span / (target || 6);
  if (!(raw > 0)) return 1;
  const power = Math.pow(10, Math.floor(Math.log10(raw)));
  const fraction = raw / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

// Finds the state at any time t by blending the two samples around it.
// Binary search: halve the list each time instead of reading every sample.
function sampleAt(points, t) {
  if (t <= points[0].t) return points[0];
  const last = points[points.length - 1];
  if (t >= last.t) return last;
  let lo = 0;
  let hi = points.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid].t <= t) lo = mid; else hi = mid;
  }
  const a = points[lo];
  const b = points[hi];
  return lerpPoint(a, b, (t - a.t) / (b.t - a.t));
}

// Splits a title into lines that fit maxWidth. `measure` is a function that
// returns a text's width in pixels (the canvas gives it; tests fake it).
// A single word wider than the line keeps its own line rather than vanish.
function wrapText(text, maxWidth, measure) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const tryLine = line ? line + ' ' + word : word;
    if (line && measure(tryLine) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = tryLine;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// =====================================================================
// RECORDING HELPERS
// =====================================================================

// Video formats to try, best first. VP9 gives the best quality per file size;
// VP8 is older but supported almost everywhere WebM is; mp4 is what Safari makes.
const VIDEO_TYPES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4',
];

// Returns the first type the browser says it can record, or '' if none.
// isSupported is MediaRecorder.isTypeSupported in the browser, a fake in tests.
function pickMimeType(candidates, isSupported) {
  for (const type of candidates) {
    try {
      if (isSupported(type)) return type;
    } catch (error) {
      // Some old browsers throw instead of returning false: treat as "no".
    }
  }
  return '';
}

function fileExtensionFor(mimeType) {
  return /mp4/.test(mimeType) ? 'mp4' : 'webm';
}

// --- Formatting for labels ---
function formatNumber(value, decimals) {
  return Number(value).toFixed(decimals);
}
// 3.2 m, 45.7 m, 163 m: fewer decimals as numbers grow, so labels stay short.
function formatMeters(value) {
  const abs = Math.abs(value);
  const decimals = abs < 10 ? 2 : abs < 100 ? 1 : 0;
  return formatNumber(value, decimals) + ' m';
}

if (typeof module !== 'undefined') {
  module.exports = {
    G, AIR_DENSITY, PHYSICS_DT, FRAME_DT, MAX_SIM_SECONDS, VIDEO_TYPES,
    degToRad, radToDeg, dragConstant, terminalVelocity, projectileAcceleration,
    stepProjectile, lerpPoint, simulateProjectile, simulateBoth,
    idealRange, idealPeak, idealFlightTime, energyPerKg, percentShorter,
    validateProjectile, circleArea,
    smallAnglePeriod, smallAngleTheta, exactPendulumPeriod, stepPendulum,
    simulatePendulum, measurePeriod, pendulumBounds, validatePendulum,
    fitToBox, worldToScreen, projectileBounds, niceStep, sampleAt, wrapText,
    pickMimeType, fileExtensionFor, formatNumber, formatMeters,
  };
}
