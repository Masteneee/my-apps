"use client";
// Knows who is signed in, for every page (via useAuth()). Adapted from wellbeing-app.

import { createContext, useContext, useEffect, useState } from "react";
import { getAuthService, type AuthUser } from "@/lib/auth";

type AuthState = { status: "loading" | "signed-out" | "signed-in"; user: AuthUser | null };

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading", user: null });

  useEffect(() => {
    const auth = getAuthService();
    let cancelled = false;
    // After the cleanup below runs, `cancelled` is true and late answers are ignored.
    const set = (user: AuthUser | null) => !cancelled && setState({ status: user ? "signed-in" : "signed-out", user });
    let heard = false; // true once the listener has given a real answer
    auth.getCurrentUser().then(set, () => {
      // Bug hunt (Dec 2026): the first call can download a code file, which
      // fails offline. Before, the page stayed on "loading" forever. Now we
      // show "signed out" (you can retry the login), unless the listener
      // already said who you are. The listener retries by itself when the
      // connection returns (lib/lazy.ts, lazyListen) and fixes the state.
      if (!heard) set(null);
    });
    const stop = auth.onAuthChange((user) => {
      heard = true;
      set(user);
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>");
  return value;
}
