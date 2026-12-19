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
    auth.getCurrentUser().then(set);
    const stop = auth.onAuthChange(set);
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
