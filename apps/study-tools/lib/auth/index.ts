// The one place that decides WHICH login backend runs.

import { lazyService, once } from "../lazy";
import { browserStorage, createMockAuthService } from "./mock";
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

// Speed pass (Dec 2026): the Supabase code (and the 50 KB Supabase library) is
// loaded with import() only in Supabase mode, the first time it's needed.
// Demo mode never downloads it. See lib/lazy.ts.
const loadSupabaseAuth = once(async (): Promise<AuthService> => {
  const [{ getSupabaseClient }, { createSupabaseAuthService }] = await Promise.all([
    import("../supabase/client"),
    import("./supabase"),
  ]);
  return createSupabaseAuthService(getSupabaseClient());
});

function createLazySupabaseAuthService(): AuthService {
  return lazyService(loadSupabaseAuth, {
    mode: "supabase",
    // Must give back "stop listening" right away, before Supabase has loaded.
    onAuthChange(listener) {
      let stop: (() => void) | null = null;
      let stopped = false;
      loadSupabaseAuth().then((real) => {
        if (!stopped) stop = real.onAuthChange(listener);
      })
        // If the download fails (offline), there's nothing to listen to yet:
        // swallow the error here instead of an "unhandled rejection" in the
        // console. The next call to any auth method tries the download again.
        .catch(() => {});
      return () => {
        stopped = true;
        stop?.();
      };
    },
  });
}

export function getAuthService(): AuthService {
  if (service) return service;
  service =
    authMode === "supabase"
      ? createLazySupabaseAuthService()
      : createMockAuthService(browserStorage());
  return service;
}
