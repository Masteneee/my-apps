// The "contract" every login backend follows. Adapted from apps/wellbeing-app,
// without usernames: study-tools has no social features, so an email is enough.
//
// The rest of the app only talks to `AuthService`, never to Supabase directly.
// That lets a fake (mock) backend run when no Supabase keys exist.

export type AuthUser = { id: string; email: string };

export type SignUpResult = {
  user: AuthUser | null;
  // Supabase can ask "confirm your email first": sign up works, but nobody is
  // signed in until the email link is clicked.
  needsEmailConfirmation: boolean;
};

export type AuthMode = "supabase" | "mock";

export interface AuthService {
  readonly mode: AuthMode;
  getCurrentUser(): Promise<AuthUser | null>;
  signUp(email: string, password: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;
  /** Deletes the login AND every course, deck, card, review and focus session. Can't be undone. */
  deleteAccount(): Promise<void>;
  /** Calls `listener` on every sign in / sign out. Returns a "stop listening" function. */
  onAuthChange(listener: (user: AuthUser | null) => void): () => void;
}
