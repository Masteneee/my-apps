// data/reading-cards.js: task 6.6, one short card a day from public guidelines.
// Every card says the guideline in plain words and links to the page it comes
// from, so you can check it. Written on 2026-12-11 from these three pages:
//   - Canada's 24-Hour Movement Guidelines for adults 18 to 64 (CSEP)
//   - Canada's food guide, healthy eating recommendations (Health Canada)
//   - WHO fact sheet on physical activity
// If a page changes, update the card here. Keep each text under 280 characters.

const CSEP = { label: "Canada's 24-Hour Movement Guidelines (adults 18 to 64)", url: 'https://csepguidelines.ca/adults-18-64/' };
const FOOD = { label: "Canada's food guide", url: 'https://food-guide.canada.ca/en/healthy-eating-recommendations/' };
const FOOD_HABIT = {
  label: "Canada's food guide",
  url: 'https://food-guide.canada.ca/en/healthy-eating-recommendations/make-it-a-habit-to-eat-vegetables-fruit-whole-grains-and-protein-foods/',
};
const WHO = { label: 'World Health Organization, physical activity fact sheet', url: 'https://www.who.int/news-room/fact-sheets/detail/physical-activity' };

const READING_CARDS = [
  { topic: 'training', title: '150 minutes a week', text: 'The adult guideline is at least 150 minutes a week of moderate to vigorous activity, the kind that makes you breathe harder. Spread out, that is about 30 minutes on five days.', source: CSEP },
  { topic: 'training', title: 'Strength, twice a week', text: 'Train your major muscle groups at least twice a week. Two full-body sessions already meet it, and so do the Rep Book starter splits.', source: CSEP },
  { topic: 'training', title: 'Light movement counts', text: 'The guidelines also ask for several hours of light activity a day, and standing counts. Walking to class or standing at work is part of the plan, not filler.', source: CSEP },
  { topic: 'sleep', title: '7 to 9 hours', text: 'Adults are advised to get 7 to 9 hours of good-quality sleep on a regular basis. Training is the signal; sleep is when your body answers it.', source: CSEP },
  { topic: 'sleep', title: 'Same time, every day', text: 'The sleep guideline is not only about hours: it asks for consistent bed and wake-up times. That includes weekends.', source: CSEP },
  { topic: 'training', title: 'Sit less', text: 'The guidelines suggest limiting sitting and other still time to 8 hours or less a day. A study day can pass that fast, so plan short breaks.', source: CSEP },
  { topic: 'training', title: 'Screens for fun: 3 hours', text: 'Out of the still time, no more than 3 hours of recreational screen time a day. Study and work screens are not part of that 3-hour number.', source: CSEP },
  { topic: 'training', title: 'Break up long sitting', text: 'Break up long periods of sitting as often as you can. Standing up between study blocks or walking during a call both count.', source: CSEP },
  { topic: 'training', title: 'Any step forward counts', text: 'The guidelines say that moving toward any of the targets brings some health benefit. You do not need to hit all of them at once.', source: CSEP },
  { topic: 'training', title: 'The whole day matters', text: 'Movement, sitting and sleep are treated as one 24-hour day, and all types of movement matter. A balance of them is what the guidelines call best for health.', source: CSEP },
  { topic: 'training', title: 'Small steps', text: 'Small, healthy movement choices through the day can make a big difference, according to the guidelines. Taking the stairs is a real choice, not a token one.', source: CSEP },
  { topic: 'training', title: 'Worth it', text: 'The guideline authors state that the benefits of following them far exceed the possible harms. Start where you are and build up.', source: CSEP },
  { topic: 'training', title: 'Some beats none', text: 'The WHO puts it simply: any amount of physical activity is better than none, and all physical activity counts. A short session is still a session.', source: WHO },
  { topic: 'training', title: 'Strength is for everyone', text: 'The WHO says muscle-strengthening activity benefits everyone It is not only for people who want to look strong.', source: WHO },
  { topic: 'training', title: 'What activity protects', text: 'Regular activity is linked to a lower risk of early death, heart disease, high blood pressure, type 2 diabetes and some cancers.', source: WHO },
  { topic: 'sleep', title: 'Mind and sleep', text: 'The WHO lists better mental health, better thinking and better sleep among the benefits of being active. One more reason to keep training through exam weeks.', source: WHO },
  { topic: 'training', title: 'Everyone should sit less', text: 'The WHO advises every age group to limit time spent sitting still. Even light movement in place of sitting helps.', source: WHO },
  { topic: 'food', title: 'A variety every day', text: "Canada's food guide asks for plenty of vegetables and fruits, whole grain foods and protein foods, as a daily habit.", source: FOOD },
  { topic: 'food', title: 'Protein from plants', text: 'The food guide suggests choosing protein foods from plants more often, like tofu, nuts, seeds and legumes (beans, lentils, chickpeas).', source: FOOD_HABIT },
  { topic: 'food', title: 'Whole grains', text: 'Pick whole grain versions when you can: whole grain pasta and bread, oats, brown or wild rice.', source: FOOD_HABIT },
  { topic: 'food', title: 'Water first', text: 'The food guide says to make water your drink of choice. Keep a bottle in your gym bag and your school bag.', source: FOOD },
  { topic: 'food', title: 'Swap sugary drinks', text: 'Replace sugary drinks with water. The guide counts juice and sweetened coffee or tea among them, not only soda.', source: FOOD_HABIT },
  { topic: 'food', title: 'Healthy fats', text: 'Choose foods with healthy fats in place of saturated fat.', source: FOOD },
  { topic: 'food', title: 'Fewer highly processed foods', text: 'The food guide advises limiting highly processed foods, and cooking with ingredients that have little or no added sodium, sugar or saturated fat.', source: FOOD },
  { topic: 'food', title: 'Cook more often', text: 'Cooking more often is one of the main recommendations, with planning what you eat as the first step. A Sunday plan for the week counts.', source: FOOD },
  { topic: 'food', title: 'Eat with others', text: 'The food guide recommends eating meals with others when you can.', source: FOOD },
  { topic: 'food', title: 'Hungry or full?', text: 'Be mindful of your eating habits: take time to eat, and notice when you are hungry and when you are full.', source: FOOD },
  { topic: 'food', title: 'Enjoy your food', text: 'The guide says to enjoy your food, and that culture and food traditions can be part of healthy eating. Family dishes belong on the plate.', source: FOOD },
  { topic: 'food', title: 'Read the label', text: "The food guide's advice is short: use food labels. Comparing the labels of two similar products before you buy is an easy place to start.", source: FOOD },
  { topic: 'food', title: 'Ads shape choices', text: 'The guide reminds you that food marketing can influence what you choose.', source: FOOD },
  { topic: 'food', title: 'Eating out', text: 'When you eat out, choose the healthier options on the menu when you can.', source: FOOD },
];

if (typeof module !== 'undefined') module.exports = { READING_CARDS };
