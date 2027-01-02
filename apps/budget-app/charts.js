// charts.js: the four charts, drawn by hand with SVG.
//
// SVG is a way to draw shapes (circles, lines, rectangles) with tags, like HTML
// but for pictures. Drawing them ourselves means no library to download, so the
// charts also work offline. The numbers come from logic.js (donutArcs,
// monthlyTrend, dailySpending, runningTotal, heatLevel); this file only draws.
//
// Colours come from CSS variables (style.css), so dark mode just works:
// "var(--accent)" in an SVG attribute follows the theme like any other CSS.

const SVG_NS = 'http://www.w3.org/2000/svg'; // SVG tags need this "namespace"

// Makes one SVG element: svgEl('circle', { cx: 5, r: 2 }) -> <circle cx="5" r="2">
function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const name of Object.keys(attrs)) el.setAttribute(name, attrs[name]);
  return el;
}

// An empty <svg> that scales to its box. viewBox is the drawing's own
// coordinate system: we draw on a width x height grid and the browser stretches it.
function newSvg(width, height, label) {
  const svg = svgEl('svg', { viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-label': label });
  svg.classList.add('chart-svg');
  return svg;
}

// A point on a circle. "fraction" 0 is the top, 0.25 is the right side.
// The -0.25 turns the start from the right side (where maths starts) to the top.
function pointOnCircle(cx, cy, r, fraction) {
  const angle = (fraction - 0.25) * 2 * Math.PI;
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
}

// ---------- 1. Donut: where the money went ----------
// Each slice is a thick arc (a "path"). A circle in the middle would hide the
// hole; instead we draw only the ring, and put the total as text in the middle.
function drawDonut(box, arcs, bigText, smallText, label) {
  const size = 200;
  const c = size / 2;
  const r = 78; // middle of the ring
  const svg = newSvg(size, size, label);

  if (arcs.length === 1) {
    // One category is a full circle; an arc from 0 to 1 would draw nothing.
    svg.appendChild(svgEl('circle', { cx: c, cy: c, r, fill: 'none', stroke: arcs[0].color, 'stroke-width': 26 }));
  } else {
    for (const arc of arcs) {
      const gap = 0.006; // a hair of space between slices
      const [x1, y1] = pointOnCircle(c, c, r, arc.start + gap);
      const [x2, y2] = pointOnCircle(c, c, r, arc.end - gap);
      const largeArc = arc.end - arc.start > 0.5 ? 1 : 0; // the long way round?
      svg.appendChild(svgEl('path', {
        // The path's recipe: "M x y" moves the pen to the start, then "A" draws an arc
        // of radius r to the end point. The "1" after largeArc means clockwise.
        d: 'M ' + x1 + ' ' + y1 + ' A ' + r + ' ' + r + ' 0 ' + largeArc + ' 1 ' + x2 + ' ' + y2,
        fill: 'none', stroke: arc.color, 'stroke-width': 26, 'stroke-linecap': 'butt',
      }));
    }
  }

  const big = svgEl('text', { x: c, y: c + 4, 'text-anchor': 'middle', class: 'donut-big' });
  big.textContent = bigText;
  // The hole is 130 wide. In the receipt font a character is about 0.6 of the
  // font size, so a long total gets smaller letters instead of covering the ring.
  big.style.fontSize = Math.min(26, 118 / (0.6 * bigText.length)) + 'px';
  const small = svgEl('text', { x: c, y: c + 26, 'text-anchor': 'middle', class: 'donut-small' });
  small.textContent = smallText;
  svg.append(big, small);
  box.replaceChildren(svg);
}

// ---------- 2. Bars: the last six months ----------
// Two bars per month: money in (pale green) and money out (the accent colour).
function drawTrend(box, months, label) {
  const width = 320;
  const height = 150;
  const bottom = 128; // where the bars stand
  const top = 10;
  const svg = newSvg(width, height, label);
  // "..." spreads the list into separate numbers for Math.max. The 1 is a floor:
  // with no money at all, we'd otherwise divide by 0 below.
  const biggest = Math.max(1, ...months.map((m) => Math.max(m.inCents, m.outCents)));
  const slot = width / months.length;
  const barWidth = Math.min(14, slot / 3);

  months.forEach((month, i) => {
    const middle = slot * i + slot / 2;
    const bars = [
      { cents: month.inCents, x: middle - barWidth - 1, cls: 'bar-in' },
      { cents: month.outCents, x: middle + 1, cls: 'bar-out' },
    ];
    for (const bar of bars) {
      const h = ((bottom - top) * bar.cents) / biggest;
      if (h <= 0) continue;
      // In SVG, y grows DOWNWARD, so a bar of height h starts at bottom - h.
      svg.appendChild(svgEl('rect', { x: bar.x, y: bottom - h, width: barWidth, height: h, rx: 3, class: bar.cls }));
    }
    const text = svgEl('text', { x: middle, y: height - 4, 'text-anchor': 'middle', class: 'axis-label' });
    text.textContent = month.label;
    svg.appendChild(text);
  });
  svg.appendChild(svgEl('line', { x1: 0, x2: width, y1: bottom + 0.5, y2: bottom + 0.5, class: 'axis-line' }));
  box.replaceChildren(svg);
}

// Six tiny bars for one category. Each row has its own scale (its biggest month
// is full height): the point is the shape of the habit, the amount is beside it.
function drawMiniBars(months, color, label) {
  const height = 28;
  const slot = 14;
  const svg = newSvg(slot * months.length, height, label);
  svg.classList.add('mini-bars');
  const biggest = Math.max(1, ...months.map((m) => m.cents));
  months.forEach((month, i) => {
    // A month with nothing still gets a 1-unit line, so you can count six months.
    const h = Math.max(1, (height * month.cents) / biggest);
    svg.appendChild(svgEl('rect', {
      x: slot * i + 2, y: height - h, width: 10, height: h, rx: Math.min(2, h / 2), fill: color,
      // The month still going is paler: it isn't "less", it just isn't over.
      'fill-opacity': month.finished ? 1 : 0.45,
    }));
  });
  return svg;
}

// ---------- 3. Line: this month's pace vs last month ----------
// Two running totals. Last month is a faint dashed line for the whole month;
// this month is solid and stops at today (the future isn't written yet).
function drawPace(box, thisRunning, lastRunning, daysSoFar, label) {
  const width = 320;
  const height = 140;
  const pad = 6;
  const svg = newSvg(width, height, label);
  const biggest = Math.max(1, ...thisRunning.slice(0, daysSoFar), ...lastRunning);
  const days = Math.max(thisRunning.length, lastRunning.length);

  // Where day i with total "cents" sits on the drawing.
  function xFor(i) { return pad + ((width - 2 * pad) * i) / Math.max(1, days - 1); }
  // Bigger totals sit HIGHER, so we subtract from the bottom edge (y grows downward).
  function yFor(cents) { return height - pad - ((height - 2 * pad) * cents) / biggest; }
  // Turns a list of totals into "x,y x,y ..." for a <polyline> (a joined-up line).
  function points(values) {
    return values.map((cents, i) => xFor(i).toFixed(1) + ',' + yFor(cents).toFixed(1)).join(' ');
  }

  if (lastRunning.length > 0) {
    svg.appendChild(svgEl('polyline', { points: points(lastRunning), class: 'pace-last' }));
  }
  const mine = thisRunning.slice(0, daysSoFar);
  if (mine.length > 0) {
    svg.appendChild(svgEl('polyline', { points: points(mine), class: 'pace-this' }));
    // A dot on today.
    const last = mine.length - 1;
    svg.appendChild(svgEl('circle', { cx: xFor(last), cy: yFor(mine[last]), r: 4, class: 'pace-dot' }));
  }
  box.replaceChildren(svg);
}

// ---------- 4. Calendar: which days money went out ----------
// A month grid, Sunday first. Darker square = more spent that day.
// Plain HTML squares (not SVG) because a grid is easier with CSS grid.
function drawHeat(box, days, key, todayDay) {
  const grid = document.createElement('div');
  grid.className = 'heat-grid';
  for (const letter of ['S', 'M', 'T', 'W', 'T', 'F', 'S']) {
    const head = document.createElement('span');
    head.className = 'heat-head';
    head.textContent = letter;
    head.setAttribute('aria-hidden', 'true');
    grid.appendChild(head);
  }
  // Empty squares before day 1, so day 1 lands on the right weekday.
  // new Date(year, month, day) counts months from 0 (January is 0), hence the - 1.
  // getDay() gives 0 for Sunday ... 6 for Saturday: exactly how many blanks we need.
  const firstWeekday = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1).getDay();
  for (let i = 0; i < firstWeekday; i += 1) grid.appendChild(document.createElement('span'));

  const biggest = Math.max(0, ...days);
  days.forEach((cents, i) => {
    const cell = document.createElement('span');
    cell.className = 'heat-cell heat-' + heatLevel(cents, biggest);
    if (i + 1 === todayDay) cell.classList.add('is-today');
    cell.textContent = String(i + 1);
    // title = the little tooltip on hover; aria-label is read by screen readers.
    const text = (i + 1) + ': ' + (cents > 0 ? formatCents(cents) : 'nothing');
    cell.title = text;
    cell.setAttribute('aria-label', text);
    grid.appendChild(cell);
  });
  box.replaceChildren(grid);
}
