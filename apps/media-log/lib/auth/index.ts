// The one place that decides WHICH auth backend the app uses.
// Pages and components call `getAuthService()` and never import mock.ts or
// supabase.ts themselves.

import { lazyService, once } from "../lazy";
import { createMockAuthService, getDemoStorage } from "./mock";
import type { AuthMode, AuthService } from "./types";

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
      // When the wifi comes back, try the download again right away, so the
      // app notices who's signed in without waiting for a click.
      const hasWindow = typeof window !== "undefined";
      const retry = () => {
        loadSupabaseAuth().catch(() => {});
      };
      const stopOnlineRetry = () => {
        if (hasWindow) window.removeEventListener("online", retry);
      };
      if (hasWindow) window.addEventListener("online", retry);
      // Bug hunt (Dec 2026): before, a failed download (offline) meant the
      // listener was never attached, so a later sign-in went unnoticed.
      // whenLoaded waits for the FIRST successful download, even a later one
      // (the "online" retry above, or any auth method the user calls).
      const cancelWait = loadSupabaseAuth.whenLoaded((real) => {
        stopOnlineRetry();
        if (!stopped) stop = real.onAuthChange(listener);
      });
      return () => {
        stopped = true;
        cancelWait();
        stopOnlineRetry();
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
    // build or the first render), or when the browser blocks it, getDemoStorage
    // falls back to a throwaway in-memory store (see pickStorage in mock.ts).
    service = createMockAuthService(getDemoStorage());
  }
  return service;
}
