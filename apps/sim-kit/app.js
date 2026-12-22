// app.js: the page. Reads the form, draws frames on the canvas, plays them,
// and records them to a video file. All physics comes from logic.js.

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const ctx = canvas.getContext('2d');

// --- Video frame layout (pixels on the 1080 x 1920 canvas) ---
const W = 1080;
const H = 1920;
// Shorts covers the bottom (~20%: title, channel name, caption) and the right
// edge (like, comment, share buttons) with its own buttons. Everything that
// matters stays inside this box. The "guides" checkbox draws it.
const SAFE = { left: 80, right: 940, top: 110, bottom: 1536 };
const SAFE_W = SAFE.right - SAFE.left;

// The canvas is always dark (for video), so it uses the DARK values of the
// navy-ink palette directly. CSS variables can't follow it into a video file.
const C = {
  bgTop: '#0b0c0f',
  bgBottom: '#121722',
  ink: '#f2f4f8',
  muted: '#a3adbf',
  faint: '#6e788c',
  line: '#34405a',
  ideal: '#a9bee0',   // light navy: the "perfect world" path / formula
  real: '#f2c04e',    // warm yellow: the real world (air drag / real pendulum)
  guide: '#ff8a80',
};
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

// Default hooks. When you switch preset and haven't edited the title, the
// title follows the preset.
const DEFAULT_TITLES = {
  projectile: 'How far does a baseball REALLY go?',
  pendulum: 'Does a pendulum really keep perfect time?',
};

// Quick-fill objects. Diameters and masses are regulation sizes; Cd is a
// typical value for that ball at these speeds (real Cd changes with speed).
const OBJECTS = {
  baseball: { speed: 40, angleDeg: 45, mass: 0.145, cd: 0.35, diameter: 0.074 },
  pingpong: { speed: 20, angleDeg: 45, mass: 0.0027, cd: 0.5, diameter: 0.04 },
  soccer: { speed: 25, angleDeg: 35, mass: 0.43, cd: 0.25, diameter: 0.22 },
  shotput: { speed: 14, angleDeg: 40, mass: 7.26, cd: 0.47, diameter: 0.12 },
};

// --- State ---
let scene = null;        // what is being shown: { kind, duration, draw(realT) }
let rafId = 0;           // the requestAnimationFrame id, to cancel it
let playing = false;
let recorder = null;     // the MediaRecorder while recording
let lastVideoUrl = '';   // freed when a new video is made, to save memory

// =====================================================================
// Reading the form
// =====================================================================

function num(id) {
  const text = $(id).value.trim();
  return text === '' ? NaN : Number(text);
}

function fillObject(name) {
  const o = OBJECTS[name];
  if (!o) return; // "custom": keep what's typed
  $('speed').value = o.speed;
  $('angle').value = o.angleDeg;
  $('mass').value = o.mass;
  $('cd').value = o.cd;
  // Rounded for display only; 5 decimals is plenty for areas this size.
  $('area').value = Number(circleArea(o.diameter).toFixed(5));
}

function playSpeed() {
  const value = Number($('playSpeed').value);
  return value > 0 ? value : 1;
}
function holdSeconds() {
  const value = num('hold');
  return Number.isFinite(value) && value >= 0 ? Math.min(value, 10) : 0;
}

// Builds the scene from the form, or shows what's wrong and returns null.
function buildScene() {
  const kind = $('preset').value;
  let errors;
  let built;
  if (kind === 'projectile') {
    const params = { speed: num('speed'), angleDeg: num('angle'), mass: num('mass'), cd: num('cd'), area: num('area') };
    errors = validateProjectile(params);
    if (errors.length === 0) built = makeProjectileScene(params);
  } else {
    const params = { length: num('length'), angleDeg: num('startAngle'), duration: num('duration') };
    errors = validatePendulum(params);
    if (errors.length === 0) built = makePendulumScene(params);
  }
  showErrors(errors);
  return errors.length === 0 ? built : null;
}

function showErrors(errors) {
  const list = $('errors');
  list.textContent = '';
  for (const message of errors) {
    const li = document.createElement('li');
    li.textContent = message; // textContent: shown as plain text, never run
    list.appendChild(li);
  }
}

// =====================================================================
// Drawing helpers shared by both presets
// =====================================================================

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, C.bgTop);
  gradient.addColorStop(1, C.bgBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
}

// The hook at the top: big, bold, centred, max 3 lines. A soft dark shadow
// keeps it readable if you later put footage behind it.
function drawTitle() {
  ctx.font = `800 76px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = C.ink;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowBlur = 12;
  const lines = wrapText($('title').value, SAFE_W, (s) => ctx.measureText(s).width).slice(0, 3);
  lines.forEach((line, i) => ctx.fillText(line, (SAFE.left + SAFE.right) / 2, SAFE.top + i * 88));
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';
  ctx.textAlign = 'left';
  return lines.length;
}

// maxWidth: if given, the canvas squeezes the text to fit instead of letting
// it run into the Shorts buttons on the right.
function text(str, x, y, size, color, weight, maxWidth) {
  ctx.font = `${weight || 600} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  if (maxWidth) ctx.fillText(str, x, y, maxWidth); else ctx.fillText(str, x, y);
}
// Room left on the line from x to the safe edge.
const room = (x) => SAFE.right - x;

// One legend row: coloured dot, name, then the live numbers.
function legendRow(y, color, name, detail) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(SAFE.left + 14, y, 14, 0, Math.PI * 2);
  ctx.fill();
  text(name, SAFE.left + 42, y, 40, color, 700);
  ctx.font = `700 40px ${FONT}`;
  const detailX = SAFE.left + 42 + ctx.measureText(name).width + 24;
  text(detail, detailX, y, 38, C.ink, 500, room(detailX));
}

function drawPath(points, t, transform, color, dashed) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.setLineDash(dashed ? [18, 14] : []);
  ctx.beginPath();
  let first = true;
  for (const p of points) {
    if (p.t > t) break;
    const s = worldToScreen(transform, p.x, p.y);
    if (first) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    first = false;
  }
  const now = sampleAt(points, t);
  const s = worldToScreen(transform, now.x, now.y);
  ctx.lineTo(s.x, s.y);
  ctx.stroke();
  ctx.setLineDash([]);
  return s;
}

function dot(x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function speedNote(y) {
  const speed = playSpeed();
  if (speed === 1) return;
  ctx.textAlign = 'right';
  text(speed < 1 ? `slow motion ${speed}×` : `sped up ${speed}×`, SAFE.right, y, 30, C.muted, 600);
  ctx.textAlign = 'left';
}

// The safe-area box, drawn only on the preview, never while recording.
function drawGuides() {
  if (!$('guides').checked || recorder) return;
  ctx.strokeStyle = C.guide;
  ctx.lineWidth = 3;
  ctx.setLineDash([16, 12]);
  ctx.strokeRect(SAFE.left, SAFE.top, SAFE_W, SAFE.bottom - SAFE.top);
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 138, 128, 0.10)';
  ctx.fillRect(0, SAFE.bottom, W, H - SAFE.bottom);   // Shorts caption area
  ctx.fillRect(SAFE.right, 0, W - SAFE.right, SAFE.bottom); // Shorts buttons
  text('Shorts UI covers this', SAFE.left, SAFE.bottom + 50, 30, C.guide, 600);
}

// =====================================================================
// Preset 1: projectile, no air vs air drag
// =====================================================================

function makeProjectileScene(params) {
  const both = simulateBoth(params);
  const end = Math.max(both.noAir.flightTime, both.withAir.flightTime);
  const plot = { x: SAFE.left, y: 700, width: SAFE_W, height: 640 };
  // Leave room for the ball's radius so it isn't cut at the top or the end.
  const inner = { x: plot.x + 20, y: plot.y + 20, width: plot.width - 40, height: plot.height - 20 };
  const transform = fitToBox(projectileBounds(both), inner, 'bottom');
  const speed = playSpeed();
  const lost = percentShorter(both.noAir.range, both.withAir.range);

  function row(path) {
    return (t) => {
      if (t >= path.flightTime) return `landed at ${formatMeters(path.range)}`;
      const p = sampleAt(path.points, t);
      return `h ${formatMeters(p.y)}   d ${formatMeters(p.x)}`;
    };
  }
  const noAirRow = row(both.noAir);
  const withAirRow = row(both.withAir);

  function draw(realT) {
    const t = Math.min(realT * speed, end); // simulated seconds
    drawBackground();
    drawTitle();

    text(`t = ${formatNumber(t, 2)} s`, SAFE.left, 420, 44, C.ink, 800);
    speedNote(420);
    legendRow(490, C.ideal, 'No air', noAirRow(t));
    legendRow(552, C.real, 'With air drag', withAirRow(t));
    if (t >= end) {
      text(`Air cut the range by ${formatNumber(lost, 0)}%`, SAFE.left, 625, 46, C.ink, 800, SAFE_W);
    }

    // Ground and a ruler with "nice" tick marks.
    const ground = worldToScreen(transform, 0, 0).y;
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(SAFE.left, ground);
    ctx.lineTo(SAFE.right, ground);
    ctx.stroke();
    const maxX = Math.max(both.noAir.range, both.withAir.range);
    const step = niceStep(maxX, 5);
    ctx.textAlign = 'center';
    for (let x = 0; x <= maxX + 1e-9; x += step) {
      const s = worldToScreen(transform, x, 0);
      ctx.fillStyle = C.line;
      ctx.fillRect(s.x - 2, ground, 4, 18);
      text(`${formatNumber(x, step < 1 ? 1 : 0)} m`, s.x, ground + 44, 28, C.muted, 500);
    }
    ctx.textAlign = 'left';

    // Landing markers stay once each ball has landed.
    for (const [path, color] of [[both.noAir, C.ideal], [both.withAir, C.real]]) {
      if (t >= path.flightTime) {
        const s = worldToScreen(transform, path.range, 0);
        ctx.fillStyle = color;
        ctx.fillRect(s.x - 3, ground - 40, 6, 40);
      }
    }

    // Draw the no-air path dashed so the two stay apart even in black & white.
    const a = drawPath(both.noAir.points, t, transform, C.ideal, true);
    const b = drawPath(both.withAir.points, t, transform, C.real, false);
    dot(a.x, a.y, 16, C.ideal);
    dot(b.x, b.y, 16, C.real);

    const areaText = Number(params.area.toPrecision(2));
    text(`${params.speed} m/s at ${params.angleDeg}°  ·  ${params.mass} kg  ·  Cd ${params.cd}  ·  A ${areaText} m²`,
      SAFE.left, 1470, 28, C.faint, 500, SAFE_W);
    drawGuides();
  }

  return { kind: 'projectile', duration: end / speed + holdSeconds(), draw };
}

// =====================================================================
// Preset 2: pendulum, small-angle formula vs real
// =====================================================================

function makePendulumScene(params) {
  const sim = simulatePendulum(params);
  const theta0 = sim.theta0;
  const formulaPeriod = smallAnglePeriod(params.length);
  const realPeriod = exactPendulumPeriod(params.length, theta0);
  const speed = playSpeed();

  // The pendulum lives in the upper box, the angle-over-time graph below it.
  const swingBox = { x: SAFE.left + 40, y: 700, width: SAFE_W - 80, height: 420 };
  const transform = fitToBox(pendulumBounds(params.length, theta0), swingBox, 'center');
  const graph = { x: SAFE.left, y: 1190, width: SAFE_W, height: 250 };

  function bobAt(theta) {
    // Angle from straight down: x = L·sin θ, y = -L·cos θ (pivot at 0, 0).
    return worldToScreen(transform, params.length * Math.sin(theta), -params.length * Math.cos(theta));
  }

  function graphPoint(t, theta) {
    return {
      x: graph.x + (t / params.duration) * graph.width,
      y: graph.y + graph.height / 2 - (theta / theta0) * (graph.height / 2 - 10),
    };
  }

  function drawCurve(key, t, color, dashed) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.setLineDash(dashed ? [14, 10] : []);
    ctx.beginPath();
    let first = true;
    for (const p of sim.points) {
      if (p.t > t) break;
      const s = graphPoint(p.t, p[key]);
      if (first) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
      first = false;
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function draw(realT) {
    const t = Math.min(realT * speed, params.duration);
    const now = sampleAt(sim.points, t);
    drawBackground();
    drawTitle();

    text(`t = ${formatNumber(t, 2)} s`, SAFE.left, 420, 44, C.ink, 800);
    speedNote(420);
    const deg = (rad) => `${rad >= 0 ? '+' : '−'}${formatNumber(Math.abs(radToDeg(rad)), 0)}°`;
    legendRow(490, C.ideal, 'Formula', `angle ${deg(now.small)}`);
    legendRow(552, C.real, 'Real', `angle ${deg(now.real)}`);
    text(`Period: formula ${formatNumber(formulaPeriod, 2)} s · real ${formatNumber(realPeriod, 2)} s`,
      SAFE.left, 625, 36, C.ink, 700, SAFE_W);

    // Pivot, then the two rods and bobs. Formula = dashed rod.
    const pivot = worldToScreen(transform, 0, 0);
    for (const [theta, color, dashed] of [[now.small, C.ideal, true], [now.real, C.real, false]]) {
      const bob = bobAt(theta);
      ctx.strokeStyle = color;
      ctx.lineWidth = 5;
      ctx.setLineDash(dashed ? [16, 12] : []);
      ctx.beginPath();
      ctx.moveTo(pivot.x, pivot.y);
      ctx.lineTo(bob.x, bob.y);
      ctx.stroke();
      ctx.setLineDash([]);
      dot(bob.x, bob.y, 30, color);
    }
    ctx.fillStyle = C.ink;
    ctx.fillRect(pivot.x - 40, pivot.y - 8, 80, 8);
    dot(pivot.x, pivot.y, 8, C.ink);

    // Graph: angle over time. The two curves start together and drift apart.
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(graph.x, graph.y + graph.height / 2);
    ctx.lineTo(graph.x + graph.width, graph.y + graph.height / 2);
    ctx.stroke();
    text('angle over time', graph.x, graph.y - 12, 28, C.muted, 600);
    drawCurve('small', t, C.ideal, true);
    drawCurve('real', t, C.real, false);

    text(`L = ${params.length} m  ·  start ${params.angleDeg}°  ·  g = 9.81 m/s²  ·  no friction`,
      SAFE.left, 1480, 28, C.faint, 500, SAFE_W);
    drawGuides();
  }

  return { kind: 'pendulum', duration: params.duration / speed + holdSeconds(), draw };
}

// =====================================================================
// Playing
// =====================================================================

function stopAnimation() {
  cancelAnimationFrame(rafId);
  playing = false;
}

// Plays the scene from t = 0 using the real clock (performance.now), so the
// video runs at true speed even if the computer skips a frame.
function play(onDone) {
  stopAnimation();
  scene = buildScene();
  if (!scene) return false;
  const start = performance.now();
  playing = true;
  const frame = (now) => {
    const realT = (now - start) / 1000;
    scene.draw(Math.min(realT, scene.duration));
    if (realT >= scene.duration) {
      playing = false;
      if (onDone) onDone();
      return;
    }
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);
  return true;
}

// Draws the first frame without playing (after a change or Reset).
function showFirstFrame() {
  stopAnimation();
  scene = buildScene();
  if (scene) scene.draw(0);
}

// =====================================================================
// Recording
// =====================================================================

function setStatus(message) { $('status').textContent = message; }

function recordingSupported() {
  return typeof canvas.captureStream === 'function' && typeof window.MediaRecorder === 'function';
}

function startRecording() {
  if (!recordingSupported()) {
    setStatus('This browser cannot record the canvas. Use Chrome, Edge or Firefox on a computer, or press Play and screen-record it.');
    return;
  }
  if (!buildScene()) return; // show the form errors before anything starts

  const mimeType = pickMimeType(VIDEO_TYPES, (type) => MediaRecorder.isTypeSupported(type));
  // captureStream(60): the canvas becomes a live 60 fps video source.
  const stream = canvas.captureStream(60);
  let rec;
  try {
    // 12 Mbit/s keeps thin lines and text sharp at 1080 x 1920.
    rec = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 12000000 })
      : new MediaRecorder(stream); // let the browser choose
  } catch (error) {
    setStatus('Recording failed to start in this browser (' + error.name + '). Press Play and screen-record instead.');
    return;
  }

  const chunks = [];
  rec.ondataavailable = (event) => { if (event.data && event.data.size > 0) chunks.push(event.data); };
  rec.onstop = () => {
    stream.getTracks().forEach((track) => track.stop());
    const type = rec.mimeType || mimeType || 'video/webm';
    saveVideo(new Blob(chunks, { type }), type);
    recorder = null;
    setRecordingUi(false);
    if (scene) scene.draw(scene.duration); // redraw with guides back on
  };

  recorder = rec;
  setRecordingUi(true);
  setStatus('Recording… keep this tab visible until it finishes.');
  // start(250): hand over data every 250 ms, so a crash loses little.
  rec.start(250);
  play(() => {
    // Wait a moment so the very last frame makes it into the file.
    setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, 300);
  });
}

function stopRecording() {
  stopAnimation();
  if (recorder && recorder.state !== 'inactive') recorder.stop();
}

function saveVideo(blob, type) {
  if (blob.size === 0) {
    setStatus('The recording came out empty. Try again with this tab in front.');
    return;
  }
  if (lastVideoUrl) URL.revokeObjectURL(lastVideoUrl);
  lastVideoUrl = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const name = `sim-kit-${scene ? scene.kind : 'clip'}-${stamp}.${fileExtensionFor(type)}`;

  const link = document.createElement('a');
  link.href = lastVideoUrl;
  link.download = name;
  link.textContent = 'Download ' + name + ' again';
  $('download').textContent = '';
  $('download').appendChild(link);
  link.click(); // starts the download right away
  setStatus(`Saved ${name} (${(blob.size / 1e6).toFixed(1)} MB, ${type}).`);
}

function setRecordingUi(on) {
  $('record').textContent = on ? 'Stop recording' : 'Record video';
  $('record').classList.toggle('on', on);
  $('play').disabled = on;
  $('reset').disabled = on;
}

// =====================================================================
// Wiring
// =====================================================================

function showPresetFields() {
  const kind = $('preset').value;
  $('projectileFields').hidden = kind !== 'projectile';
  $('pendulumFields').hidden = kind !== 'pendulum';
}

$('preset').addEventListener('change', () => {
  // Swap the title only if it's still one of our defaults (never erase yours).
  const title = $('title').value;
  if (title === '' || Object.values(DEFAULT_TITLES).includes(title)) {
    $('title').value = DEFAULT_TITLES[$('preset').value];
  }
  showPresetFields();
  showFirstFrame();
});
$('object').addEventListener('change', () => { fillObject($('object').value); showFirstFrame(); });

// Any typing redraws the first frame, so the title preview is live.
// While playing or recording, the scene is locked, so we leave it alone.
$('form').addEventListener('input', (event) => {
  if (playing || recorder) return;
  if (['speed', 'angle', 'mass', 'cd', 'area'].includes(event.target.id)) $('object').value = 'custom';
  showFirstFrame();
});
$('guides').addEventListener('change', () => { if (!playing && scene) scene.draw(0); });

$('play').addEventListener('click', () => { setStatus(''); play(); });
$('reset').addEventListener('click', () => { setStatus(''); showFirstFrame(); });
$('record').addEventListener('click', () => { if (recorder) stopRecording(); else startRecording(); });

// First load: fill defaults and draw.
$('title').value = DEFAULT_TITLES.projectile;
fillObject('baseball');
$('length').value = 2;
$('startAngle').value = 70;
$('duration').value = 30;
showPresetFields();
showFirstFrame();
if (!recordingSupported()) {
  setStatus('Note: this browser cannot record the canvas. Play works; use Chrome, Edge or Firefox on a computer to record.');
}
