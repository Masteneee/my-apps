// food.js: the Food tab. Same rules as app.js (which loads first, so its
// helpers $, el, announce... are ready to use here): it reads and saves through
// storage.js and does its maths through logic.js.

const food = loadFood();      // { foods, entries, recipes }
let foodDay = todayString();  // the day on screen
let foodMeal = 'breakfast';   // the meal the picker adds to
let showWeek = false;         // the top card: this day, or the week's average
let editedFood = null;        // the food open in the form, or null for a new one
let namingRecipe = null;      // the meal whose "Save as recipe" box is open, or null
let deletingRecipe = null;    // the id of the recipe that shows "Delete it?", or null

const PORTIONS_HELP = 'Portions should be a number like 1 or 0.5 (up to ' + FOOD_LIMITS.maxServings + ').';

// True if it saved. Otherwise says so, where you can see it.
function keepFood() {
  if (saveFood(food)) return true;
  $('food-message').textContent = SAVE_FAILED;
  $('food-picker-message').textContent = SAVE_FAILED;
  return false;
}

// Adds lines to the diary. If the browser can't save them they come back out:
// a line on screen that isn't saved would be gone at the next visit.
function addEntries(lines) {
  food.entries.push(...lines);
  if (keepFood()) return true;
  food.entries = food.entries.filter((entry) => !lines.includes(entry));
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
  const week = weekAverage(food.entries, foodDay);
  const totals = showWeek ? week.totals : nutrientTotals(entriesOn(foodDay));
  $('food-show-day').setAttribute('aria-pressed', String(!showWeek));
  $('food-show-week').setAttribute('aria-pressed', String(showWeek));
  $('food-week-note').hidden = !showWeek;
  $('food-week-note').textContent = week.days === 0
    ? 'Nothing logged in these 7 days.'
    : 'Average day, from ' + plural(week.days, 'day') + ' logged in the last 7.';
  $('food-kcal').textContent = nutrientText(totals.kcal, '').trim();
  $('food-totals').replaceChildren(...NUTRIENTS.filter((nutrient) => nutrient.guide).map((nutrient) => {
    const total = totals[nutrient.id];
    const guide = guideFor(nutrient, state.settings);
    const fill = el('span', { class: 'muscle-fill' });
    fill.style.width = guidePercent(total.amount, guide) + '%';
    return el('li', {}, [
      el('span', {}, nutrient.name),
      el('span', { class: 'muscle-bar', 'aria-hidden': 'true' }, fill), // the text says the same thing
      el('span', { class: 'muscle-count' }, nutrientText(total, 'of ' + guide + ' ' + nutrient.unit)),
    ]);
  }));
  $('food-missing').hidden = NUTRIENTS.every((nutrient) => totals[nutrient.id].missing === 0);
}

$('food-show-day').addEventListener('click', () => { showWeek = false; renderFoodTotals(); });
$('food-show-week').addEventListener('click', () => { showWeek = true; renderFoodTotals(); });

// One line of a meal: "Greek yogurt", "× 3/4 cup" with its number in a box you
// can change, and a remove button.
function entryRow(entry) {
  return el('li', { class: 'food-row', 'data-id': entry.id }, [
    el('div', {}, [
      el('strong', {}, entry.name),
      el('p', { class: 'muted small' }, entry.portion),
    ]),
    el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', name: 'servings', value: entry.servings, 'aria-label': entry.name + ', portions' }),
    el('button', { type: 'button', class: 'quiet', 'data-action': 'remove', 'aria-label': 'Remove ' + entry.name }, '✕'),
  ]);
}

function renderFoodDay() {
  // A number still being typed: leave its box first, so it's saved before the
  // box is thrown away.
  const active = document.activeElement;
  const focus = rememberFocus($('food-meals')); // what has the keyboard focus, to put it back after
  if (active && active.name === 'servings') active.blur();
  const today = todayString();
  $('food-date').textContent = friendlyDate(foodDay, today);
  $('food-next').disabled = foodDay >= today; // no diary for tomorrow
  renderFoodTotals();
  // Same for a recipe name: keep the text, put it back after.
  const typedName = $('recipe-name') ? $('recipe-name').value : '';
  $('food-meals').replaceChildren(...MEALS.map((meal) => {
    const entries = entriesOn(foodDay, meal.id);
    const previous = previousMeal(food.entries, foodDay, meal.id);
    // Only for an empty meal, so a second tap can't log everything twice.
    const canCopy = entries.length === 0 && previous.length > 0;
    return el('section', { class: 'card', 'data-meal': meal.id }, [
      el('h2', {}, meal.name),
      el('ul', { class: 'stack' }, entries.map(entryRow)),
      namingRecipe === meal.id ? recipeForm() : el('div', { class: 'button-row' }, [
        el('button', { type: 'button', class: 'secondary', 'data-action': 'add', 'aria-label': 'Add food to ' + meal.name }, 'Add food'),
        canCopy ? el('button', { type: 'button', class: 'quiet', 'data-action': 'copy' }, 'Same as ' + dayInSentence(previous[0].date, today)) : null,
        entries.length > 1 ? el('button', { type: 'button', class: 'quiet', 'data-action': 'name-recipe' }, 'Save as recipe') : null,
      ]),
    ]);
  }));
  if ($('recipe-name')) $('recipe-name').value = typedName;
  restoreFocus($('food-meals'), focus);
}

// "Same as yesterday", but "Same as Dec 30": only the words lose their capital.
function dayInSentence(date, today) {
  const text = friendlyDate(date, today);
  return text === 'Yesterday' || text === 'Today' ? text.toLowerCase() : text;
}

function recipeForm() {
  return el('form', { class: 'confirm', novalidate: true }, [
    el('label', { class: 'field' }, [
      el('span', {}, 'Recipe name'),
      el('input', { id: 'recipe-name', name: 'recipe-name', type: 'text', maxlength: FOOD_LIMITS.nameLength, autocomplete: 'off', 'aria-required': 'true' }),
    ]),
    el('p', { id: 'recipe-message', class: 'form-message', role: 'status' }),
    el('div', { class: 'button-row' }, [
      el('button', { type: 'submit', class: 'primary' }, 'Save'),
      el('button', { type: 'button', class: 'secondary', 'data-action': 'cancel-recipe' }, 'Cancel'),
    ]),
  ]);
}

// The meals are redrawn after each change, so find the new button by its meal.
function focusMealButton(mealId, action) {
  const button = $('food-meals').querySelector(attributeSelector([['data-meal', mealId]]) + ' ' + attributeSelector([['data-action', action]]));
  if (button) button.focus();
}

function goToFoodDay(date) {
  foodDay = date;
  namingRecipe = null;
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
  // Also with the picker open (a page left open overnight), or breakfast would
  // land on yesterday. Not while you name a recipe: its foods are on that day.
  if (foodDay === oldToday && !namingRecipe) foodDay = todayString();
  renderFoodDay();
  renderPickerTitle();
}

$('food-meals').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const mealId = button.closest('[data-meal]').dataset.meal;
  const action = button.dataset.action;
  if (action === 'add') openPicker(mealId);
  if (action === 'copy') {
    const lines = copyToMeal(previousMeal(food.entries, foodDay, mealId), 1, foodDay, mealId, () => makeId('e'));
    $('food-message').textContent = '';
    const saved = addEntries(lines);
    renderFoodDay();
    if (saved) announce('Copied ' + plural(lines.length, 'food') + '.');
    focusMealButton(mealId, 'add');
  }
  if (action === 'name-recipe') {
    namingRecipe = mealId;
    renderFoodDay();
    $('recipe-name').focus();
  }
  if (action === 'cancel-recipe') closeRecipeForm();
  if (action === 'remove') {
    const id = button.closest('[data-id]').dataset.id;
    const removed = food.entries.find((entry) => entry.id === id);
    food.entries = food.entries.filter((entry) => entry.id !== id);
    $('food-message').textContent = '';
    keepFood();
    if (namingRecipe === mealId) namingRecipe = null; // the group you were naming just changed
    renderFoodDay();
    announce('Removed ' + removed.name + '.');
    focusMealButton(mealId, 'add');
  }
});

// "I had two, not one": change the number in the line itself.
$('food-meals').addEventListener('change', (event) => {
  if (event.target.name !== 'servings') return;
  const entry = food.entries.find((e) => e.id === event.target.closest('[data-id]').dataset.id);
  if (!entry) return; // removed in another tab
  const servings = parseAmount(event.target.value);
  if (!isServings(servings)) {
    event.target.value = entry.servings; // back to the last good number
    $('food-message').textContent = freshMessage($('food-message').textContent, PORTIONS_HELP);
    event.target.focus();
    return;
  }
  entry.servings = servings;
  $('food-message').textContent = '';
  keepFood();
  renderFoodTotals(); // only the card on top: redrawing the meals could swallow the tap that left this box
});

function closeRecipeForm() {
  const mealId = namingRecipe;
  namingRecipe = null;
  renderFoodDay();
  focusMealButton(mealId, 'name-recipe');
}

$('food-meals').addEventListener('submit', (event) => {
  event.preventDefault();
  const items = recipeItems(entriesOn(foodDay, namingRecipe));
  if (items.length === 0) return closeRecipeForm(); // emptied from another tab
  const name = cutText($('recipe-name').value.trim(), FOOD_LIMITS.nameLength);
  if (!name) {
    $('recipe-message').textContent = 'Give the recipe a name.';
    markInvalid($('recipe-name'), $('recipe-message'));
    return;
  }
  food.recipes.push({ id: makeId('m'), name, items });
  closeRecipeForm();
  $('food-message').textContent = '"' + name + '" saved. Find it under Add food.';
  keepFood();
});

// ---------- The picker ----------

function openPicker(mealId) {
  foodMeal = mealId;
  namingRecipe = null;
  deletingRecipe = null;
  renderPickerTitle();
  $('food-servings').value = '1';
  $('food-search').value = '';
  $('food-picker-message').textContent = '';
  renderPicker();
  showFoodView('food-picker');
  $(food.foods.length + food.recipes.length ? 'food-search' : 'food-new').focus();
}

// "Lunch", or "Lunch · Yesterday" so you always see which day you're filling in.
function renderPickerTitle() {
  const day = friendlyDate(foodDay, todayString());
  $('food-picker-title').textContent = MEALS.find((meal) => meal.id === foodMeal).name + (day === 'Today' ? '' : ' · ' + day);
}

// "3/4 cup · 120 kcal · 9 g protein": enough to recognise a food.
function foodLine(item) {
  const parts = [item.portion];
  if ('kcal' in item.nutrients) parts.push(item.nutrients.kcal + ' kcal');
  if ('protein' in item.nutrients) parts.push(item.nutrients.protein + ' g protein');
  return parts.join(' · ');
}

// A recipe in the picker: tap to add all its foods, or Delete (asks first).
function recipeRow(recipe) {
  const deleting = deletingRecipe === recipe.id;
  return el('li', { 'data-id': recipe.id }, deleting ? el('div', { class: 'confirm' }, [
    el('p', {}, 'Delete "' + recipe.name + '"? Your diary keeps what you already logged.'),
    el('div', { class: 'button-row' }, [
      el('button', { type: 'button', class: 'secondary', 'data-action': 'keep' }, 'Keep it'),
      el('button', { type: 'button', class: 'danger', 'data-action': 'confirm-delete' }, 'Delete'),
    ]),
  ]) : el('div', { class: 'food-row' }, [
    el('button', { type: 'button', class: 'result', 'data-action': 'add' }, [
      el('span', {}, recipe.name),
      el('span', { class: 'muted' }, 'Recipe · ' + plural(recipe.items.length, 'food')),
    ]),
    el('button', { type: 'button', class: 'quiet', 'data-action': 'delete', 'aria-label': 'Delete ' + recipe.name }, 'Delete'),
  ]));
}

function renderPicker() {
  const query = $('food-search').value;
  const found = searchFoods(food.foods, food.entries, query);
  // Recipes have a name like foods do, so the same search works on them.
  const recipes = searchFoods(food.recipes, [], query);
  $('food-none').hidden = found.length + recipes.length > 0;
  $('food-recipes').replaceChildren(...recipes.map(recipeRow));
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
  $('food-picker-message').textContent = PORTIONS_HELP;
  markInvalid($('food-servings'), $('food-picker-message'));
  return null;
}

// After adding, stay here: a meal is often more than one food.
function saidAdded(name) {
  $('food-servings').value = '1';
  $('food-picker-message').textContent = freshMessage($('food-picker-message').textContent, name + ' added.');
}

$('food-recipes').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const id = button.closest('[data-id]').dataset.id;
  const recipe = food.recipes.find((r) => r.id === id);
  const action = button.dataset.action;
  if (action === 'add') {
    const servings = readServings();
    if (servings === null) return;
    const lines = copyToMeal(recipe.items, servings, foodDay, foodMeal, () => makeId('e'));
    if (!lines) {
      $('food-picker-message').textContent = 'That many portions doesn\'t work for this recipe. Try a number closer to 1.';
      markInvalid($('food-servings'), $('food-picker-message'));
      return;
    }
    if (addEntries(lines)) saidAdded(recipe.name);
    return;
  }
  deletingRecipe = action === 'delete' ? id : null;
  if (action === 'confirm-delete') {
    food.recipes = food.recipes.filter((r) => r.id !== id);
    $('food-picker-message').textContent = recipe.name + ' deleted.';
    keepFood();
  }
  renderPicker();
  // The button you pressed was redrawn or is gone: land somewhere sensible.
  const row = $('food-recipes').querySelector(attributeSelector([['data-id', id]]));
  if (row) row.querySelector(attributeSelector([['data-action', action === 'delete' ? 'keep' : 'delete']])).focus();
  else $('food-search').focus();
});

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
    if (addEntries([makeEntry(item, servings, foodDay, foodMeal, makeId('e'))])) saidAdded(item.name);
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
  // Look it up again by id: another tab may have reloaded the list since.
  const saved = editedFood && food.foods.find((item) => item.id === editedFood.id);
  if (saved) Object.assign(saved, result.food); // keeps its id and its star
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
  food.foods = food.foods.filter((item) => item.id !== editedFood.id);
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
  const recipes = mergeById(food.recipes, incoming.recipes);
  food.recipes = recipes.list; // app.js saves it, with the rest of the file
  renderFoodDay();
  renderPicker();
  return foods.added + entries.added + recipes.added;
}

// Another tab saved the diary (see onOtherTab in app.js).
function reloadFood() {
  Object.assign(food, loadFood());
  renderFoodDay();
  renderPicker();
}

renderFoodDay();
