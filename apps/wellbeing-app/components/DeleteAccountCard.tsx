"use client";
// "Delete my account" on the profile page, under "Your data".
// The real work happens in the database (delete_my_account() in
// supabase/migrations/20261211000000_delete_my_account.sql). This card makes
// sure nobody presses it by accident: you have to type your username first.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserStorage, getAuthService } from "@/lib/auth";
import { PENDING_SYNC_PREFIX } from "@/lib/checkin/offline";
import { useAuth } from "./AuthProvider";
import { card, input, label } from "./ui";

export function DeleteAccountCard() {
  const router = useRouter();
  const { user, profile } = useAuth();
  // Type your username (or DELETE if you never picked one) to unlock the button.
  const confirmWord = profile?.username ?? "DELETE";
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = typed.trim().toLowerCase() === confirmWord.toLowerCase();

  async function handleDelete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !user) return;
    setBusy(true);
    setError(null);
    try {
      await getAuthService().deleteAccount();
      // Check-ins saved while offline wait in this browser. The account is
      // gone, so they can never be sent: throw them away too.
      // browserStorage(), not window.localStorage: with storage blocked, the
      // latter threw AFTER the account was deleted, and the page said it failed.
      browserStorage().removeItem(PENDING_SYNC_PREFIX + user.id);
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the account. Try again.");
      setBusy(false);
    }
  }

  if (!user) return null;

  return (
    <form onSubmit={handleDelete} className={`${card} border-danger/40`}>
      <h2 className="font-semibold text-danger">Delete my account</h2>
      <p id="delete-warning" className="mt-1 text-sm text-muted">
        This removes your login, profile, habits, check-ins, friends and shared streaks for good. It can&apos;t be
        undone, so download your data above first if you want a copy.
      </p>
      <label htmlFor="confirm-delete" className={`${label} mt-4`}>
        Type <strong>{confirmWord}</strong> to confirm
      </label>
      <input
        id="confirm-delete"
        autoComplete="off"
        // What gets deleted is read with the box, not only shown above it.
        aria-describedby={error ? "delete-warning delete-error" : "delete-warning"}
        autoCapitalize="none"
        spellCheck={false}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        className={input}
      />
      {error && (
        <p id="delete-error" role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!ready || busy}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-danger px-4 text-base font-medium text-page motion-safe:transition hover:opacity-90 disabled:opacity-40"
      >
        {busy ? "Deleting..." : "Delete my account"}
      </button>
    </form>
  );
}
