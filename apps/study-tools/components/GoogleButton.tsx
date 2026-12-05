"use client";
import { useState } from "react";
import { authMode, getAuthService } from "@/lib/auth";
import { buttonSecondary } from "./ui";

export function GoogleButton() {
  const available = authMode === "supabase"; // only a real Supabase project can talk to Google
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        disabled={!available}
        className={buttonSecondary}
        onClick={() => getAuthService().signInWithGoogle().catch((e: Error) => setError(e.message))}
      >
        Continuer avec Google
      </button>
      {!available && <p className="mt-2 text-xs text-muted">Google s&apos;active quand les clés Supabase sont dans .env.local.</p>}
      {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
