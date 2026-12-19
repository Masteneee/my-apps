// The one place that decides WHICH login backend runs.

import { getSupabaseClient } from "../supabase/client";
import { browserStorage, createMockAuthService } from "./mock";
import { createSupabaseAuthService } from "./supabase";
import type { AuthMode, AuthService } from "./types";

// For the few components that touch localStorage themselves (safe when blocked).
export { browserStorage };
export type { AuthMode, AuthService, AuthUser } from "./types";

/** Real Supabase only if BOTH values are filled in, otherwise the demo. */
export function pickAuthMode(url: string | undefined, anonKey: string | undefined): AuthMode {
  return url?.trim() && anonKey?.trim() ? "supabase" : "mock";
}

// Written out in full: Next.js only copies NEXT_PUBLIC_ values into the
// browser code when it sees this exact text.
export const authMode: AuthMode = pickAuthMode(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

let service: AuthService | null = null;

export function getAuthService(): AuthService {
  if (service) return service;
  service =
    authMode === "supabase"
      ? createSupabaseAuthService(getSupabaseClient())
      : createMockAuthService(browserStorage());
  return service;
}
