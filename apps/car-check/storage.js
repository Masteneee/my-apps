// storage.js: the ONLY file that touches localStorage.
// Two things are saved: your usual costs (so you don't retype insurance every
// time) and your shortlist of cars.
const COSTS_KEY = 'car-check.v1.costs';
const LIST_KEY = 'car-check.v1.list';

function loadCosts() {
  try {
    const data = JSON.parse(localStorage.getItem(COSTS_KEY));
    return data && typeof data === 'object' ? data : {};
  } catch (error) {
    return {}; // broken text or blocked storage: start fresh
  }
}

function saveCosts(costs) {
  try {
    localStorage.setItem(COSTS_KEY, JSON.stringify(costs));
  } catch (error) {
    console.warn('Could not save costs:', error);
  }
}

function loadList() {
  try {
    const data = JSON.parse(localStorage.getItem(LIST_KEY));
    // isValidSavedCar comes from logic.js, which loads first.
    return Array.isArray(data) ? data.filter(isValidSavedCar) : [];
  } catch (error) {
    return [];
  }
}

function saveList(list) {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(list));
    return true;
  } catch (error) {
    console.warn('Could not save list:', error);
    return false;
  }
}
