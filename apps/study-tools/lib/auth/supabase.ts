// The REAL login backend, used when the Supabase keys are in .env.local.
// Adapted from apps/wellbeing-app. Supabase handles passwords, Google login
// and sessions; our tables are protected by Row Level Security (RLS).

import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { AuthService, AuthUser } from "./types";
import { validateCredentials } from "./validation";

/** Turns Supabase's technical errors into French sentences. */
export function friendlySupabaseError(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Courriel ou mot de passe incorrect.";
    case "user_already_exists":
    case "email_exists":
      return "Un compte existe déjà avec ce courriel. Essaie de te connecter.";
    case "email_not_confirmed":
      return "Confirme d'abord ton courriel (regarde ta boîte de réception).";
    case "weak_password":
      return "Ce mot de passe est trop faible. Essaie-en un plus long.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Trop d'essais. Attends une minute et réessaie.";
    case "42501": // RLS said no
      return "Tu ne peux modifier que tes propres données. Reconnecte-toi.";
    case "23514": // a database "check" rule refused the value
      return "La base de données a refusé cette valeur (trop longue ?).";
    default:
      return error.message || "Quelque chose n'a pas marché. Réessaie.";
  }
}

const toAuthUser = (user: User | null | undefined): AuthUser | null =>
  user ? { id: user.id, email: user.email ?? "" } : null;

// Where Supabase sends the browser back after Google or an email link.
// Always our own site: never a page address someone could slip in.
const redirectUrl = () => `${window.location.origin}/`;

export function createSupabaseAuthService(supabase: SupabaseClient): AuthService {
  return {
    mode: "supabase",

    async getCurrentUser() {
      // Fine for deciding what the screen shows. RLS on the server is what
      // really protects the data, because it checks the login token.
      const { data } = await supabase.auth.getSession();
      return toAuthUser(data.session?.user);
    },

    async signUp(email, password) {
      const problem = validateCredentials(email, password);
      if (problem) throw new Error(problem);
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: redirectUrl() },
      });
      if (error) throw new Error(friendlySupabaseError(error));
      return { user: toAuthUser(data.user), needsEmailConfirmation: !data.session };
    },

    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(friendlySupabaseError(error));
      return toAuthUser(data.user)!;
    },

    async signInWithGoogle() {
      const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectUrl() } });
      if (error) throw new Error(friendlySupabaseError(error));
    },

    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) throw new Error(friendlySupabaseError(error));
    },

    async deleteAccount() {
      // rpc() calls a database function: delete_my_account() in the
      // 20261211100000 migration. It can only ever delete the account of
      // whoever calls it. Every study table points at the login with
      // "on delete cascade", so courses, cards, reviews... go with it.
      const { error } = await supabase.rpc("delete_my_account");
      if (error) throw new Error(friendlySupabaseError(error));
      // The account is gone, so the session saved in this browser is useless.
      await supabase.auth.signOut({ scope: "local" });
    },

    onAuthChange(listener) {
      const { data } = supabase.auth.onAuthStateChange((_event, session) => listener(toAuthUser(session?.user)));
      return () => data.subscription.unsubscribe();
    },
  };
}
