// A FAKE auth backend that keeps everything in the browser's localStorage.
// It's used when no Supabase keys are set, so you can try sign up, username
// and profile pages with zero setup.
//
// Limits (on purpose, it's only for local testing):
// - Data lives in ONE browser. Another browser or device sees nothing.
// - Passwords are stored as plain text in localStorage. That is fine for a
//   throwaway demo on your own computer and NEVER okay in a real app.
//   Real apps (and our Supabase mode) never store passwords themselves.

import type { AuthService, AuthUser, NewProfile, Profile, SignUpResult } from "./types";
import { normalizeUsername, validateCredentials, validateDisplayName, validateUsername } from "./validation";

/** The two methods we need from localStorage. Tests pass a simple in-memory version. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

export type MockUser = AuthUser & { password: string };

// Everything the mock "database" holds, saved as one JSON string.
// Exported so the demo people seed (lib/demo/seed.ts) can add accounts to it.
export type MockDatabase = {
  users: MockUser[];
  profiles: Profile[];
  currentUserId: string | null; // who is signed in right now (the "session")
};

export const MOCK_STORAGE_KEY = "media-log:mock-db";

const emptyDatabase = (): MockDatabase => ({ users: [], profiles: [], currentUserId: null });

/** What we show when the browser refuses to save because its storage is full. */
export const STORAGE_FULL_MESSAGE =
  "This browser's storage is full, so this wasn't saved. Demo mode keeps everything in this browser (about 5 MB). " +
  "Download your log from Settings, then delete some old logs, or connect Supabase to keep more.";

/**
 * Saves one value, and turns the browser's "storage is full" error into a
 * message a person can act on. Browsers cap localStorage at about 5 MB per
 * site; past that, setItem throws a DOMException whose name says why
 * ("QuotaExceededError", or "NS_ERROR_DOM_QUOTA_REACHED" in older Firefox).
 * Any other error is thrown again unchanged. Nothing is half-saved: setItem
 * either writes the whole value or nothing.
 */
export function saveOrExplain(storage: KeyValueStorage, key: string, value: string) {
  try {
    storage.setItem(key, value);
  } catch (err) {
    const name = err instanceof Error || err instanceof DOMException ? err.name : "";
    if (name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED") throw new Error(STORAGE_FULL_MESSAGE);
    throw err;
  }
}

/** An in-memory stand-in for localStorage (used in tests and on the server). */
export function createMemoryStorage(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

/**
 * The objects in one saved part: [] when the part isn't a list ({} or 5 from a
 * hand edit), and null, numbers or text inside the list are skipped.
 * Without this, a null user made sign-in throw, and in the media store
 * `follows: {}` made every call that reads follows throw. Shared by both demo stores and the seed.
 */
export function recordsIn<T>(part: T[] | undefined): T[] {
  return Array.isArray(part) ? part.filter((entry) => typeof entry === "object" && entry !== null) : [];
}

export function createMockAuthService(
  storage: KeyValueStorage,
  // How new ids are made. Tests can pass a predictable one.
  makeId: () => string = () => crypto.randomUUID(),
): AuthService {
  const listeners = new Set<(user: AuthUser | null) => void>();

  // Read the whole database from storage (or start empty).
  function load(): MockDatabase {
    const raw = storage.getItem(MOCK_STORAGE_KEY);
    if (!raw) return emptyDatabase();
    try {
      // JSON.parse("null") or an older save can parse fine and still not be
      // a database, so each part is checked and anything odd becomes empty.
      // (Without this, one bad save crashed every call and the app stayed on "Loading".)
      const parsed = JSON.parse(raw) as Partial<MockDatabase> | null;
      return {
        users: recordsIn(parsed?.users),
        profiles: recordsIn(parsed?.profiles),
        currentUserId: typeof parsed?.currentUserId === "string" ? parsed.currentUserId : null,
      };
    } catch {
      // Corrupted data (e.g. edited by hand): start over instead of crashing.
      return emptyDatabase();
    }
  }

  function save(db: MockDatabase) {
    saveOrExplain(storage, MOCK_STORAGE_KEY, JSON.stringify(db));
  }

  // Strip the password before handing a user to the rest of the app.
  function publicUser(user: MockUser): AuthUser {
    return { id: user.id, email: user.email };
  }

  function currentUser(db: MockDatabase): AuthUser | null {
    const user = db.users.find((u) => u.id === db.currentUserId);
    return user ? publicUser(user) : null;
  }

  function notify(user: AuthUser | null) {
    listeners.forEach((listener) => listener(user));
  }

  return {
    mode: "mock",

    async getCurrentUser() {
      return currentUser(load());
    },

    async signUp(email, password): Promise<SignUpResult> {
      const problem = validateCredentials(email, password);
      if (problem) throw new Error(problem);

      const db = load();
      const cleanEmail = email.trim().toLowerCase();
      if (db.users.some((u) => u.email === cleanEmail)) {
        throw new Error("An account with this email already exists. Try logging in.");
      }

      const user: MockUser = { id: makeId(), email: cleanEmail, password };
      db.users.push(user);
      db.currentUserId = user.id; // signing up also signs you in
      save(db);

      const signedIn = publicUser(user);
      notify(signedIn);
      return { user: signedIn, needsEmailConfirmation: false };
    },

    async signIn(email, password) {
      const db = load();
      const cleanEmail = email.trim().toLowerCase();
      const user = db.users.find((u) => u.email === cleanEmail && u.password === password);
      // Same message for "no such email" and "wrong password", like real apps,
      // so nobody can find out which emails have accounts.
      if (!user) throw new Error("Wrong email or password.");

      db.currentUserId = user.id;
      save(db);
      const signedIn = publicUser(user);
      notify(signedIn);
      return signedIn;
    },

    async signInWithGoogle() {
      throw new Error("Google login needs a Supabase project. See README.md.");
    },

    async signOut() {
      const db = load();
      db.currentUserId = null;
      save(db);
      notify(null);
    },

    onAuthChange(listener) {
      listeners.add(listener);
      // Logged in as someone else in another tab? The browser tells this tab with a
      // "storage" event. Without it, this tab kept greeting one person and saving as the other.
      const fromOtherTab = (event: StorageEvent) => {
        if (event.key !== MOCK_STORAGE_KEY) return;
        const db = load();
        const user = db.users.find((u) => u.id === db.currentUserId);
        listener(user ? { id: user.id, email: user.email } : null);
      };
      if (typeof window !== "undefined") window.addEventListener("storage", fromOtherTab);
      return () => {
        listeners.delete(listener);
        if (typeof window !== "undefined") window.removeEventListener("storage", fromOtherTab);
      };
    },

    async getProfileByUsername(username) {
      const wanted = normalizeUsername(username);
      return load().profiles.find((p) => p.username === wanted) ?? null;
    },

    async getProfileForUser(userId) {
      return load().profiles.find((p) => p.id === userId) ?? null;
    },

    async listProfiles(limit = 20) {
      // New profiles are pushed at the end, so reversing puts the newest first.
      return [...load().profiles].reverse().slice(0, limit);
    },

    async createProfile(input: NewProfile) {
      const db = load();
      const user = currentUser(db);
      // Mirrors the database rule (RLS): you can only create YOUR OWN profile.
      if (!user) throw new Error("You need to be logged in to pick a username.");

      const username = validateUsername(input.username);
      if (!username.ok) throw new Error(username.error);
      const displayName = validateDisplayName(input.displayName ?? "");
      if (!displayName.ok) throw new Error(displayName.error);

      if (db.profiles.some((p) => p.id === user.id)) {
        throw new Error("You already have a profile.");
      }
      if (db.profiles.some((p) => p.username === username.value)) {
        throw new Error("That username is taken. Try another one.");
      }

      const profile: Profile = {
        id: user.id,
        username: username.value,
        display_name: displayName.value || null, // "" becomes null
        avatar_url: null,
        bio: null,
        is_private: false,
      };
      db.profiles.push(profile);
      save(db);
      return profile;
    },

    async setProfilePrivate(isPrivate) {
      const db = load();
      const user = currentUser(db);
      if (!user) throw new Error("You need to be logged in to change this.");
      const profile = db.profiles.find((p) => p.id === user.id);
      if (!profile) throw new Error("Pick a username first.");
      profile.is_private = isPrivate;
      save(db);
      return profile;
    },

    async deleteAccount() {
      const db = load();
      const user = currentUser(db);
      if (!user) throw new Error("You need to be logged in to delete your account.");
      // Like "on delete cascade" in Supabase: your logs, lists, follows and likes
      // go too, so they stop counting in other people's averages and follower counts.
      // import() (not a top-of-file import) keeps the demo media store out of
      // every page's first download (see the speed pass in LEARNING.md).
      const media = await import("../media/mock");
      media.saveMockMediaDatabase(storage, media.forgetUser(media.loadMockMediaDatabase(storage), user.id));
      db.users = db.users.filter((u) => u.id !== user.id);
      db.profiles = db.profiles.filter((p) => p.id !== user.id);
      db.currentUserId = null;
      save(db);
      notify(null);
    },
  };
}

/**
 * The storage the demo uses: the browser's localStorage when it works, else an
 * in-memory one (data then lasts until the tab closes, but the app runs).
 * Why a function that GETS it: with cookies blocked, merely reading
 * `window.localStorage` throws, so that read must happen inside the try.
 * We also try one getItem, because some browsers only throw on use.
 */
export function pickStorage(getBrowserStorage: () => KeyValueStorage | undefined): KeyValueStorage {
  try {
    const storage = getBrowserStorage();
    if (storage) {
      storage.getItem(MOCK_STORAGE_KEY);
      return storage;
    }
  } catch {
    // blocked: use memory below
  }
  return createMemoryStorage();
}

// One shared choice for the whole demo (logins, logs, the demo people seed),
// so they all read and write the SAME place even when it's the memory fallback.
let demoStorage: KeyValueStorage | null = null;

/** The demo's storage, chosen once. On the server (no window) it's in memory. */
export function getDemoStorage(): KeyValueStorage {
  if (!demoStorage) demoStorage = pickStorage(() => (typeof window === "undefined" ? undefined : window.localStorage));
  return demoStorage;
}
