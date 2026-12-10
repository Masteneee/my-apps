// data/exercises.js: the starter list of exercises (task 1.1).
// Each one has an id (never changes, so routines can point to it), a name,
// the main muscle group it trains, and the equipment it needs.
// Task 6.1: primary = the muscles doing most of the work (each set counts as
// 1 set for them on the muscle map), secondary = muscles that help (½ set).
// Ids are from data/muscles.js.
const EXERCISES = [
  // Legs
  { id: 'back-squat', name: 'Back squat', muscle: 'Legs', equipment: 'Barbell', primary: ['quads', 'glutes'], secondary: ['hamstrings', 'lower-back'] },
  { id: 'goblet-squat', name: 'Goblet squat', muscle: 'Legs', equipment: 'Dumbbell', primary: ['quads', 'glutes'], secondary: ['core'] },
  { id: 'leg-press', name: 'Leg press', muscle: 'Legs', equipment: 'Machine', primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
  { id: 'lunge', name: 'Walking lunge', muscle: 'Legs', equipment: 'Dumbbell', primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
  { id: 'split-squat', name: 'Bulgarian split squat', muscle: 'Legs', equipment: 'Bodyweight', primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', muscle: 'Hamstrings', equipment: 'Barbell', primary: ['hamstrings', 'glutes'], secondary: ['lower-back'] },
  { id: 'deadlift', name: 'Deadlift', muscle: 'Back', equipment: 'Barbell', primary: ['glutes', 'hamstrings', 'lower-back'], secondary: ['quads', 'traps', 'lats'] },
  { id: 'leg-curl', name: 'Leg curl', muscle: 'Hamstrings', equipment: 'Machine', primary: ['hamstrings'], secondary: ['calves'] },
  { id: 'hip-thrust', name: 'Hip thrust', muscle: 'Glutes', equipment: 'Barbell', primary: ['glutes'], secondary: ['hamstrings'] },
  { id: 'glute-bridge', name: 'Glute bridge', muscle: 'Glutes', equipment: 'Bodyweight', primary: ['glutes'], secondary: ['hamstrings'] },
  { id: 'calf-raise', name: 'Standing calf raise', muscle: 'Calves', equipment: 'Bodyweight', primary: ['calves'], secondary: [] },
  // Push
  { id: 'bench-press', name: 'Bench press', muscle: 'Chest', equipment: 'Barbell', primary: ['chest'], secondary: ['shoulders', 'triceps'] },
  { id: 'db-bench-press', name: 'Dumbbell bench press', muscle: 'Chest', equipment: 'Dumbbell', primary: ['chest'], secondary: ['shoulders', 'triceps'] },
  { id: 'incline-db-press', name: 'Incline dumbbell press', muscle: 'Chest', equipment: 'Dumbbell', primary: ['chest', 'shoulders'], secondary: ['triceps'] },
  { id: 'push-up', name: 'Push-up', muscle: 'Chest', equipment: 'Bodyweight', primary: ['chest'], secondary: ['shoulders', 'triceps', 'core'] },
  { id: 'overhead-press', name: 'Overhead press', muscle: 'Shoulders', equipment: 'Barbell', primary: ['shoulders'], secondary: ['triceps', 'traps'] },
  { id: 'db-shoulder-press', name: 'Dumbbell shoulder press', muscle: 'Shoulders', equipment: 'Dumbbell', primary: ['shoulders'], secondary: ['triceps'] },
  { id: 'lateral-raise', name: 'Lateral raise', muscle: 'Shoulders', equipment: 'Dumbbell', primary: ['shoulders'], secondary: [] },
  { id: 'dip', name: 'Dip', muscle: 'Triceps', equipment: 'Bodyweight', primary: ['triceps', 'chest'], secondary: ['shoulders'] },
  { id: 'triceps-pushdown', name: 'Triceps pushdown', muscle: 'Triceps', equipment: 'Cable', primary: ['triceps'], secondary: [] },
  // Pull
  { id: 'pull-up', name: 'Pull-up', muscle: 'Back', equipment: 'Bodyweight', primary: ['lats'], secondary: ['biceps', 'traps'] },
  { id: 'lat-pulldown', name: 'Lat pulldown', muscle: 'Back', equipment: 'Cable', primary: ['lats'], secondary: ['biceps'] },
  { id: 'barbell-row', name: 'Barbell row', muscle: 'Back', equipment: 'Barbell', primary: ['lats', 'traps'], secondary: ['biceps', 'lower-back'] },
  { id: 'db-row', name: 'One-arm dumbbell row', muscle: 'Back', equipment: 'Dumbbell', primary: ['lats'], secondary: ['biceps', 'traps'] },
  { id: 'seated-cable-row', name: 'Seated cable row', muscle: 'Back', equipment: 'Cable', primary: ['lats', 'traps'], secondary: ['biceps'] },
  { id: 'inverted-row', name: 'Inverted row', muscle: 'Back', equipment: 'Bodyweight', primary: ['lats', 'traps'], secondary: ['biceps'] },
  { id: 'face-pull', name: 'Face pull', muscle: 'Shoulders', equipment: 'Cable', primary: ['shoulders', 'traps'], secondary: [] },
  { id: 'biceps-curl', name: 'Dumbbell biceps curl', muscle: 'Biceps', equipment: 'Dumbbell', primary: ['biceps'], secondary: [] },
  { id: 'hammer-curl', name: 'Hammer curl', muscle: 'Biceps', equipment: 'Dumbbell', primary: ['biceps'], secondary: [] },
  // Core
  { id: 'plank', name: 'Plank (seconds)', muscle: 'Core', equipment: 'Bodyweight', primary: ['core'], secondary: [] },
  { id: 'dead-bug', name: 'Dead bug', muscle: 'Core', equipment: 'Bodyweight', primary: ['core'], secondary: [] },
  { id: 'hanging-knee-raise', name: 'Hanging knee raise', muscle: 'Core', equipment: 'Bodyweight', primary: ['core'], secondary: [] },
];

if (typeof module !== 'undefined') {
  module.exports = { EXERCISES };
}
