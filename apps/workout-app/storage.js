// storage.js: the ONLY file that reads or writes saved data.
// Today that's localStorage: a small notebook the browser keeps for this
// site. It only stores text, so we turn data into text with JSON.stringify
// and back with JSON.parse. In phase 4 this becomes a real database, and
// only this file has to change.

// "v1" in the key lets us change the data shape later without mixing old
// and new data.
const KEYS = {
  routines: 'workout-app.v1.routines',
};

// Reads a list. Broken text, a blocked localStorage (some private modes) or
// a missing key all give an empty list instead of a blank page.
// isValid filters out anything that doesn't look right.
function loadList(key, isValid) {
  try {
    const text = localStorage.getItem(key);
    if (text === null) return [];
    const data = JSON.parse(text);
    return Array.isArray(data) ? data.filter(isValid) : [];
  } catch (error) {
    console.warn('Could not load ' + key, error);
    return [];
  }
}

// Saves any value. Returns false if the browser refused (full or blocked),
// so app.js can show a calm message.
function saveValue(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.warn('Could not save ' + key, error);
    return false;
  }
}

function loadRoutines() {
  return loadList(KEYS.routines, isValidRoutine);
}

function saveRoutines(routines) {
  return saveValue(KEYS.routines, routines);
}
