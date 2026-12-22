// tests.js: checks the physics in logic.js against known textbook answers.
// Run: node tests.js
const assert = require('assert');
const L = require('./logic.js');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failed += 1;
    console.log('FAIL: ' + name);
    console.log('   ' + error.message.split('\n').join('\n   '));
  }
}

// "Within p percent": the simulation never matches a formula to the last
// digit (it takes finite steps), so we say how close is close enough.
function assertWithinPercent(actual, expected, percent, label) {
  const off = Math.abs(actual - expected) / Math.abs(expected) * 100;
  assert.ok(off <= percent, `${label}: got ${actual}, expected ${expected} (off by ${off.toFixed(4)}%, allowed ${percent}%)`);
}

// A baseball: 145 g, 7.4 cm across, Cd about 0.35.
const baseball = { speed: 40, angleDeg: 45, mass: 0.145, cd: 0.35, area: L.circleArea(0.074) };

// --- Projectile with no air: must match the formulas ---
test('no-drag range equals v²·sin(2θ)/g within 0.5% (several launches)', () => {
  for (const [speed, angleDeg] of [[40, 45], [20, 30], [55, 60], [10, 15], [100, 75]]) {
    const r = L.simulateProjectile({ ...baseball, speed, angleDeg }, false);
    assertWithinPercent(r.range, L.idealRange(speed, angleDeg), 0.5, `range ${speed} m/s ${angleDeg}°`);
  }
});
test('no-drag peak height equals v²·sin²θ/(2g) within 0.5%', () => {
  for (const [speed, angleDeg] of [[40, 45], [20, 30], [55, 60], [100, 75]]) {
    const r = L.simulateProjectile({ ...baseball, speed, angleDeg }, false);
    assertWithinPercent(r.peak, L.idealPeak(speed, angleDeg), 0.5, `peak ${speed} m/s ${angleDeg}°`);
  }
});
test('no-drag flight time equals 2·v·sinθ/g within 0.5%', () => {
  const r = L.simulateProjectile(baseball, false);
  assertWithinPercent(r.flightTime, L.idealFlightTime(40, 45), 0.5, 'flight time');
});
test('the known numbers: 40 m/s at 45° goes 163.1 m and peaks at 40.8 m', () => {
  assert.strictEqual(L.idealRange(40, 45).toFixed(1), '163.1');
  assert.strictEqual(L.idealPeak(40, 45).toFixed(1), '40.8');
});
test('no-drag energy stays the same all flight (within 0.5%)', () => {
  const r = L.simulateProjectile(baseball, false);
  const start = L.energyPerKg(r.points[0]);
  for (const p of r.points) assertWithinPercent(L.energyPerKg(p), start, 0.5, `energy at t=${p.t.toFixed(2)}`);
});
test('the landing point sits exactly on the ground', () => {
  const r = L.simulateProjectile(baseball, true);
  const last = r.points[r.points.length - 1];
  assert.strictEqual(last.y, 0);
  assert.strictEqual(r.landed, true);
  assert.ok(r.points.every((p) => p.y >= 0), 'no sample below the ground');
});
test('halving the time step barely changes the drag range (the step is small enough)', () => {
  const fine = L.simulateProjectile(baseball, true, { dt: 1 / 2400 });
  const normal = L.simulateProjectile(baseball, true);
  assertWithinPercent(normal.range, fine.range, 0.1, 'drag range vs half step');
});

// --- Projectile with air drag ---
test('drag range is strictly shorter, and the peak lower', () => {
  for (const angleDeg of [20, 45, 70]) {
    const both = L.simulateBoth({ ...baseball, angleDeg });
    assert.ok(both.withAir.range < both.noAir.range, `range at ${angleDeg}°`);
    assert.ok(both.withAir.peak < both.noAir.peak, `peak at ${angleDeg}°`);
  }
});
test('a baseball at 40 m/s loses a big chunk of its range to air (20% to 60%)', () => {
  const both = L.simulateBoth(baseball);
  const lost = L.percentShorter(both.noAir.range, both.withAir.range);
  assert.ok(lost > 20 && lost < 60, `lost ${lost.toFixed(1)}%`);
});
test('with drag, energy only ever goes down', () => {
  const r = L.simulateProjectile(baseball, true);
  for (let i = 1; i < r.points.length; i += 1) {
    assert.ok(L.energyPerKg(r.points[i]) <= L.energyPerKg(r.points[i - 1]) + 1e-9, `energy rose at sample ${i}`);
  }
});
test('Cd = 0 gives the same flight as no air', () => {
  const r = L.simulateProjectile({ ...baseball, cd: 0 }, true);
  const ideal = L.simulateProjectile(baseball, false);
  assert.strictEqual(r.range, ideal.range);
});
test('a dropped ball reaches terminal velocity √(2mg/(ρ·Cd·A))', () => {
  let state = { x: 0, y: 5000, vx: 0, vy: 0 };
  for (let i = 0; i < 1200 * 60; i += 1) state = L.stepProjectile(state, baseball, true, L.PHYSICS_DT);
  assertWithinPercent(-state.vy, L.terminalVelocity(baseball), 0.1, 'terminal velocity');
});
test('drag pushes against the motion', () => {
  const a = L.projectileAcceleration(10, 0, baseball, true);
  assert.ok(a.ax < 0, 'moving right, pushed left');
  assert.ok(a.ay < -L.G + 1e-12, 'gravity still there');
  const up = L.projectileAcceleration(0, 10, baseball, true);
  assert.ok(up.ay < -L.G, 'moving up, drag adds to gravity');
});
test('heavier ball with the same size loses less range (shot put vs baseball)', () => {
  const light = L.simulateBoth(baseball);
  const heavy = L.simulateBoth({ ...baseball, mass: 7.26 });
  const lightLoss = L.percentShorter(light.noAir.range, light.withAir.range);
  const heavyLoss = L.percentShorter(heavy.noAir.range, heavy.withAir.range);
  assert.ok(heavyLoss < lightLoss);
});

// --- Pendulum ---
test('small-angle period formula: L = 1 m gives 2.006 s', () => {
  assert.strictEqual(L.smallAnglePeriod(1).toFixed(3), '2.006');
});
test('a real pendulum at 2° swings with period 2π√(L/g) within 1%', () => {
  for (const length of [0.5, 1, 2, 10]) {
    const sim = L.simulatePendulum({ length, angleDeg: 2, duration: 8 * L.smallAnglePeriod(length) });
    assertWithinPercent(L.measurePeriod(sim.points, 'real'), L.smallAnglePeriod(length), 1, `period L=${length}`);
  }
});
test('at a large angle, the real pendulum is slower than the formula', () => {
  for (const angleDeg of [45, 70, 120]) {
    const sim = L.simulatePendulum({ length: 2, angleDeg, duration: 30 });
    const real = L.measurePeriod(sim.points, 'real');
    const formula = L.measurePeriod(sim.points, 'small');
    assert.ok(real > formula, `${angleDeg}°: real ${real} vs formula ${formula}`);
  }
});
test('the numeric real period matches the exact (AGM) period within 0.5%', () => {
  for (const angleDeg of [10, 60, 90, 150]) {
    const sim = L.simulatePendulum({ length: 2, angleDeg, duration: 40 });
    assertWithinPercent(L.measurePeriod(sim.points, 'real'), L.exactPendulumPeriod(2, L.degToRad(angleDeg)), 0.5, `${angleDeg}°`);
  }
});
test('exact period: known ratios T/T0 = 1.0732 at 60° and 1.1803 at 90°', () => {
  const t0 = L.smallAnglePeriod(1);
  assert.strictEqual((L.exactPendulumPeriod(1, L.degToRad(60)) / t0).toFixed(4), '1.0732');
  assert.strictEqual((L.exactPendulumPeriod(1, L.degToRad(90)) / t0).toFixed(4), '1.1803');
});
test('the measured small-angle-formula period equals the formula', () => {
  const sim = L.simulatePendulum({ length: 2, angleDeg: 70, duration: 30 });
  assertWithinPercent(L.measurePeriod(sim.points, 'small'), L.smallAnglePeriod(2), 0.1, 'formula curve');
});
test('the real pendulum keeps its swing height (energy) over 30 s', () => {
  const sim = L.simulatePendulum({ length: 2, angleDeg: 70, duration: 30 });
  const maxLate = Math.max(...sim.points.slice(-300).map((p) => p.real));
  assertWithinPercent(maxLate, L.degToRad(70), 0.5, 'amplitude after 30 s');
});
test('both pendulums start at the same angle', () => {
  const sim = L.simulatePendulum({ length: 2, angleDeg: 70, duration: 5 });
  assert.strictEqual(sim.points[0].small, sim.points[0].real);
});
test('measurePeriod needs two crossings', () => {
  assert.strictEqual(L.measurePeriod([{ t: 0, real: 1 }, { t: 1, real: -1 }], 'real'), null);
});
test('pendulum bounds: past 90° the bob can rise above the pivot', () => {
  const low = L.pendulumBounds(2, L.degToRad(30));
  assert.ok(Math.abs(low.maxX - 1) < 1e-12 && low.maxY === 0 && low.minY === -2);
  const high = L.pendulumBounds(2, L.degToRad(120));
  assert.ok(Math.abs(high.maxY - 1) < 1e-12 && high.maxX === 2);
});

// --- Inputs ---
test('validateProjectile accepts the baseball and refuses bad values', () => {
  assert.deepStrictEqual(L.validateProjectile(baseball), []);
  assert.strictEqual(L.validateProjectile({ ...baseball, angleDeg: 90 }).length, 1);
  assert.strictEqual(L.validateProjectile({ ...baseball, mass: 0 }).length, 1);
  assert.strictEqual(L.validateProjectile({ ...baseball, speed: NaN }).length, 1);
  assert.strictEqual(L.validateProjectile({ ...baseball, cd: -1 }).length, 1);
});
test('validatePendulum refuses 0°, 180° and a 0 m rope', () => {
  const good = { length: 2, angleDeg: 70, duration: 30 };
  assert.deepStrictEqual(L.validatePendulum(good), []);
  assert.strictEqual(L.validatePendulum({ ...good, angleDeg: 0 }).length, 1);
  assert.strictEqual(L.validatePendulum({ ...good, angleDeg: 180 }).length, 1);
  assert.strictEqual(L.validatePendulum({ ...good, length: 0 }).length, 1);
});
test('circleArea: a 7.4 cm ball has about 0.0043 m² of cross-section', () => {
  assert.strictEqual(L.circleArea(0.074).toFixed(4), '0.0043');
});

// --- Drawing math ---
test('fitToBox uses one scale for x and y and stays inside the box', () => {
  const box = { x: 80, y: 700, width: 800, height: 700 };
  const bounds = { minX: 0, maxX: 163, minY: 0, maxY: 41 };
  const t = L.fitToBox(bounds, box, 'bottom');
  const a = L.worldToScreen(t, 0, 0);
  const b = L.worldToScreen(t, 163, 41);
  assert.ok(Math.abs(b.x - a.x - 163 * t.scale) < 1e-9);
  assert.ok(Math.abs(a.y - b.y - 41 * t.scale) < 1e-9);
  for (const p of [a, b]) {
    assert.ok(p.x >= box.x - 1e-9 && p.x <= box.x + box.width + 1e-9, 'x inside');
    assert.ok(p.y >= box.y - 1e-9 && p.y <= box.y + box.height + 1e-9, 'y inside');
  }
  assert.ok(Math.abs(a.y - (box.y + box.height)) < 1e-9, 'ground on the bottom edge');
});
test('fitToBox centre mode puts the middle of the world in the middle of the box', () => {
  const box = { x: 0, y: 0, width: 400, height: 400 };
  const t = L.fitToBox({ minX: -1, maxX: 1, minY: -2, maxY: 0 }, box, 'center');
  const mid = L.worldToScreen(t, 0, -1);
  assert.ok(Math.abs(mid.x - 200) < 1e-9 && Math.abs(mid.y - 200) < 1e-9);
});
test('niceStep picks 1, 2 or 5 times a power of ten', () => {
  assert.strictEqual(L.niceStep(163, 6), 50);
  assert.strictEqual(L.niceStep(10, 5), 2);
  assert.strictEqual(L.niceStep(0.9, 6), 0.2);
  assert.strictEqual(L.niceStep(0, 6), 1);
});
test('sampleAt blends between samples and clamps at the ends', () => {
  const pts = [{ t: 0, x: 0 }, { t: 1, x: 10 }, { t: 2, x: 30 }];
  assert.strictEqual(L.sampleAt(pts, 0.5).x, 5);
  assert.strictEqual(L.sampleAt(pts, 1.5).x, 20);
  assert.strictEqual(L.sampleAt(pts, -3).x, 0);
  assert.strictEqual(L.sampleAt(pts, 9).x, 30);
});
test('wrapText breaks lines by width and keeps a too-long word', () => {
  const measure = (s) => s.length * 10; // fake: 10 px per letter
  assert.deepStrictEqual(L.wrapText('Why does a baseball fall short?', 120, measure), ['Why does a', 'baseball', 'fall short?']);
  assert.deepStrictEqual(L.wrapText('Supercalifragilistic', 50, measure), ['Supercalifragilistic']);
  assert.deepStrictEqual(L.wrapText('   ', 100, measure), []);
});

// --- Recording helpers ---
test('pickMimeType takes the first supported type, or "" if none', () => {
  assert.strictEqual(L.pickMimeType(L.VIDEO_TYPES, (t) => t === 'video/webm' || t === 'video/mp4'), 'video/webm');
  assert.strictEqual(L.pickMimeType(L.VIDEO_TYPES, () => false), '');
  assert.strictEqual(L.pickMimeType(L.VIDEO_TYPES, () => { throw new Error('old browser'); }), '');
});
test('fileExtensionFor matches the format', () => {
  assert.strictEqual(L.fileExtensionFor('video/webm;codecs=vp9'), 'webm');
  assert.strictEqual(L.fileExtensionFor('video/mp4'), 'mp4');
});
test('formatMeters keeps labels short', () => {
  assert.strictEqual(L.formatMeters(3.256), '3.26 m');
  assert.strictEqual(L.formatMeters(45.67), '45.7 m');
  assert.strictEqual(L.formatMeters(163.1), '163 m');
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
