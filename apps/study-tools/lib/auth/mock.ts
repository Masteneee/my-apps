// A FAKE login backend that keeps accounts in this browser's localStorage.
// Used when no Supabase keys are set, so the app works with zero setup.
//
// Security note (2026-12-04 check): the other apps' demo mode kept passwords
// as plain text. Here we keep only a SHA-256 "fingerprint" (hash) of the
// password, mixed with a random "salt". Someone reading localStorage sees
// gibberish instead of your password. It's still a demo: a real app lets
// Supabase handle passwords, and the banner says not to use a real one.

import type { AuthService, AuthUser, SignUpResult } from "./types";
import { validateCredentials } from "./validation";

export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

type MockUser = AuthUser & { salt: string; passwordHash: string };
type MockDatabase = { users: MockUser[]; currentUserId: string | null };

export const MOCK_STORAGE_KEY = "study-tools:mock-auth";

/** An in-memory stand-in for localStorage (tests, and the server during the build). */
export function createMemoryStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

/** SHA-256 of salt + password, as hex. crypto.subtle exists in browsers and in Node 20+. */
export async function hashPassword(salt: string, password: string): Promise<string> {
  const bytes = new TextEncoder().encode(salt + ":" + password);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function createMockAuthService(
  storage: KeyValueStorage,
  makeId: () => string = () => crypto.randomUUID(),
): AuthService {
  const listeners = new Set<(user: AuthUser | null) => void>();

  function load(): MockDatabase {
    try {
      const data = JSON.parse(storage.getItem(MOCK_STORAGE_KEY) ?? "null");
      if (data && Array.isArray(data.users)) return data as MockDatabase;
    } catch {
      // broken JSON: start over instead of crashing
    }
    return { users: [], currentUserId: null };
  }
  const save = (db: MockDatabase) => storage.setItem(MOCK_STORAGE_KEY, JSON.stringify(db));
  const publicUser = (u: MockUser): AuthUser => ({ id: u.id, email: u.email });
  const notify = (user: AuthUser | null) => listeners.forEach((listener) => listener(user));

  return {
    mode: "mock",

    async getCurrentUser() {
      const db = load();
      const user = db.users.find((u) => u.id === db.currentUserId);
      return user ? publicUser(user) : null;
    },

    async signUp(email, password): Promise<SignUpResult> {
      const problem = validateCredentials(email, password);
      if (problem) throw new Error(problem);
      const db = load();
      const cleanEmail = email.trim().toLowerCase();
      if (db.users.some((u) => u.email === cleanEmail)) {
        throw new Error("Un compte existe déjà avec ce courriel. Essaie de te connecter.");
      }
      const salt = makeId();
      const user: MockUser = { id: makeId(), email: cleanEmail, salt, passwordHash: await hashPassword(salt, password) };
      db.users.push(user);
      db.currentUserId = user.id;
      save(db);
      notify(publicUser(user));
      return { user: publicUser(user), needsEmailConfirmation: false };
    },

    async signIn(email, password) {
      const db = load();
      const user = db.users.find((u) => u.email === email.trim().toLowerCase());
      // Same message for "unknown email" and "wrong password", so nobody can
      // find out which emails have an account.
      if (!user || (await hashPassword(user.salt, password)) !== user.passwordHash) {
        throw new Error("Courriel ou mot de passe incorrect.");
      }
      db.currentUserId = user.id;
      save(db);
      notify(publicUser(user));
      return publicUser(user);
    },

    async signInWithGoogle() {
      throw new Error("La connexion Google demande un projet Supabase (voir README.md).");
    },

    async signOut() {
      const db = load();
      db.currentUserId = null;
      save(db);
      notify(null);
    },

    async deleteAccount() {
      const db = load();
      const user = db.users.find((u) => u.id === db.currentUserId);
      if (!user) throw new Error("Connecte-toi pour supprimer ton compte.");
      // Demo mode: the login disappears from this browser. The demo courses
      // are removed by the page (AccountView), which knows where they're kept.
      db.users = db.users.filter((u) => u.id !== user.id);
      db.currentUserId = null;
      save(db);
      notify(null);
    },

    onAuthChange(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
