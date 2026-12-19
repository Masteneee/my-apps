// The one place that decides WHICH login backend runs.

import { lazyListen, lazyService, once } from "../lazy";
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

// Callbacks waiting for the next successful download (see waitToRetry below).
const afterLoad = new Set<() => void>();

const loadSupabaseAuth = once(async (): Promise<AuthService> => {
  const [{ getSupabaseClient }, { createSupabaseAuthService }] = await Promise.all([
    import("../supabase/client"),
    import("./supabase"),
  ]);
  const real = createSupabaseAuthService(getSupabaseClient());
  // A copy ([...]) because each callback removes itself from the set.
  [...afterLoad].forEach((retry) => retry());
  return real;
});

// After a failed download, try attaching the listener again when EITHER the
// browser says the connection is back ("online" event) OR something else
// (a sign-in click, the check-in page...) downloads the code successfully.
// Returns "unregister", so a stopped listener leaves nothing behind.
function waitToRetry(retry: () => void): () => void {
  afterLoad.add(retry);
  if (typeof window !== "undefined") window.addEventListener("online", retry);
  return () => {
    afterLoad.delete(retry);
    if (typeof window !== "undefined") window.removeEventListener("online", retry);
  };
}

function createLazySupabaseAuthService(): AuthService {
  return lazyService(loadSupabaseAuth, {
    mode: "supabase",
    // Must give back "stop listening" right away, before Supabase has loaded.
    // If the download fails (offline), lazyListen keeps the listener waiting
    // and attaches it on the next successful load (see lib/lazy.ts), so
    // sign-in / sign-out events after that are not lost.
    onAuthChange: (listener) => lazyListen(loadSupabaseAuth, (real) => real.onAuthChange(listener), waitToRetry),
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
