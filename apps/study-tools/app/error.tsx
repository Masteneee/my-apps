"use client";
// If a page crashes, Next.js shows this instead of a blank white screen.
// The top bar stays, and "Réessayer" runs the page again (retry() is the
// name in this version of Next.js; older tutorials call it reset()).
// error.digest is a short code that matches the server's log, if you ever
// need to find what happened. We never show the error's own text: it can
// hold details that aren't meant for the screen.

import Link from "next/link";
import { EmptyPage } from "@/components/EmptyPage";
import { buttonPrimary, buttonSecondary } from "@/components/ui";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="space-y-4">
      <EmptyPage picture="notebook" title="Cette page a planté">
        Tes cartes et tes révisions sont en sécurité : rien n&apos;a été effacé. Réessaie, ou retourne à tes cours.
      </EmptyPage>
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" className={buttonPrimary} onClick={retry}>Réessayer</button>
        <Link href="/" className={buttonSecondary}>Retour à mes cours</Link>
      </div>
      {error.digest && <p className="text-center text-xs text-muted">Code : {error.digest}</p>}
    </div>
  );
}
