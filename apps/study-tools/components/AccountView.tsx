"use client";
// /compte: who you're signed in as, Déconnexion, and "Supprimer mon compte".
// The delete happens in the database (delete_my_account() in
// supabase/migrations/20261211100000_delete_my_account.sql). This page makes
// sure nobody presses it by accident: you type SUPPRIMER first.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { browserStorage, getAuthService } from "@/lib/auth";
import { dataKey } from "@/lib/study/mock";
import { useAuth } from "./AuthProvider";
import { BackupCard } from "./BackupCard";
import { SkeletonPage } from "./Skeleton";
import { buttonSecondary, card, input, label, link } from "./ui";

const CONFIRM_WORD = "SUPPRIMER";

export function AccountView() {
  const router = useRouter();
  const { status, user } = useAuth();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = typed.trim().toUpperCase() === CONFIRM_WORD;

  async function deleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !user) return;
    setBusy(true);
    setError(null);
    try {
      const auth = getAuthService();
      await auth.deleteAccount();
      // Demo mode keeps the courses in this browser: remove them too.
      // (With Supabase, the database already deleted them with the account.)
      // browserStorage(), not window.localStorage: with storage blocked, the
      // latter throws AFTER the account is gone, and the page said it failed.
      if (auth.mode === "mock") browserStorage().removeItem(dataKey(user.id));
      router.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "La suppression n'a pas marché. Réessaie.");
      setBusy(false);
    }
  }

  if (status === "loading") return <SkeletonPage cards={2} label="Chargement du compte" />;
  if (!user) {
    return (
      <p className={card}>
        Tu n&apos;es pas connecté. <Link href="/connexion" className={link}>Connexion</Link>
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Mon compte</h1>

      <section className={`${card} space-y-3`}>
        <p>
          <span className="text-muted">Connecté avec </span>
          <span className="font-medium break-all">{user.email}</span>
        </p>
        <button type="button" className={buttonSecondary} onClick={() => getAuthService().signOut().then(() => router.replace("/"))}>
          Déconnexion
        </button>
      </section>

      <BackupCard userId={user.id} />

      <form onSubmit={deleteAccount} className={`${card} space-y-3`}>
        <h2 className="font-semibold text-danger">Supprimer mon compte</h2>
        <p id="delete-warning" className="text-sm text-muted">
          Ça efface ta connexion, tes cours, tes paquets, tes cartes, tes révisions, tes sessions de concentration et tes plages
          d&apos;étude. Pour de bon : on ne peut pas revenir en arrière.
        </p>
        <div>
          <label htmlFor="confirm-delete" className={label}>
            Écris <strong>{CONFIRM_WORD}</strong> pour confirmer
          </label>
          <input
            id="confirm-delete"
            autoComplete="off"
            // What gets deleted is read with the field, not only shown above it.
            aria-describedby={error ? "delete-warning delete-error" : "delete-warning"}
            autoCapitalize="characters"
            spellCheck={false}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className={input}
          />
        </div>
        {error && <p id="delete-error" role="alert" className="text-sm text-danger">{error}</p>}
        <button
          type="submit"
          disabled={!ready || busy}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-danger px-4 text-base font-medium text-page transition hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Suppression..." : "Supprimer mon compte"}
        </button>
      </form>
    </div>
  );
}
