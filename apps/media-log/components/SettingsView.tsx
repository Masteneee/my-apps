"use client";
// Three settings that matter for safety:
// 1) Private profile: strangers stop seeing your logs and lists.
// 2) Download my log: a CSV copy of everything you logged (lib/export/log-csv.ts).
// 3) Delete my account: removes your login and everything you saved.
// The real protection is in the database (see the migration
// 20261211000000_private_profiles_and_delete.sql). This page only asks for it.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getAuthService } from "@/lib/auth";
import { exportFileName, listsToCsv, logsToCsv } from "@/lib/export/log-csv";
import { getMediaStore } from "@/lib/media";
import { localToday } from "@/lib/media/validation";
import { useAuth } from "./AuthProvider";
import { SkeletonRows } from "./Skeleton";
import { useToast } from "./Toaster";

export function SettingsView() {
  const router = useRouter();
  const { status, user, profile, profileLoading, refreshProfile } = useAuth();

  // Deleting your account signs you out too, and that should end on the home page, not on "Log in".
  const deleted = useRef(false);

  // Signed out? There are no settings to show, so go log in.
  useEffect(() => {
    if (status === "signed-out") router.replace(deleted.current ? "/" : "/login");
  }, [status, router]);

  if (status !== "signed-in" || profileLoading) {
    return <SkeletonRows label="Loading settings" rows={4} />;
  }

  return (
    <div className="mx-auto max-w-lg space-y-8">
      <h1 className="text-2xl font-bold">Settings</h1>
      {profile ? (
        <PrivacySection isPrivate={profile.is_private ?? false} onSaved={refreshProfile} />
      ) : (
        <p className="text-muted">
          <Link href="/onboarding" className="text-accent hover:underline">
            Pick a username
          </Link>{" "}
          first to get a profile.
        </p>
      )}
      {user && <ExportSection userId={user.id} username={profile?.username ?? null} />}
      <DeleteSection
        username={profile?.username ?? null}
        onDelete={() => {
          deleted.current = true;
          if (user) forgetOnThisDevice(user.id);
        }}
      />
    </div>
  );
}

function PrivacySection({ isPrivate, onSaved }: { isPrivate: boolean; onSaved: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (busy) return; // aria-disabled while saving, so the switch keeps keyboard focus
    setBusy(true);
    setError(null);
    try {
      await getAuthService().setProfilePrivate(!isPrivate);
      await onSaved(); // re-read the profile so the switch shows the new value
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Try again.");
    }
    setBusy(false);
  }

  return (
    <section className="rounded-lg border border-line bg-card p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Private profile</h2>
          <p className="mt-1 text-sm text-muted">
            When this is on, only you can see your logs, diary and lists. People can still find your username and follow
            you.
          </p>
        </div>
        {/* role="switch" + aria-checked tells screen readers this is an on/off switch. */}
        <button
          type="button"
          role="switch"
          aria-checked={isPrivate}
          aria-label="Private profile"
          aria-disabled={busy}
          onClick={toggle}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors aria-disabled:opacity-60 ${
            isPrivate ? "bg-accent" : "bg-line-strong"
          }`}
        >
          <span
            className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-page transition-transform ${
              isPrivate ? "translate-x-5" : ""
            }`}
          />
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

// How a download works without a server: the text goes in a Blob (a chunk of
// data in memory), the browser gives it a temporary address, and we click an
// invisible <a download="..."> link pointing at it. Nothing is uploaded.
function downloadCsv(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Free the memory once the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ExportSection({ userId, username }: { userId: string; username: string | null }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  async function handleDownload(kind: "log" | "lists") {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      // The same list your profile shows, newest first, private reviews included (it's your own file).
      const store = getMediaStore();
      if (kind === "log") {
        const logs = await store.getLogsForUser(userId);
        downloadCsv(logsToCsv(logs), exportFileName(username, localToday()));
        setMessage({ text: `Saved ${logs.length} ${logs.length === 1 ? "log" : "logs"}.`, isError: false });
      } else {
        const lists = await store.getListsForUser(userId);
        downloadCsv(listsToCsv(lists), exportFileName(username, localToday(), "lists"));
        setMessage({ text: `Saved ${lists.length} ${lists.length === 1 ? "list" : "lists"}.`, isError: false });
      }
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Could not load your logs. Try again.", isError: true });
    }
    setBusy(false);
  }

  return (
    <section className="rounded-lg border border-line bg-card p-6">
      <h2 className="text-lg font-semibold">Backup</h2>
      <p className="mt-1 text-sm text-muted">
        Everything you logged, as one CSV file that opens in Excel, Numbers or Google Sheets: titles, ratings, dates,
        progress and reviews. Your lists are a second file. Likes and follows aren&apos;t in either. You can put both
        back from{" "}
        <Link href="/import" className="text-accent hover:underline">
          Import
        </Link>
        .
      </p>
      <button
        type="button"
        onClick={() => handleDownload("log")}
        aria-disabled={busy}
        className="mt-4 w-full rounded-md border border-line-strong bg-page px-4 py-2.5 font-medium text-ink hover:border-accent aria-disabled:opacity-60"
      >
        Download my log
      </button>
      <button
        type="button"
        onClick={() => handleDownload("lists")}
        aria-disabled={busy}
        className="mt-2 w-full rounded-md border border-line-strong bg-page px-4 py-2.5 font-medium text-ink hover:border-accent aria-disabled:opacity-60"
      >
        Download my lists
      </button>
      {message && (
        <p role={message.isError ? "alert" : "status"} className={`mt-3 text-sm ${message.isError ? "text-danger" : "text-muted"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}

/** Goals, tier moves and the hidden "first steps" card are kept in this browser, not in the account. */
function forgetOnThisDevice(userId: string) {
  try {
    for (const key of Object.keys(window.localStorage)) {
      const ours = key.startsWith("media-log.") || key.startsWith("media-log:");
      if (ours && key.includes(userId)) window.localStorage.removeItem(key);
    }
  } catch {
    // localStorage is blocked: then nothing was kept there either
  }
}

function DeleteSection({ username, onDelete }: { username: string | null; onDelete: () => void }) {
  const toast = useToast();
  // To delete, you type your username (or DELETE if you never picked one).
  // Typing it by hand makes a mis-click impossible.
  const confirmWord = username ?? "DELETE";
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = typed.trim().toLowerCase() === confirmWord.toLowerCase();

  async function handleDelete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      await getAuthService().deleteAccount();
      onDelete(); // SettingsView then goes to the home page
      toast.show({ message: "Your account is deleted" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the account. Try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleDelete} className="rounded-lg border border-danger/40 bg-card p-6">
      <h2 className="text-lg font-semibold text-danger">Delete my account</h2>
      <p className="mt-1 text-sm text-muted">
        This removes your login, profile, logs, lists, likes and follows for good. It can&apos;t be undone. Révise and
        Rep Book use the same login, so your data there goes too.
      </p>
      <label htmlFor="confirm-delete" className="mt-4 block text-sm font-medium text-ink">
        Type <strong>{confirmWord}</strong> to confirm
      </label>
      <input
        id="confirm-delete"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        aria-describedby={error ? "delete-error" : undefined}
        className="mt-1 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none focus:border-danger"
      />
      {error && (
        <p id="delete-error" role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!ready}
        aria-disabled={busy}
        className="mt-4 w-full rounded-md bg-danger px-4 py-2.5 font-medium text-page hover:opacity-90 disabled:opacity-40 aria-disabled:opacity-40"
      >
        {busy ? "Deleting..." : "Delete my account"}
      </button>
    </form>
  );
}
