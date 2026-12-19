// cloud.js: the phone line to Supabase.
// Only storage.js calls this file. app.js never talks to the internet itself.
//
// We don't use the official supabase-js library: this app has no npm and no
// build step, and the few calls we need are plain web requests (fetch) to
// Supabase's two services:
//   /auth/v1/...  accounts: sign up, log in, refresh, log out
//   /rest/v1/...  the database tables
//
// makeCloud gets "fetch" passed in instead of using the global one. That way
// tests.js can hand it a fake fetch and check every request without internet.

// Only real Supabase project addresses, and only https. This also matches the
// Content-Security-Policy in index.html, which only allows *.supabase.co.
function isCloudConfig(config) {
  return Boolean(
    config &&
    typeof config.url === 'string' &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(config.url) &&
    typeof config.anonKey === 'string' &&
    config.anonKey.length > 20
  );
}

// Checked before sending, so obvious typos get a message right away.
// isNew: creating an account (needs the longer password).
function credentialsProblem(email, password, isNew) {
  const field = credentialsProblemField(email, password, isNew);
  if (field === 'email') return 'Type a real email address, like name@example.com.';
  const pass = String(password || '');
  if (field === 'password') {
    if (isNew && pass.length < 8) return 'Pick a password with at least 8 characters.';
    if (pass.length === 0) return 'Type your password.';
    return 'That password is too long (72 characters max).';
  }
  return null;
}

// Which box the problem above is in: 'email', 'password' or null (both fine).
// app.js uses it to mark that box and put the cursor in it.
function credentialsProblemField(email, password, isNew) {
  const cleanEmail = String(email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) return 'email';
  const pass = String(password || '');
  if ((isNew && pass.length < 8) || pass.length === 0 || pass.length > 72) return 'password';
  return null;
}

// Supabase answers errors in a few shapes. This turns them into one calm
// sentence. We never show the raw server text: it can be confusing, and on
// a login form "this email exists" would tell strangers who has an account.
function friendlyCloudError(status, data) {
  const code = data && (data.error_code || data.code || data.error);
  if (status === 429) return 'Too many tries in a row. Wait a minute, then try again.';
  if (code === 'invalid_credentials' || code === 'invalid_grant') return 'Wrong email or password.';
  if (code === 'email_not_confirmed') return 'Check your email and click the confirmation link first.';
  if (code === 'weak_password') return 'Supabase says that password is too weak. Try a longer one.';
  if (code === 'user_already_exists' || code === 'email_exists') return 'Could not create that account. If it is yours, log in instead.';
  if (code === 'signup_disabled') return 'New accounts are turned off right now.';
  // The community table's own refusals (see its migration).
  if (data && typeof data.message === 'string' && data.message.startsWith('Too many shared routines')) {
    return 'You already share 50 routines. Unshare one to share another.';
  }
  if (data && typeof data.message === 'string' && data.message.startsWith('Too many comments')) {
    return 'That is a lot of comments in a few minutes. Take a short break, then try again.';
  }
  if (data && typeof data.message === 'string' && data.message.startsWith('Too many reports')) {
    return 'You sent a lot of reports today. Thank you: an admin will look at them.';
  }
  if (code === '23514') return 'The server refused that: something is too long, or the name has an @ in it.';
  if (status === 401 || status === 403) return 'Your login ran out. Please log in again.';
  return 'Something went wrong online (code ' + status + '). Your data is still on this device.';
}

// What we keep about a login. The access token is a short-lived pass (about
// an hour) sent with every request. The refresh token gets a new pass when it
// runs out, so you don't have to type your password every hour.
function sessionFromAuth(data, nowMs) {
  if (!data || typeof data.access_token !== 'string' || typeof data.refresh_token !== 'string') return null;
  if (!data.user || typeof data.user.id !== 'string') return null;
  const seconds = Number(data.expires_in) > 0 ? Number(data.expires_in) : 3600;
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: nowMs + seconds * 1000,
    user: { id: data.user.id, email: String(data.user.email || '') },
  };
}

function isValidSession(session) {
  return Boolean(
    session &&
    typeof session.accessToken === 'string' &&
    typeof session.refreshToken === 'string' &&
    Number.isFinite(session.expiresAt) &&
    session.user &&
    typeof session.user.id === 'string' &&
    /^[0-9a-f-]{36}$/i.test(session.user.id)
  );
}

// Refresh a minute early so a request never leaves with a pass that runs
// out on the way.
function sessionNeedsRefresh(session, nowMs) {
  return session.expiresAt - nowMs < 60 * 1000;
}

function makeCloud(config, fetchFn, nowFn) {
  const ready = isCloudConfig(config);
  // /\/+$/ = one or more "/" at the very end. Removing them means base + '/rest/...'
  // never becomes "...co//rest/...".
  const base = ready ? config.url.replace(/\/+$/, '') : '';
  const now = nowFn || Date.now;

  // One request. Always answers { ok, data } or { ok: false, status, message },
  // never throws, so the app can't crash because the wifi dropped.
  async function call(path, options) {
    if (!ready) return { ok: false, status: 0, message: 'Online accounts are not set up.' };
    const opts = options || {};
    const headers = {
      apikey: config.anonKey,
      // Logged in: our own pass. Logged out: the public anon key.
      Authorization: 'Bearer ' + (opts.token || config.anonKey),
      'Content-Type': 'application/json',
    };
    if (opts.prefer) headers.Prefer = opts.prefer;
    let response;
    try {
      response = await fetchFn(base + path, {
        method: opts.method || 'GET',
        headers,
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      });
    } catch (error) {
      return { ok: false, status: 0, offline: true, message: 'No connection right now. Your data is still on this device.' };
    }
    let data = null;
    try {
      // Read as text first: with "return=minimal" Supabase answers with an EMPTY
      // body, and response.json() would throw on empty text.
      const text = await response.text();
      data = text ? JSON.parse(text) : null;
    } catch (error) {
      data = null;
    }
    if (!response.ok) return { ok: false, status: response.status, message: friendlyCloudError(response.status, data) };
    return { ok: true, status: response.status, data };
  }

  async function signIn(email, password) {
    const result = await call('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email: String(email).trim(), password: String(password) },
    });
    if (!result.ok) return result;
    const session = sessionFromAuth(result.data, now());
    return session ? { ok: true, session } : { ok: false, status: 0, message: 'Supabase sent back something odd. Try again.' };
  }

  // If "Confirm email" is on in Supabase, sign up gives no session yet: the
  // person must click the link in their email, then log in.
  async function signUp(email, password) {
    const result = await call('/auth/v1/signup', {
      method: 'POST',
      body: { email: String(email).trim(), password: String(password) },
    });
    if (!result.ok) return result;
    const session = sessionFromAuth(result.data, now());
    return session ? { ok: true, session } : { ok: true, session: null, needsConfirm: true };
  }

  async function refresh(refreshToken) {
    const result = await call('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
    if (!result.ok) return result;
    const session = sessionFromAuth(result.data, now());
    return session ? { ok: true, session } : { ok: false, status: 401, message: 'Your login ran out. Please log in again.' };
  }

  // Tells Supabase to cancel the refresh token, so a copy of it is useless.
  async function signOut(accessToken) {
    return call('/auth/v1/logout', { method: 'POST', token: accessToken });
  }

  // Deletes your login and, through "on delete cascade", all your rows. It's
  // a database function (an "RPC") because a normal user can't touch the
  // login table: see the delete_my_account migration.
  async function deleteAccount(accessToken) {
    return call('/rest/v1/rpc/delete_my_account', { method: 'POST', token: accessToken, body: {} });
  }

  // ---------- Tables ----------
  // Each row is { user_id, id, data }: data is the whole routine or workout
  // as JSON. The /rest/v1/ address is PostgREST, which turns web requests
  // into SQL. Row Level Security still runs on every one of them.

  const TABLES = ['workout_routines', 'workout_logs'];
  const PAGE = 500; // Supabase sends at most 1000 rows per answer, so we ask page by page

  async function listRows(table, token) {
    if (!TABLES.includes(table)) return { ok: false, status: 0, message: 'Unknown table.' };
    const rows = [];
    // No stop condition in the for(...) on purpose: the loop ends at the
    // "return" below, as soon as a page comes back with fewer than PAGE rows.
    for (let offset = 0; ; offset += PAGE) {
      const result = await call('/rest/v1/' + table + '?select=id,data&order=id.asc&limit=' + PAGE + '&offset=' + offset, { token });
      if (!result.ok) return result;
      const page = Array.isArray(result.data) ? result.data : [];
      rows.push(...page);
      if (page.length < PAGE) return { ok: true, rows };
    }
  }

  // "Upsert" = insert, or update if that (user_id, id) already exists.
  async function upsertRows(table, userId, items, token) {
    if (!TABLES.includes(table)) return { ok: false, status: 0, message: 'Unknown table.' };
    if (items.length === 0) return { ok: true };
    // In the Prefer header below, merge-duplicates makes this an upsert (update
    // the row if it exists); return=minimal asks Supabase not to send rows back.
    return call('/rest/v1/' + table + '?on_conflict=user_id,id', {
      method: 'POST',
      token,
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: items.map((item) => ({ user_id: userId, id: item.id, data: item })),
    });
  }

  // Deletes by id, 100 at a time so the web address never gets too long.
  // Ids were checked with isSyncableId, so they're safe to put in the address.
  async function deleteRows(table, ids, token) {
    if (!TABLES.includes(table)) return { ok: false, status: 0, message: 'Unknown table.' };
    for (let start = 0; start < ids.length; start += 100) {
      const chunk = ids.slice(start, start + 100).map(encodeURIComponent).join(',');
      const result = await call('/rest/v1/' + table + '?id=in.(' + chunk + ')', { method: 'DELETE', token, prefer: 'return=minimal' });
      if (!result.ok) return result;
    }
    return { ok: true };
  }

  // ---------- Community ----------
  // One table, community_routines. Every logged-in account can read it; Row
  // Level Security only lets you change your own.

  const POST_COLUMNS = 'id,user_id,source_id,title,description,author_name,routine,created_at,vote_count,comment_count,forked_from,fork_count,hidden';
  const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));

  // 50 posts, "top" (most upvoted first) or "new" (newest first).
  // filter: { forksOf: id } = only the forks of one post,
  // { id } = just that one post. Ids are checked before going in the address.
  async function listPosts(token, sort, filter) {
    const order = sort === 'new' ? 'created_at.desc' : 'vote_count.desc,created_at.desc';
    let where = '';
    if (filter && filter.forksOf !== undefined) {
      if (!isUuid(filter.forksOf)) return { ok: false, status: 0, message: 'Unknown post.' };
      // PostgREST writes filters in the address: "column=eq.value" means
      // WHERE column = value, and "id=in.(a,b)" means WHERE id IN (a, b).
      where = '&forked_from=eq.' + filter.forksOf;
    } else if (filter && Array.isArray(filter.ids)) {
      // The posts a list of reports is about.
      const ids = filter.ids.filter(isUuid);
      if (ids.length === 0) return { ok: true, rows: [] };
      where = '&id=in.(' + ids.join(',') + ')';
    } else if (filter && filter.id !== undefined) {
      if (!isUuid(filter.id)) return { ok: false, status: 0, message: 'Unknown post.' };
      where = '&id=eq.' + filter.id;
    }
    const result = await call('/rest/v1/community_routines?select=' + POST_COLUMNS + where + '&order=' + order + '&limit=50', { token });
    if (!result.ok) return result;
    return { ok: true, rows: Array.isArray(result.data) ? result.data : [] };
  }

  // Just the titles of some posts: for "Forked from X" when X isn't on screen.
  async function listTitles(postIds, token) {
    const ids = postIds.filter(isUuid);
    if (ids.length === 0) return { ok: true, rows: [] };
    const result = await call('/rest/v1/community_routines?select=id,title&id=in.(' + ids.join(',') + ')', { token });
    if (!result.ok) return result;
    return { ok: true, rows: Array.isArray(result.data) ? result.data : [] };
  }

  // Which of these posts YOU upvoted. Row Level Security only ever returns
  // your own votes, so we just ask for the posts on screen.
  async function listMyVotes(postIds, token) {
    const ids = postIds.filter(isUuid);
    if (ids.length === 0) return { ok: true, postIds: [] };
    const result = await call('/rest/v1/community_votes?select=post_id&post_id=in.(' + ids.join(',') + ')', { token });
    if (!result.ok) return result;
    const rows = Array.isArray(result.data) ? result.data : [];
    return { ok: true, postIds: rows.map((row) => row && row.post_id).filter(isUuid) };
  }

  // Only post_id is sent: the database fills in who voted from the login.
  async function vote(postId, token) {
    if (!isUuid(postId)) return { ok: false, status: 0, message: 'Unknown post.' };
    const result = await call('/rest/v1/community_votes', { method: 'POST', token, prefer: 'return=minimal', body: { post_id: postId } });
    // 409 = "already there": you had already upvoted (maybe on another device). Fine.
    if (!result.ok && result.status === 409) return { ok: true };
    return result;
  }

  async function unvote(postId, token) {
    if (!isUuid(postId)) return { ok: false, status: 0, message: 'Unknown post.' };
    return call('/rest/v1/community_votes?post_id=eq.' + postId, { method: 'DELETE', token, prefer: 'return=minimal' });
  }

  // ---------- Comments ----------
  const COMMENT_COLUMNS = 'id,post_id,user_id,author_name,body,created_at,hidden';

  // A post's comments, oldest first (it reads like a conversation).
  async function listComments(postId, token) {
    if (!isUuid(postId)) return { ok: false, status: 0, message: 'Unknown post.' };
    const result = await call('/rest/v1/community_comments?select=' + COMMENT_COLUMNS + '&post_id=eq.' + postId + '&order=created_at.asc&limit=200', { token });
    if (!result.ok) return result;
    return { ok: true, rows: Array.isArray(result.data) ? result.data : [] };
  }

  // Only these 3 fields are allowed by the database; the rest comes from
  // the login and the clock.
  async function addComment(postId, author, body, token) {
    if (!isUuid(postId)) return { ok: false, status: 0, message: 'Unknown post.' };
    return call('/rest/v1/community_comments', {
      method: 'POST',
      token,
      prefer: 'return=minimal',
      body: { post_id: postId, author_name: author, body },
    });
  }

  async function deleteComment(commentId, token) {
    if (!isUuid(commentId)) return { ok: false, status: 0, message: 'Unknown comment.' };
    return call('/rest/v1/community_comments?id=eq.' + commentId, { method: 'DELETE', token, prefer: 'return=minimal' });
  }

  // ---------- Membership, reports, admins ----------

  // Are you in the community (did you confirm 18+)? RLS only shows your own row.
  async function membership(token) {
    const result = await call('/rest/v1/community_members?select=user_id', { token });
    if (!result.ok) return result;
    return { ok: true, member: Array.isArray(result.data) && result.data.length > 0 };
  }

  async function join(userId, token) {
    const result = await call('/rest/v1/community_members', { method: 'POST', token, prefer: 'return=minimal', body: { user_id: userId } });
    if (!result.ok && result.status === 409) return { ok: true }; // already a member
    return result;
  }

  // "rpc" = call a database function by name (see the moderation migration).
  async function rpc(name, args, token) {
    return call('/rest/v1/rpc/' + name, { method: 'POST', token, body: args });
  }

  async function isAdmin(token) {
    const result = await rpc('community_is_admin', {}, token);
    return { ok: result.ok, admin: result.ok && result.data === true };
  }

  // target = { postId } or { commentId }. reason: one of REPORT_REASONS.
  async function report(target, reason, note, token) {
    const body = { reason, note };
    if (target && isUuid(target.postId)) body.post_id = target.postId;
    else if (target && isUuid(target.commentId)) body.comment_id = target.commentId;
    else return { ok: false, status: 0, message: 'Unknown post.' };
    const result = await call('/rest/v1/community_reports', { method: 'POST', token, prefer: 'return=minimal', body });
    if (!result.ok && result.status === 409) return { ok: true, already: true };
    return result;
  }

  // Admins only (RLS gives everyone else just their own reports).
  async function listReports(token) {
    const result = await call('/rest/v1/community_reports?select=id,post_id,comment_id,reason,note,created_at&order=created_at.desc&limit=100', { token });
    if (!result.ok) return result;
    return { ok: true, rows: Array.isArray(result.data) ? result.data : [] };
  }

  async function listCommentsById(commentIds, token) {
    const ids = commentIds.filter(isUuid);
    if (ids.length === 0) return { ok: true, rows: [] };
    const result = await call('/rest/v1/community_comments?select=' + COMMENT_COLUMNS + '&id=in.(' + ids.join(',') + ')', { token });
    if (!result.ok) return result;
    return { ok: true, rows: Array.isArray(result.data) ? result.data : [] };
  }

  async function dismissReport(reportId, token) {
    if (!isUuid(reportId)) return { ok: false, status: 0, message: 'Unknown report.' };
    return call('/rest/v1/community_reports?id=eq.' + reportId, { method: 'DELETE', token, prefer: 'return=minimal' });
  }

  // kind: 'post' or 'comment'. The database checks you're an admin.
  async function setHidden(kind, id, hide, token) {
    if (!isUuid(id)) return { ok: false, status: 0, message: 'Unknown post.' };
    const name = kind === 'comment' ? 'community_set_comment_hidden' : 'community_set_post_hidden';
    return rpc(name, { target: id, hide: hide === true }, token);
  }

  // Share, or update what you shared: "on_conflict=user_id,source_id" means
  // the same routine shared twice updates the post instead of copying it.
  async function publishPost(userId, post, token) {
    return call('/rest/v1/community_routines?on_conflict=user_id,source_id', {
      method: 'POST',
      token,
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: [{
        user_id: userId,
        source_id: post.sourceId,
        title: post.title,
        description: post.description,
        author_name: post.author,
        routine: post.routine,
        forked_from: post.forkedFrom || null, // the post this one came from
      }],
    });
  }

  // The id goes in the web address, so it must look exactly like a uuid.
  async function deletePost(postId, token) {
    if (!isUuid(postId)) return { ok: false, status: 0, message: 'Unknown post.' };
    return call('/rest/v1/community_routines?id=eq.' + postId, { method: 'DELETE', token, prefer: 'return=minimal' });
  }

  return { ready, signIn, signUp, refresh, signOut, deleteAccount, listRows, upsertRows, deleteRows, listPosts, listTitles, listMyVotes, vote, unvote, publishPost, deletePost, listComments, addComment, deleteComment, membership, join, isAdmin, report, listReports, listCommentsById, dismissReport, setHidden };
}

if (typeof module !== 'undefined') {
  module.exports = {
    credentialsProblemField,
    isCloudConfig,
    credentialsProblem,
    friendlyCloudError,
    sessionFromAuth,
    isValidSession,
    sessionNeedsRefresh,
    makeCloud,
  };
}
