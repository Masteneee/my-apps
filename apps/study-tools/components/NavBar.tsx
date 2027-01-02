"use client";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { link } from "./ui";

export function NavBar() {
  const { status } = useAuth();
  return (
    <header className="border-b border-line">
      <nav className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-2 px-5">
        {/* The name in the textbook font, with a stroke of highlighter on "é". */}
        <Link href="/" className="shrink-0 font-display text-xl font-bold tracking-tight">
          R<span className="mark mark-in-word">é</span>vise
        </Link>
        {/* text-[13px] on phones so four links fit next to the logo. -mr puts the last WORD on the edge of the page, not its padding. */}
        <div className="-mr-1 flex items-center text-[13px] sm:-mr-2 sm:gap-1 sm:text-base">
          <Link href="/exercices" className={`${link} px-1 py-3 sm:px-2`}>Exercices</Link>
          <Link href="/labo" className={`${link} px-1 py-3 sm:px-2`}>Labo</Link>
          {status === "signed-out" && <Link href="/connexion" className={`${link} px-1 py-3 sm:px-2`}>Connexion</Link>}
          {status === "signed-in" && (
            <>
              <Link href="/concentration" className={`${link} px-1 py-3 sm:px-2`}>Concentration</Link>
              {/* Déconnexion is on the account page, next to "Supprimer mon compte". */}
              <Link href="/compte" className={`${link} px-1 py-3 sm:px-2`}>Compte</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
