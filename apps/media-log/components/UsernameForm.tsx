"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getAuthService } from "@/lib/auth";
import { suggestUsername, USERNAME_MAX, validateUsername } from "@/lib/auth/validation";
import { useAuth } from "./AuthProvider";

export function UsernameForm({ email }: { email: string }) {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  // The function form of useState runs only once, on the first render.
  const [username, setUsername] = useState(() => suggestUsername(email));
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Checked on every keystroke, so the user sees problems before submitting.
  const check = validateUsername(username);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!check.ok) return;
    setError(null);
    setBusy(true);
    try {
      const profile = await getAuthService().createProfile({ username, displayName });
      await refreshProfile(); // so the nav bar shows "My profile" right away
      router.push(`/u/${profile.username}`);
    } catch (err) {
      // e.g. "That username is taken" (only the backend can know that)
      setError(err instanceof Error ? err.message : "Could not save your username.");
      setBusy(false);
      document.getElementById("username")?.focus(); // straight back to the box to fix
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-line bg-card p-6">
      <div>
        <label htmlFor="username" className="block text-sm font-medium text-ink">
          Username
        </label>
        <div className="mt-1 flex items-center rounded-md border border-line-strong bg-page focus-within:border-accent">
          <span className="pl-3 text-muted">@</span>
          <input
            id="username"
            required
            maxLength={USERNAME_MAX}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            // The help line turns into the problem when there is one; a server
            // error ("taken") is about this box too.
            aria-describedby={error ? "username-help username-error" : "username-help"}
            aria-invalid={!check.ok || !!error || undefined}
            className="w-full bg-transparent px-1 py-2 outline-none"
          />
        </div>
        <p id="username-help" className={`mt-1 text-xs ${check.ok ? "text-muted" : "text-warn"}`}>
          {check.ok ? `Your profile will be at /u/${check.value}` : check.error}
        </p>
      </div>

      <div>
        <label htmlFor="display-name" className="block text-sm font-medium text-ink">
          Display name <span className="text-muted">(optional)</span>
        </label>
        <input
          id="display-name"
          maxLength={50}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="How your name appears on your profile"
          className="mt-1 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none placeholder:text-muted focus:border-accent"
        />
      </div>

      {error && (
        <p id="username-error" role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!check.ok}
        aria-disabled={busy}
        className="w-full rounded-md bg-accent px-4 py-2.5 font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-60 aria-disabled:opacity-60"
      >
        {busy ? "Saving..." : "Save and see my profile"}
      </button>
    </form>
  );
}
