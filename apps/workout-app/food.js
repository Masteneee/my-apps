// food.js: the Food tab. Same rules as app.js (which loads first, so its
// helpers $, el, announce... are ready to use here): it reads and saves through
// storage.js and does its maths through logic.js.

const food = loadFood();      // { foods, entries }
let foodDay = todayString();  // the day on screen
let foodMeal = 'breakfast';   // the meal the picker adds to
let editedFood = null;        // the food open in the form, or null for a new one

// True if it saved. Otherwise says so, where you can see it.
function keepFood() {
  if (saveFood(food)) return true;
  const text = 'Could not save on this browser (storage is full or blocked).';
  $('food-message').textContent = text;
  $('food-picker-message').textContent = text;
  return false;
}

// Shows one of the three views and hides the other two.
function showFoodView(id) {
  ['food-day-view', 'food-picker', 'food-form'].forEach((view) => { $(view).hidden = view !== id; });
  window.scrollTo(0, 0);
}

// ---------- The day ----------

function entriesOn(date, meal) {
  return food.entries.filter((entry) => entry.date === date && (!meal || entry.meal === meal));
}

function renderFoodTotals() {
  const entries = entriesOn(foodDay);
  const totals = nutrientTotals(entries);
  $('food-kcal').textContent = nutrientText(totals.kcal, '').trim();
  $('food-totals').replaceChildren(...NUTRIENTS.filter((nutrient) => nutrient.guide).map((nutrient) => {
    const total = totals[nutrient.id];
    const fill = el('span', { class: 'muscle-fill' });
    fill.style.width = guidePercent(total.amount, nutrient.guide) + '%';
    return el('li', {}, [
      el('span', {}, nutrient.name),
      el('span', { class: 'muscle-bar', 'aria-hidden': 'true' }, fill), // the text says the same thing
      el('span', { class: 'muscle-count' }, nutrientText(total, 'of ' + nutrient.guide + ' ' + nutrient.unit)),
    ]);
  }));
  $('food-missing').hidden = NUTRIENTS.every((nutrient) => totals[nutrient.id].missing === 0);
}

// One line of a meal: "Greek yogurt", "2 × 3/4 cup", and a remove button.
function entryRow(entry) {
  return el('li', { class: 'food-row', 'data-id': entry.id }, [
    el('div', {}, [
      el('strong', {}, entry.name),
      el('p', { class: 'muted small' }, (entry.servings === 1 ? '' : entry.servings + ' × ') + entry.portion),
    ]),
    el('button', { type: 'button', class: 'quiet', 'data-action': 'remove', 'aria-label': 'Remove ' + entry.name }, '✕'),
  ]);
}

function renderFoodDay() {
  const today = todayString();
  $('food-date').textContent = friendlyDate(foodDay, today);
  $('food-next').disabled = foodDay >= today; // no diary for tomorrow
  renderFoodTotals();
  $('food-meals').replaceChildren(...MEALS.map((meal) => el('section', { class: 'card', 'data-meal': meal.id }, [
    el('h2', {}, meal.name),
    el('ul', { class: 'stack' }, entriesOn(foodDay, meal.id).map(entryRow)),
    el('div', { class: 'button-row' }, [
      el('button', { type: 'button', class: 'secondary', 'data-action': 'add', 'aria-label': 'Add food to ' + meal.name }, 'Add food'),
    ]),
  ])));
}

// The meals are redrawn after each change, so find the new button by its meal.
function focusMealButton(mealId, action) {
  const button = $('food-meals').querySelector(attributeSelector([['data-meal', mealId]]) + ' ' + attributeSelector([['data-action', action]]));
  if (button) button.focus();
}

function goToFoodDay(date) {
  foodDay = date;
  $('food-message').textContent = '';
  renderFoodDay();
  announce($('food-date').textContent);
}
$('food-previous').addEventListener('click', () => goToFoodDay(addDaysTo(foodDay, -1)));
$('food-next').addEventListener('click', () => {
  goToFoodDay(addDaysTo(foodDay, 1));
  if ($('food-next').disabled) $('food-previous').focus(); // a disabled button can't keep the focus
});

// app.js calls this when the date changes while the page is open. If you were
// looking at "today", follow it; an older day stays where it is.
function foodNewDay(oldToday) {
  if (foodDay === oldToday && !$('food-day-view').hidden) foodDay = todayString();
  renderFoodDay();
}

$('food-meals').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const mealId = button.closest('[data-meal]').dataset.meal;
  const action = button.dataset.action;
  if (action === 'add') openPicker(mealId);
  if (action === 'remove') {
    const id = button.closest('[data-id]').dataset.id;
    const removed = food.entries.find((entry) => entry.id === id);
    food.entries = food.entries.filter((entry) => entry.id !== id);
    $('food-message').textContent = '';
    keepFood();
    renderFoodDay();
    announce('Removed ' + removed.name + '.');
    focusMealButton(mealId, 'add');
  }
});

// ---------- The picker ----------

function openPicker(mealId) {
  foodMeal = mealId;
  $('food-picker-title').textContent = MEALS.find((meal) => meal.id === mealId).name;
  $('food-servings').value = '1';
  $('food-search').value = '';
  $('food-picker-message').textContent = '';
  renderPicker();
  showFoodView('food-picker');
  $(food.foods.length ? 'food-search' : 'food-new').focus();
}

// "3/4 cup · 120 kcal · 9 g protein": enough to recognise a food.
function foodLine(item) {
  const parts = [item.portion];
  if ('kcal' in item.nutrients) parts.push(item.nutrients.kcal + ' kcal');
  if ('protein' in item.nutrients) parts.push(item.nutrients.protein + ' g protein');
  return parts.join(' · ');
}

function renderPicker() {
  const query = $('food-search').value;
  const found = searchFoods(food.foods, food.entries, query);
  $('food-none').hidden = found.length > 0;
  $('food-none').textContent = query.trim() ? 'Nothing matches "' + query.trim() + '".' : 'No foods yet. Add one from its label.';
  // 20 rows is plenty on a phone; typing finds the rest.
  $('food-results').replaceChildren(...found.slice(0, 20).map((item) => el('li', { class: 'food-row', 'data-id': item.id }, [
    el('button', { type: 'button', class: 'result', 'data-action': 'add' }, [
      el('span', {}, item.name),
      el('span', { class: 'muted' }, foodLine(item)),
    ]),
    el('button', { type: 'button', class: 'quiet', 'data-action': 'favourite', 'aria-pressed': String(item.favourite === true), 'aria-label': 'Favourite: ' + item.name },
      item.favourite ? '★' : '☆'),
    el('button', { type: 'button', class: 'quiet', 'data-action': 'edit', 'aria-label': 'Edit ' + item.name }, 'Edit'),
  ])));
}
$('food-search').addEventListener('input', renderPicker);

// Reads the Portions box. Gives null, and says why, if it isn't a usable number.
function readServings() {
  const servings = parseAmount($('food-servings').value);
  if (isServings(servings)) return servings;
  $('food-picker-message').textContent = 'Portions should be a number like 1 or 0.5 (up to ' + FOOD_LIMITS.maxServings + ').';
  markInvalid($('food-servings'), $('food-picker-message'));
  return null;
}

$('food-results').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const item = food.foods.find((f) => f.id === button.closest('[data-id]').dataset.id);
  const action = button.dataset.action;
  if (action === 'edit') openFoodForm(item);
  if (action === 'favourite') {
    item.favourite = !item.favourite;
    keepFood();
    const focus = rememberFocus($('food-results'));
    renderPicker();
    restoreFocus($('food-results'), focus);
  }
  if (action === 'add') {
    const servings = readServings();
    if (servings === null) return;
    food.entries.push(makeEntry(item, servings, foodDay, foodMeal, makeId('e')));
    if (!keepFood()) return;
    // Stay here: a meal is often more than one food.
    $('food-servings').value = '1';
    $('food-picker-message').textContent = freshMessage($('food-picker-message').textContent, item.name + ' added.');
  }
});

$('food-done').addEventListener('click', () => {
  $('food-message').textContent = '';
  renderFoodDay();
  showFoodView('food-day-view');
  focusMealButton(foodMeal, 'add');
});

// ---------- The label form ----------

// One number box per nutrient, made from the list in logic.js.
$('food-form-nutrients').replaceChildren(...NUTRIENTS.map((nutrient) => el('label', { class: 'field small-field' }, [
  el('span', {}, nutrient.name + (nutrient.id === 'kcal' ? '' : ' (' + nutrient.unit + ')')),
  el('input', { name: nutrient.id, type: 'text', inputmode: 'decimal', autocomplete: 'off' }),
])));

function openFoodForm(item) {
  editedFood = item;
  const form = $('food-form');
  form.reset();
  $('food-form-title').textContent = item ? 'Edit food' : 'New food';
  $('food-form-message').textContent = '';
  $('food-form-delete').hidden = !item;
  $('food-form-confirm').hidden = true;
  if (item) {
    form.elements.name.value = item.name;
    form.elements.portion.value = item.portion;
    Object.entries(item.nutrients).forEach(([id, value]) => { if (form.elements[id]) form.elements[id].value = value; });
  } else {
    form.elements.name.value = $('food-search').value.trim(); // you searched, it wasn't there
  }
  showFoodView('food-form');
  form.elements.name.focus();
}
$('food-new').addEventListener('click', () => openFoodForm(null));

function closeFoodForm(message) {
  renderPicker();
  showFoodView('food-picker');
  $('food-picker-message').textContent = message;
  $('food-search').focus();
}
$('food-form-cancel').addEventListener('click', () => closeFoodForm(''));

$('food-form').addEventListener('submit', (event) => {
  event.preventDefault(); // a form normally reloads the page
  const result = readFoodForm(Object.fromEntries(new FormData(event.target)));
  if (!result.food) {
    $('food-form-message').textContent = result.message;
    markInvalid(event.target.elements[result.field], $('food-form-message'));
    return;
  }
  if (editedFood) Object.assign(editedFood, result.food); // keeps its id and its star
  else food.foods.push({ id: makeId('f'), favourite: false, ...result.food });
  $('food-search').value = result.food.name; // so it's right there to tap
  closeFoodForm('Saved. Tap it to add it.');
  keepFood(); // last, so "could not save" isn't overwritten by "Saved"
});

$('food-form-delete').addEventListener('click', () => {
  $('food-form-confirm').hidden = false;
  $('food-delete-keep').focus();
});
$('food-delete-keep').addEventListener('click', () => {
  $('food-form-confirm').hidden = true;
  $('food-form-delete').focus();
});
$('food-delete-yes').addEventListener('click', () => {
  food.foods = food.foods.filter((item) => item !== editedFood);
  $('food-search').value = '';
  closeFoodForm(editedFood.name + ' deleted.');
  keepFood();
});

// ---------- Backup ----------

// Adds the food part of a backup file. Same rule as the workouts: what's
// already here wins. Returns how many items were new.
function importFood(incoming) {
  const foods = mergeById(food.foods, incoming.foods);
  const entries = mergeById(food.entries, incoming.entries);
  food.foods = foods.list;
  food.entries = entries.list;
  keepFood();
  renderFoodDay();
  return foods.added + entries.added;
}

renderFoodDay();
