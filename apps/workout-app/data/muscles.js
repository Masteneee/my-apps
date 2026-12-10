// data/muscles.js: the muscles on the body map (task 6.1) and how to draw them.
//
// PLAN.md suggested the body-highlighter library, but it's made for React and
// this app has no build step, so the drawing is our own: simple rounded
// shapes in an SVG (see LEARNING.md, "Decisions"). It's a guide, not anatomy.

// From top to bottom, the order of the list under the map.
const MUSCLES = [
  { id: 'shoulders', name: 'Shoulders' },
  { id: 'chest', name: 'Chest' },
  { id: 'traps', name: 'Upper back' },
  { id: 'lats', name: 'Lats' },
  { id: 'biceps', name: 'Biceps' },
  { id: 'triceps', name: 'Triceps' },
  { id: 'core', name: 'Core' },
  { id: 'lower-back', name: 'Lower back' },
  { id: 'glutes', name: 'Glutes' },
  { id: 'quads', name: 'Quads' },
  { id: 'hamstrings', name: 'Hamstrings' },
  { id: 'calves', name: 'Calves' },
];

// The drawing. Each view is 120 wide and 240 tall (SVG units, not pixels:
// the browser scales it). The back view is the same body seen from behind.
// Shapes: ['ellipse', cx, cy, rx, ry], ['rect', x, y, width, height, corner],
// ['poly', 'x1,y1 x2,y2 ...'].

// The grey body underneath (no muscle): head, neck, torso, arms, legs.
const BODY_OUTLINE = [
  ['ellipse', 60, 20, 11, 13],
  ['rect', 54, 31, 12, 10, 3],
  ['rect', 34, 40, 52, 82, 14],
  ['rect', 20, 44, 13, 42, 6], ['rect', 87, 44, 13, 42, 6],
  ['rect', 18, 86, 12, 40, 6], ['rect', 90, 86, 12, 40, 6],
  ['rect', 38, 116, 20, 64, 9], ['rect', 62, 116, 20, 64, 9],
  ['rect', 40, 178, 16, 54, 7], ['rect', 64, 178, 16, 54, 7],
];

const BODY_SHAPES = {
  front: [
    ['shoulders', ['ellipse', 30, 49, 9, 8]], ['shoulders', ['ellipse', 90, 49, 9, 8]],
    ['chest', ['rect', 38, 50, 21, 19, 7]], ['chest', ['rect', 61, 50, 21, 19, 7]],
    ['biceps', ['ellipse', 26.5, 68, 5.5, 14]], ['biceps', ['ellipse', 93.5, 68, 5.5, 14]],
    ['core', ['rect', 46, 73, 28, 44, 9]],
    ['quads', ['ellipse', 48, 150, 9, 26]], ['quads', ['ellipse', 72, 150, 9, 26]],
  ],
  back: [
    ['traps', ['poly', '46,41 74,41 67,62 53,62']],
    ['shoulders', ['ellipse', 30, 49, 9, 8]], ['shoulders', ['ellipse', 90, 49, 9, 8]],
    ['lats', ['poly', '38,58 56,64 56,96 43,90']], ['lats', ['poly', '82,58 64,64 64,96 77,90']],
    ['triceps', ['ellipse', 26.5, 68, 5.5, 14]], ['triceps', ['ellipse', 93.5, 68, 5.5, 14]],
    ['lower-back', ['rect', 50, 96, 20, 22, 6]],
    ['glutes', ['ellipse', 49, 130, 11, 11]], ['glutes', ['ellipse', 71, 130, 11, 11]],
    ['hamstrings', ['ellipse', 48, 160, 8.5, 19]], ['hamstrings', ['ellipse', 72, 160, 8.5, 19]],
    ['calves', ['ellipse', 48, 200, 7, 17]], ['calves', ['ellipse', 72, 200, 7, 17]],
  ],
};

if (typeof module !== 'undefined') {
  module.exports = { MUSCLES, BODY_OUTLINE, BODY_SHAPES };
}
