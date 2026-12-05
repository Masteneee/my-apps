// data/exercises.js: the starter list of exercises (task 1.1).
// Each one has an id (never changes, so routines can point to it), a name,
// the main muscle group it trains, and the equipment it needs.
const EXERCISES = [
  // Legs
  { id: 'back-squat', name: 'Back squat', muscle: 'Legs', equipment: 'Barbell' },
  { id: 'goblet-squat', name: 'Goblet squat', muscle: 'Legs', equipment: 'Dumbbell' },
  { id: 'leg-press', name: 'Leg press', muscle: 'Legs', equipment: 'Machine' },
  { id: 'lunge', name: 'Walking lunge', muscle: 'Legs', equipment: 'Dumbbell' },
  { id: 'split-squat', name: 'Bulgarian split squat', muscle: 'Legs', equipment: 'Bodyweight' },
  { id: 'romanian-deadlift', name: 'Romanian deadlift', muscle: 'Hamstrings', equipment: 'Barbell' },
  { id: 'deadlift', name: 'Deadlift', muscle: 'Back', equipment: 'Barbell' },
  { id: 'leg-curl', name: 'Leg curl', muscle: 'Hamstrings', equipment: 'Machine' },
  { id: 'hip-thrust', name: 'Hip thrust', muscle: 'Glutes', equipment: 'Barbell' },
  { id: 'glute-bridge', name: 'Glute bridge', muscle: 'Glutes', equipment: 'Bodyweight' },
  { id: 'calf-raise', name: 'Standing calf raise', muscle: 'Calves', equipment: 'Bodyweight' },
  // Push
  { id: 'bench-press', name: 'Bench press', muscle: 'Chest', equipment: 'Barbell' },
  { id: 'db-bench-press', name: 'Dumbbell bench press', muscle: 'Chest', equipment: 'Dumbbell' },
  { id: 'incline-db-press', name: 'Incline dumbbell press', muscle: 'Chest', equipment: 'Dumbbell' },
  { id: 'push-up', name: 'Push-up', muscle: 'Chest', equipment: 'Bodyweight' },
  { id: 'overhead-press', name: 'Overhead press', muscle: 'Shoulders', equipment: 'Barbell' },
  { id: 'db-shoulder-press', name: 'Dumbbell shoulder press', muscle: 'Shoulders', equipment: 'Dumbbell' },
  { id: 'lateral-raise', name: 'Lateral raise', muscle: 'Shoulders', equipment: 'Dumbbell' },
  { id: 'dip', name: 'Dip', muscle: 'Triceps', equipment: 'Bodyweight' },
  { id: 'triceps-pushdown', name: 'Triceps pushdown', muscle: 'Triceps', equipment: 'Cable' },
  // Pull
  { id: 'pull-up', name: 'Pull-up', muscle: 'Back', equipment: 'Bodyweight' },
  { id: 'lat-pulldown', name: 'Lat pulldown', muscle: 'Back', equipment: 'Cable' },
  { id: 'barbell-row', name: 'Barbell row', muscle: 'Back', equipment: 'Barbell' },
  { id: 'db-row', name: 'One-arm dumbbell row', muscle: 'Back', equipment: 'Dumbbell' },
  { id: 'seated-cable-row', name: 'Seated cable row', muscle: 'Back', equipment: 'Cable' },
  { id: 'inverted-row', name: 'Inverted row', muscle: 'Back', equipment: 'Bodyweight' },
  { id: 'face-pull', name: 'Face pull', muscle: 'Shoulders', equipment: 'Cable' },
  { id: 'biceps-curl', name: 'Dumbbell biceps curl', muscle: 'Biceps', equipment: 'Dumbbell' },
  { id: 'hammer-curl', name: 'Hammer curl', muscle: 'Biceps', equipment: 'Dumbbell' },
  // Core
  { id: 'plank', name: 'Plank (seconds)', muscle: 'Core', equipment: 'Bodyweight' },
  { id: 'dead-bug', name: 'Dead bug', muscle: 'Core', equipment: 'Bodyweight' },
  { id: 'hanging-knee-raise', name: 'Hanging knee raise', muscle: 'Core', equipment: 'Bodyweight' },
];

if (typeof module !== 'undefined') {
  module.exports = { EXERCISES };
}
