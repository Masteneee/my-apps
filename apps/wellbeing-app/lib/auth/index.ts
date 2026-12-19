// The one place that decides WHICH auth backend the app uses.
// Pages and components call `getAuthService()` and never import mock.ts or
// supabase.ts themselves.

import { lazyService, once } from "../lazy";
import { browserStorage, createMockAuthService } from "./mock";
import type { AuthMode, AuthService } from "./types";

// For the few components that touch localStorage themselves (safe when blocked).
export { browserStorage };
export type { AuthMode, AuthService, AuthUser, NewProfile, Profile } from "./types";

/** Real Supabase only if BOTH values are filled in, otherwise the mock. */
export function pickAuthMode(url: string | undefined, anonKey: string | undefined): AuthMode {
  return url?.trim() && anonKey?.trim() ? "supabase" : "mock";
}

// Next.js copies NEXT_PUBLIC_ variables into the browser code at build time.
// It only does that for the exact text `process.env.NEXT_PUBLIC_...`, so we
// must write them out in full like this (not process.env[someName]).
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const authMode: AuthMode = pickAuthMode(SUPABASE_URL, SUPABASE_ANON_KEY);

// We create the service once and reuse it (a "singleton"). Making a new
// Supabase client on every render would be slow and lose listeners.
let service: AuthService | null = null;

// Speed pass (Dec 2026): the Supabase code (and the 50 KB Supabase library) is
// loaded with import() only in Supabase mode, the first time it's needed.
// Demo mode never downloads it. See lib/lazy.ts. (public/sw.js saves this
// extra file for offline use too: see "lazy chunks" there.)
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

  if (authMode === "supabase") {
    service = createLazySupabaseAuthService();
  } else {
    // localStorage only exists in the browser. On the server (during the
    // build or the first render), or when the browser blocks it, we fall
    // back to an in-memory store (see browserStorage in ./mock.ts).
    service = createMockAuthService(browserStorage());
  }
  return service;
}
