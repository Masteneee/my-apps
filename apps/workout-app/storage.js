// storage.js: the ONLY file that reads or writes saved data.
// It uses localStorage: a small notebook the browser keeps for this site.
// It only stores text, so we turn data into text with JSON.stringify and
// back with JSON.parse. When you're logged in, routines and workouts are ALSO
// copied to the online database (see "Sync" below), but app.js still just
// calls loadRoutines() / saveRoutines() like before.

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

// Logged out, routines and workouts live under the normal keys ("this
// device"). Logged in, they live under keys with your user id in them: a
// copy of your account's data. So two accounts on one computer, or your
// account and your logged-out data, never mix.
function dataKey(name) {
  const session = loadSession();
  return session ? 'workout-app.v1.u.' + session.user.id + '.' + name : KEYS[name];
}

function loadRoutines() {
  return loadList(dataKey('routines'), isValidRoutine);
}

function saveRoutines(routines) {
  const saved = saveValue(dataKey('routines'), routines);
  schedulePush();
  return saved;
}

function loadWorkouts() {
  return loadList(dataKey('workouts'), isValidWorkout);
}

function saveWorkouts(workouts) {
  const saved = saveValue(dataKey('workouts'), workouts);
  schedulePush();
  return saved;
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

// False on a browser where you never chose a setting (or that blocks storage).
function hasSettings() {
  try {
    return localStorage.getItem(KEYS.settings) !== null;
  } catch (error) {
    return false;
  }
}

function saveSettings(settings) {
  return saveValue(KEYS.settings, settings);
}

// "Three things to start" was hidden on this device.
const FIRST_STEPS_KEY = 'workout-app.v1.first-steps-hidden';

function loadFirstStepsHidden() {
  try {
    return JSON.parse(localStorage.getItem(FIRST_STEPS_KEY)) === true;
  } catch (error) {
    return false; // private mode can block localStorage: just show the card
  }
}

function saveFirstStepsHidden() {
  return saveValue(FIRST_STEPS_KEY, true); // saveValue turns it into the text "true"
}

// Goal lifts, per exercise, in kg: { 'bench-press': 100 }.
// Kept on this device only, like the first-steps flag.
const GOALS_KEY = 'workout-app.v1.goals';

function loadGoals() {
  try {
    const goals = JSON.parse(localStorage.getItem(GOALS_KEY));
    if (!goals || typeof goals !== 'object' || Array.isArray(goals)) return {};
    // Keep only sensible numbers, in case the saved text was changed by hand.
    const clean = {};
    Object.keys(goals).forEach((id) => {
      if (typeof goals[id] === 'number' && goals[id] > 0 && goals[id] <= 1000) clean[id] = goals[id];
    });
    return clean;
  } catch (error) {
    return {};
  }
}

function saveGoals(goals) {
  return saveValue(GOALS_KEY, goals);
}

// The food diary: { foods, entries, recipes }. On this device only, even when you're
// logged in: syncing it would need a new database table.
const FOOD_KEY = 'workout-app.v1.food';

function loadFood() {
  try {
    return cleanFoodData(JSON.parse(localStorage.getItem(FOOD_KEY)));
  } catch (error) {
    return cleanFoodData(null);
  }
}

// Calls listener('food'), listener('workouts')... when ANOTHER tab of the app
// saved that data. Browsers send "storage" events only to the other tabs,
// never to the one that saved. Without this, each tab keeps its old copy and
// the last one to save erases what the other one added.
function onOtherTab(listener) {
  window.addEventListener('storage', (event) => {
    const names = {
      [FOOD_KEY]: 'food',
      [KEYS.active]: 'active',
      [KEYS.settings]: 'settings',
      [dataKey('routines')]: 'routines',
      [dataKey('workouts')]: 'workouts',
    };
    if (names[event.key]) listener(names[event.key]);
  });
}

function saveFood(food) {
  return saveValue(FOOD_KEY, { foods: food.foods, entries: food.entries, recipes: food.recipes });
}

// ---------- Account ----------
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

// With config.js empty, an old saved login is ignored: accounts are off.
function loadSession() {
  if (!cloud) return null;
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

// Before logging out we try to send the last changes. If that fails
// (offline), we don't log out unless you insist with force: true, and then
// your account's copy stays on this device so it can sync at the next login.
async function logOut(force) {
  const session = loadSession();
  if (!session) return { ok: true };
  const pushed = await pushChanges();
  if (!pushed.ok && !force) return { ok: false, message: pushed.message };
  clearSession();
  if (pushed.ok) forgetAccountCopy(session.user.id); // nothing would be lost, so tidy up
  if (cloud) await cloud.signOut(session.accessToken);
  return { ok: true };
}

// Deletes the account for good, then forgets it on this device. If the
// request fails, nothing is deleted and you stay logged in to try again.
// Data kept while logged OUT isn't part of the account, so it stays.
async function deleteAccount() {
  const session = await freshSession();
  if (!session) return { ok: false, message: 'Your login ran out. Log in again, then try again.' };
  const result = await cloud.deleteAccount(session.accessToken);
  if (!result.ok) return result;
  clearTimeout(pushTimer); // a change waiting to be sent has nowhere to go now
  clearSession();
  forgetAccountCopy(session.user.id, true);
  return { ok: true };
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

// ---------- Sync ----------
// "Local first": the page always reads and writes localStorage, which is
// instant and works offline. In the background we copy changes to the
// database. A "snapshot" remembers what the database already has, so we
// only send what changed (see diffById in logic.js).

const SYNC_TABLES = { routines: 'workout_routines', workouts: 'workout_logs' };
const syncListeners = [];
let pushTimer = null;
let pushing = null;     // the push in progress (a Promise), or null
let pushAgain = false;  // something changed during a push: go again after

// app.js passes a function here to show "Saving..." / "Saved".
function onSyncChange(listener) {
  syncListeners.push(listener);
}

function tellSync(status, message) {
  syncListeners.forEach((listener) => listener(status, message || ''));
}

function loadSnapshot(name) {
  try {
    const data = JSON.parse(localStorage.getItem(dataKey('synced-' + name)));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch (error) {
    return {};
  }
}

// Wait a moment before pushing: typing 3 sets in a row sends one request,
// not three.
function schedulePush() {
  if (!cloud || !loadSession()) return;
  clearTimeout(pushTimer);
  // "Debounce": every new change cancels the waiting timer (clearTimeout just
  // above) and starts it again, so the push happens once you've stopped
  // changing things for 0.8 s.
  pushTimer = setTimeout(pushChanges, 800);
}

async function pushChanges() {
  if (!cloud || !loadSession()) return { ok: true };
  // Only one push runs at a time. A call that arrives during a push doesn't
  // start a second one (two could send things in the wrong order): it sets
  // pushAgain and waits for the running push. When that push ends, we go once
  // more, so the change made in the meantime is sent too.
  if (pushing) {
    pushAgain = true;
    return pushing;
  }
  pushing = pushOnce();
  let result = await pushing;
  pushing = null;
  if (pushAgain && result.ok) {
    pushAgain = false;
    result = await pushChanges();
  }
  return result;
}

async function pushOnce() {
  const session = await freshSession();
  if (!session) {
    const message = 'Not saved online yet: no connection or your login ran out.';
    tellSync('error', message);
    return { ok: false, message };
  }
  tellSync('saving');
  for (const name of Object.keys(SYNC_TABLES)) {
    const list = name === 'routines' ? loadRoutines() : loadWorkouts();
    const snapshot = loadSnapshot(name);
    const diff = diffById(snapshot, list);
    if (diff.upserts.length === 0 && diff.deleteIds.length === 0) continue;
    const upserted = await cloud.upsertRows(SYNC_TABLES[name], session.user.id, diff.upserts, session.accessToken);
    if (!upserted.ok) return pushFailed(upserted);
    const deleted = await cloud.deleteRows(SYNC_TABLES[name], diff.deleteIds, session.accessToken);
    if (!deleted.ok) return pushFailed(deleted);
    // Only now does the database match the list, so only now update the snapshot.
    saveValue(dataKey('synced-' + name), snapshotOf(list));
  }
  tellSync('saved');
  return { ok: true };
}

function pushFailed(result) {
  tellSync('error', result.message);
  return { ok: false, message: result.message };
}

// Gets the account's data from the database into this device's copy.
// Pending changes go up FIRST, so a pull can never erase what you just did.
async function pullFromCloud() {
  if (!cloud || !loadSession()) return { ok: false, message: '' };
  const pushed = await pushChanges();
  if (!pushed.ok) return pushed;
  const session = await freshSession();
  if (!session) return { ok: false, message: 'Your login ran out. Please log in again.' };
  tellSync('saving');
  let changedMeanwhile = false;
  for (const name of Object.keys(SYNC_TABLES)) {
    const result = await cloud.listRows(SYNC_TABLES[name], session.accessToken);
    if (!result.ok) return pushFailed(result);
    const isValid = name === 'routines' ? isValidRoutine : isValidWorkout;
    // Trust nothing: skip rows that don't look like our data.
    const list = result.rows
      .map((row) => row.data)
      .filter((item) => isValid(item) && isSyncableId(item.id));
    // Anything saved on this device WHILE we waited for the server isn't in
    // its list yet. Keep it on top instead of erasing it (withPendingChanges
    // in logic.js), and remember to send it.
    const pending = diffById(loadSnapshot(name), loadList(dataKey(name), isValid));
    if (pending.upserts.length > 0 || pending.deleteIds.length > 0) changedMeanwhile = true;
    saveValue(dataKey(name), withPendingChanges(list, pending));
    saveValue(dataKey('synced-' + name), snapshotOf(list)); // what the server really has
  }
  if (changedMeanwhile) schedulePush();
  tellSync('saved');
  return { ok: true };
}

// ---------- Upload this device's data, once ----------

function deviceData() {
  return {
    routines: loadList(KEYS.routines, isValidRoutine),
    workouts: loadList(KEYS.workouts, isValidWorkout),
  };
}

// What logged-out data the account doesn't have yet, or null if we already
// asked about it on this device (we only ask once).
function uploadOffer() {
  const session = loadSession();
  if (!session) return null;
  try {
    if (localStorage.getItem(dataKey('upload-offered'))) return null;
  } catch (error) {
    return null;
  }
  const device = deviceData();
  const routines = itemsToUpload(device.routines, loadRoutines());
  const workouts = itemsToUpload(device.workouts, loadWorkouts());
  if (routines.length + workouts.length === 0) return null;
  return { routines, workouts };
}

// yes: copy them into the account (mergeById never overwrites). Either way,
// remember that we asked. The logged-out copy stays on this device.
function answerUploadOffer(yes) {
  const offer = uploadOffer();
  saveValue(dataKey('upload-offered'), true);
  if (!yes || !offer) return { routines: 0, workouts: 0 };
  const routines = mergeById(loadRoutines(), offer.routines);
  const workouts = mergeById(loadWorkouts(), offer.workouts);
  saveRoutines(routines.list);
  saveWorkouts(workouts.list);
  return { routines: routines.added, workouts: workouts.added };
}

// After a normal log out, remove the account's copy from this device (it's
// safe in the database), so the next person on this computer can't see it.
// everything: also forget "upload-offered" (used when the account is deleted).
function forgetAccountCopy(userId, everything) {
  const prefix = 'workout-app.v1.u.' + userId + '.';
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix) && (everything || !key.endsWith('upload-offered')))
      .forEach((key) => localStorage.removeItem(key));
  } catch (error) {
    console.warn('Could not tidy up after log out', error);
  }
}

// ---------- Community ----------
// Shared routines live only online (they're other people's), so nothing here
// is kept in localStorage except the nickname you used last time.

const PUBLISH_NAME_KEY = 'workout-app.v1.publish-name';

function loadPublishName() {
  try {
    const name = JSON.parse(localStorage.getItem(PUBLISH_NAME_KEY)); // saveValue stores JSON
    return typeof name === 'string' ? name.slice(0, COMMUNITY.authorLength) : '';
  } catch (error) {
    return '';
  }
}

function savePublishName(name) {
  return saveValue(PUBLISH_NAME_KEY, name);
}

// The posts, cleaned (bad ones dropped), each marked if you upvoted it and
// with the title of the post it was forked from, plus who you are so the page
// can mark yours. Logged out: a message instead.
// sort: 'top' or 'new'. filter: see listPosts in cloud.js.
async function loadCommunity(sort, filter) {
  if (!cloud) return { ok: false, message: 'Sharing needs online accounts, which are not switched on in this copy of the app.' };
  const session = await freshSession();
  if (!session) return { ok: false, message: 'Log in (Log tab, Account card) to see routines other people shared, and to share yours.' };
  // The community is members-only (18+ confirmed). Not a member yet: the
  // page shows the "join" card instead of posts.
  const membership = await cloud.membership(session.accessToken);
  if (!membership.ok) return membership;
  if (!membership.member) return { ok: true, me: session.user.id, member: false, admin: false, posts: [] };
  const adminCheck = await cloud.isAdmin(session.accessToken);
  const result = await cloud.listPosts(session.accessToken, sort === 'new' ? 'new' : 'top', filter || null);
  if (!result.ok) return result;
  const posts = result.rows.map(cleanPost).filter(Boolean);
  // These two extra requests only decorate the list. If they fail, the posts
  // still show, just without your upvotes highlighted or the "forked from".
  const mine = await cloud.listMyVotes(posts.map((post) => post.id), session.accessToken);
  const voted = new Set(mine.ok ? mine.postIds : []);
  const titles = {};
  posts.forEach((post) => { titles[post.id] = post.title; });
  const missing = [...new Set(posts.map((post) => post.forkedFrom).filter((id) => id && !(id in titles)))];
  const found = await cloud.listTitles(missing, session.accessToken);
  if (found.ok) {
    found.rows.forEach((row) => {
      if (row && typeof row.title === 'string' && row.title.trim()) titles[row.id] = row.title.trim().slice(0, COMMUNITY.titleLength);
    });
  }
  return {
    ok: true,
    me: session.user.id,
    member: true,
    admin: adminCheck.admin,
    posts: posts.map((post) => ({
      ...post,
      voted: voted.has(post.id),
      parent: post.forkedFrom && titles[post.forkedFrom] ? { id: post.forkedFrom, title: titles[post.forkedFrom] } : null,
    })),
  };
}

// on = true to upvote, false to take it back.
async function setVote(postId, on) {
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  return on ? cloud.vote(postId, session.accessToken) : cloud.unvote(postId, session.accessToken);
}

// form = { title, description, author }. Checked again here, so nothing
// unchecked can leave this file even if app.js forgets.
async function shareRoutine(routine, form) {
  const problem = publishProblem(form);
  if (problem) return { ok: false, message: problem };
  if (!isValidRoutine(routine) || !isSyncableId(routine.id)) return { ok: false, message: 'That routine looks broken. Edit and save it first.' };
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  const author = String(form.author).trim();
  const result = await cloud.publishPost(session.user.id, {
    sourceId: routine.id,
    title: String(form.title).trim(),
    description: String(form.description || '').trim(),
    author,
    routine: publicRoutine(routine),
    forkedFrom: lineageOf(routine),
  }, session.accessToken);
  if (result.ok) savePublishName(author);
  return result;
}

async function unshareRoutine(postId) {
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  return cloud.deletePost(postId, session.accessToken);
}

// ---------- Comments ----------

async function loadComments(postId) {
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  const result = await cloud.listComments(postId, session.accessToken);
  if (!result.ok) return result;
  return { ok: true, comments: result.rows.map(cleanComment).filter(Boolean) };
}

// form = { body, author }. Checked here too, like shareRoutine.
async function postComment(postId, form) {
  const problem = commentProblem(form);
  if (problem) return { ok: false, message: problem };
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  const author = String(form.author).trim();
  const result = await cloud.addComment(postId, author, String(form.body).trim(), session.accessToken);
  if (result.ok) savePublishName(author);
  return result;
}

async function removeComment(commentId) {
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  return cloud.deleteComment(commentId, session.accessToken);
}

// ---------- Moderation ----------

async function joinCommunity() {
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  return cloud.join(session.user.id, session.accessToken);
}

// target = { postId } or { commentId }; form = { reason, note }.
async function sendReport(target, form) {
  const problem = reportProblem(form);
  if (problem) return { ok: false, message: problem };
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  return cloud.report(target, form.reason, String(form.note || '').trim(), session.accessToken);
}

// For admins: each report with what it's about (the post's title or the
// comment's words), so you can decide without hunting for it.
async function loadReports() {
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  const result = await cloud.listReports(session.accessToken);
  if (!result.ok) return result;
  const reports = result.rows.map(cleanReport).filter(Boolean);
  const postIds = reports.filter((r) => r.kind === 'post').map((r) => r.targetId);
  const commentIds = reports.filter((r) => r.kind === 'comment').map((r) => r.targetId);
  const posts = await cloud.listPosts(session.accessToken, 'new', { ids: postIds });
  const comments = await cloud.listCommentsById(commentIds, session.accessToken);
  const about = {};
  if (posts.ok) posts.rows.map(cleanPost).filter(Boolean).forEach((p) => { about[p.id] = { text: p.title, author: p.author, hidden: p.hidden }; });
  if (comments.ok) comments.rows.map(cleanComment).filter(Boolean).forEach((c) => { about[c.id] = { text: c.body, author: c.author, hidden: c.hidden }; });
  return {
    ok: true,
    // A report whose post or comment is gone (deleted) is dropped: nothing to do.
    reports: reports.filter((r) => about[r.targetId]).map((r) => ({ ...r, about: about[r.targetId] })),
  };
}

async function hideThing(kind, id, hide) {
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  return cloud.setHidden(kind, id, hide, session.accessToken);
}

async function dismissOneReport(reportId) {
  const session = cloud ? await freshSession() : null;
  if (!session) return { ok: false, message: 'Log in first (Log tab, Account card).' };
  return cloud.dismissReport(reportId, session.accessToken);
}
