"use client";
// One form for /connexion and /inscription. Adapted from wellbeing-app.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getAuthService } from "@/lib/auth";
import { PASSWORD_MIN } from "@/lib/auth/validation";
import { GoogleButton } from "./GoogleButton";
import { buttonPrimary, card, input, label, link } from "./ui";

export function AuthForm({ kind }: { kind: "login" | "signup" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkInbox, setCheckInbox] = useState(false);
  const isSignup = kind === "signup";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); // no old-school page reload
    setError(null);
    setBusy(true);
    try {
      const auth = getAuthService();
      if (isSignup) {
        const result = await auth.signUp(email, password);
        if (result.needsEmailConfirmation) return setCheckInbox(true);
      } else {
        await auth.signIn(email, password);
      }
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Quelque chose n'a pas marché.");
    } finally {
      setBusy(false);
    }
  }

  if (checkInbox) {
    return (
      <div className={card}>
        <h2 className="text-lg font-semibold">Regarde tes courriels</h2>
        <p className="mt-2 text-muted">
          On a envoyé un lien à <strong className="text-ink">{email}</strong>. Clique dessus pour terminer.
        </p>
      </div>
    );
  }

  return (
    <div className={card}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className={label}>Courriel</label>
          <input id="email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor="password" className={label}>Mot de passe</label>
          <input
            id="password"
            type="password"
            required
            minLength={PASSWORD_MIN}
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input}
          />
          {isSignup && <p className="mt-1 text-xs text-muted">Au moins {PASSWORD_MIN} caractères.</p>}
        </div>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <button type="submit" disabled={busy} className={buttonPrimary}>
          {busy ? "Un instant..." : isSignup ? "Créer mon compte" : "Me connecter"}
        </button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />ou<span className="h-px flex-1 bg-line" />
      </div>
      <GoogleButton />
      <p className="mt-6 text-center text-sm text-muted">
        {isSignup ? "Déjà un compte ? " : "Nouveau ici ? "}
        <Link href={isSignup ? "/connexion" : "/inscription"} className={link}>
          {isSignup ? "Me connecter" : "Créer un compte"}
        </Link>
      </p>
    </div>
  );
}
