// storage.js: the ONLY file that reads or writes saved data.
// For now that's localStorage: a small box of text the browser keeps for this
// page on this device. It can be missing, full, or blocked (some private
// windows), so every read and write is wrapped in try/catch and the app keeps
// working without it.

const STORAGE_KEY = 'quadrille.v1';

// Returns the saved grid and settings, cleaned, or null if there's nothing usable.
function loadSaved() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!raw) return null;
    const grid = cleanGrid(raw.grid);
    if (!grid) return null;
    return {
      grid: grid,
      direction: raw.direction === 'down' ? 'down' : 'across',
      showNumbers: raw.showNumbers !== false, // on unless it was turned off
      mirror: raw.mirror === true, // off unless it was turned on
      clues: cleanClues(raw.clues),
    };
  } catch (error) {
    return null; // broken JSON or storage blocked: start fresh
  }
}

// Saves the grid and settings. Returns false if the browser refused.
function save(state) {
  try {
    const data = { grid: state.grid, direction: state.direction, showNumbers: state.showNumbers, mirror: state.mirror, clues: state.clues };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    return false;
  }
}

// "My grids": the grids saved by name, in their own key so the grid you're
// working on is never mixed up with them.
const SHELF_KEY = 'quadrille.shelf.v1';

function loadShelf() {
  try {
    return cleanShelf(JSON.parse(localStorage.getItem(SHELF_KEY)));
  } catch (error) {
    return [];
  }
}

// Returns false if the browser refused (storage full or blocked).
function saveShelf(shelf) {
  try {
    localStorage.setItem(SHELF_KEY, JSON.stringify(shelf));
    return true;
  } catch (error) {
    return false;
  }
}
