// storage.js: the ONLY file that reads or writes saved data.
// Today that's localStorage: a small notebook the browser keeps for this
// site. It only stores text, so we turn data into text with JSON.stringify
// and back with JSON.parse. In phase 4 this becomes a real database, and
// only this file has to change.

// "v1" in the key lets us change the data shape later without mixing old
// and new data.
const KEYS = {
  routines: 'workout-app.v1.routines',
  workouts: 'workout-app.v1.workouts',
  active: 'workout-app.v1.active-workout', // the workout in progress, if any
  settings: 'workout-app.v1.settings',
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

function loadWorkouts() {
  return loadList(KEYS.workouts, isValidWorkout);
}

function saveWorkouts(workouts) {
  return saveValue(KEYS.workouts, workouts);
}

// The workout in progress is saved after every change, so closing the tab
// or the phone killing the browser mid-workout loses nothing.
function loadActiveWorkout() {
  try {
    const data = JSON.parse(localStorage.getItem(KEYS.active));
    return isValidWorkout(data) ? data : null;
  } catch (error) {
    return null;
  }
}

function saveActiveWorkout(workout) {
  return saveValue(KEYS.active, workout);
}

function clearActiveWorkout() {
  try {
    localStorage.removeItem(KEYS.active);
  } catch (error) {
    console.warn('Could not clear the active workout', error);
  }
}

function loadSettings() {
  try {
    return cleanSettings(JSON.parse(localStorage.getItem(KEYS.settings)));
  } catch (error) {
    return cleanSettings(null);
  }
}

function saveSettings(settings) {
  return saveValue(KEYS.settings, settings);
}

// ---------- Account (task 4.1) ----------
// The login is saved in localStorage too, so a reload keeps you logged in.
// cloud.js does the talking; this file decides what gets remembered.

const SESSION_KEY = 'workout-app.v1.session';

// null when config.js is empty: then the app stays 100% on this device.
const cloud = (typeof CLOUD_CONFIG !== 'undefined' && isCloudConfig(CLOUD_CONFIG))
  ? makeCloud(CLOUD_CONFIG, (url, options) => fetch(url, options))
  : null;

function cloudIsOn() {
  return cloud !== null;
}

function loadSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY));
    return isValidSession(session) ? session : null;
  } catch (error) {
    return null;
  }
}

function saveSession(session) {
  return saveValue(SESSION_KEY, session);
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (error) {
    console.warn('Could not clear the login', error);
  }
}

async function logIn(email, password) {
  const result = await cloud.signIn(email, password);
  if (result.ok) saveSession(result.session);
  return result;
}

async function signUp(email, password) {
  const result = await cloud.signUp(email, password);
  if (result.ok && result.session) saveSession(result.session);
  return result;
}

async function logOut() {
  const session = loadSession();
  clearSession(); // forget it here first, even if the internet is down
  if (session && cloud) await cloud.signOut(session.accessToken);
}

// A session whose pass is still good, refreshing it if needed.
// Gives null when logged out, or when we can't refresh right now.
async function freshSession() {
  const session = loadSession();
  if (!session || !cloud) return null;
  if (!sessionNeedsRefresh(session, Date.now())) return session;
  const result = await cloud.refresh(session.refreshToken);
  if (result.ok) {
    saveSession(result.session);
    return result.session;
  }
  // Offline: keep the old login and try again later.
  // Refused by Supabase (logged out elsewhere, too old): forget it.
  if (!result.offline) clearSession();
  return null;
}
