"use client";
// One form for /connexion and /inscription. Adapted from wellbeing-app.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getAuthService } from "@/lib/auth";
import { credentialsErrorField, PASSWORD_MIN } from "@/lib/auth/validation";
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
  const errorField = error ? credentialsErrorField(error) : null;

  // The form disappears and "Regarde tes courriels" takes its place: the focus goes there.
  useEffect(() => {
    if (checkInbox) document.getElementById("check-inbox")?.focus();
  }, [checkInbox]);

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
      const message = err instanceof Error ? err.message : "Quelque chose n'a pas marché.";
      setError(message);
      // The field the error is about gets the focus, so it can be fixed right away.
      const field = credentialsErrorField(message);
      if (field) document.getElementById(field)?.focus();
    } finally {
      setBusy(false);
    }
  }

  if (checkInbox) {
    return (
      <div className={card}>
        <h2 id="check-inbox" tabIndex={-1} className="text-lg font-semibold">Regarde tes courriels</h2>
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
          <input id="email" type="email" required aria-invalid={errorField === "email" ? true : undefined} aria-describedby={errorField === "email" ? "auth-error" : undefined} autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        </div>
        <div>
          <label htmlFor="password" className={label}>Mot de passe</label>
          <input
            id="password"
            type="password"
            required
            minLength={PASSWORD_MIN}
            aria-invalid={errorField === "password" ? true : undefined}
            // The "Au moins N caractères" hint is read with the field, and the error when there is one.
            aria-describedby={[isSignup ? "password-hint" : "", errorField === "password" ? "auth-error" : ""].filter(Boolean).join(" ") || undefined}
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={input}
          />
          {isSignup && <p id="password-hint" className="mt-1 text-xs text-muted">Au moins {PASSWORD_MIN} caractères.</p>}
        </div>
        {/* role="alert" only when the focus didn't move to a box: that box
            already reads it (aria-describedby), so it would be said twice. */}
        {error && <p id="auth-error" role={errorField ? undefined : "alert"} className="text-sm text-danger">{error}</p>}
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
