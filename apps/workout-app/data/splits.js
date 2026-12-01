// data/splits.js: four original starter splits (task 3.1) and their short
// "why this split" cards (task 3.2).
// A split is a weekly plan made of one or more days. Copying a split makes
// one routine per day, each "forked from" the split.
// These are written from general training principles (a few compound lifts,
// moderate reps, a couple of small exercises), not copied from any program.
//
// Each exercise: [exerciseId, sets, reps, rest in seconds].
// For the plank, "reps" means seconds held.

const STARTER_SPLITS = [
  {
    id: 'starter-full-body',
    name: 'Full body, 3 days',
    daysPerWeek: '3 days',
    sessionLength: '45 to 60 min',
    equipment: 'Gym',
    card: {
      who: 'Brand-new lifters, or anyone with a busy week. Every session trains the whole body, so missing one day costs little.',
      week: 'Three days with a rest day between, like Mon, Wed, Fri. Alternate A and B: A, B, A, then B, A, B.',
      progress: 'Pick a weight that leaves 2 or 3 reps in the tank. When you hit every rep two sessions in a row, add the smallest jump the gym allows.',
    },
    days: [
      { name: 'Full body A', exercises: [
        ['goblet-squat', 3, 10, 90],
        ['db-bench-press', 3, 10, 90],
        ['seated-cable-row', 3, 10, 90],
        ['romanian-deadlift', 3, 10, 120],
        ['plank', 3, 30, 60],
      ] },
      { name: 'Full body B', exercises: [
        ['leg-press', 3, 10, 90],
        ['db-shoulder-press', 3, 10, 90],
        ['lat-pulldown', 3, 10, 90],
        ['hip-thrust', 3, 10, 90],
        ['dead-bug', 2, 10, 60],
      ] },
    ],
  },
  {
    id: 'starter-upper-lower',
    name: 'Upper / lower, 4 days',
    daysPerWeek: '4 days',
    sessionLength: '50 to 70 min',
    equipment: 'Gym',
    card: {
      who: 'People who have trained for a few months and can give four days a week.',
      week: 'Upper, lower, rest, upper, lower, then two rest days. Each muscle gets worked twice a week with time to recover.',
      progress: 'Big lifts (squat, bench, row) at around 8 reps: add weight when you hit every rep twice. Smaller lifts: add reps first, then weight.',
    },
    days: [
      { name: 'Upper', exercises: [
        ['bench-press', 3, 8, 150],
        ['barbell-row', 3, 8, 120],
        ['db-shoulder-press', 3, 10, 90],
        ['lat-pulldown', 3, 10, 90],
        ['biceps-curl', 2, 12, 60],
        ['triceps-pushdown', 2, 12, 60],
      ] },
      { name: 'Lower', exercises: [
        ['back-squat', 3, 8, 150],
        ['romanian-deadlift', 3, 8, 120],
        ['lunge', 2, 10, 90],
        ['leg-curl', 2, 12, 60],
        ['calf-raise', 3, 12, 60],
        ['plank', 2, 30, 60],
      ] },
    ],
  },
  {
    id: 'starter-push-pull-legs',
    name: 'Push / pull / legs',
    daysPerWeek: '3 or 6 days',
    sessionLength: '50 to 70 min',
    equipment: 'Gym',
    card: {
      who: 'People who like shorter lists of exercises per day and want to choose between 3 and 6 days.',
      week: 'Push (chest, shoulders, triceps), pull (back, biceps), legs. Do the cycle once a week (3 days) or twice (6 days). With 3 days, each muscle gets one hard day a week.',
      progress: 'Add weight to the first lift of each day when you hit every rep twice. Six days is a lot: start with three.',
    },
    days: [
      { name: 'Push', exercises: [
        ['bench-press', 3, 8, 150],
        ['incline-db-press', 3, 10, 90],
        ['overhead-press', 3, 8, 120],
        ['lateral-raise', 3, 12, 60],
        ['triceps-pushdown', 3, 12, 60],
      ] },
      { name: 'Pull', exercises: [
        ['lat-pulldown', 3, 10, 90],
        ['seated-cable-row', 3, 10, 90],
        ['db-row', 2, 10, 90],
        ['face-pull', 3, 15, 60],
        ['hammer-curl', 3, 12, 60],
      ] },
      { name: 'Legs', exercises: [
        ['back-squat', 3, 8, 150],
        ['romanian-deadlift', 3, 8, 120],
        ['leg-press', 2, 12, 90],
        ['leg-curl', 2, 12, 60],
        ['calf-raise', 3, 12, 60],
      ] },
    ],
  },
  {
    id: 'starter-home',
    name: 'Home, no equipment',
    daysPerWeek: '3 days',
    sessionLength: '30 to 40 min',
    equipment: 'None',
    card: {
      who: 'Anyone without a gym, money for one, or time to get there. A floor and a sturdy table are enough.',
      week: 'Three days a week with a rest day between. The same session each time.',
      progress: 'No weights to add, so add reps. When every set hits the top number twice, make it harder: slower reps, feet raised for push-ups, or a backpack with books.',
    },
    days: [
      { name: 'Home full body', exercises: [
        ['push-up', 3, 10, 90],
        ['split-squat', 3, 10, 90],
        ['inverted-row', 3, 8, 90],
        ['glute-bridge', 3, 15, 60],
        ['calf-raise', 2, 15, 45],
        ['plank', 3, 30, 60],
        ['dead-bug', 2, 10, 45],
      ] },
    ],
  },
];

if (typeof module !== 'undefined') {
  module.exports = { STARTER_SPLITS };
}
