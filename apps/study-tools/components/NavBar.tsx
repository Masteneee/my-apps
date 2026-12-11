"use client";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { link } from "./ui";

export function NavBar() {
  const { status } = useAuth();
  return (
    <header className="border-b border-line">
      <nav className="mx-auto flex h-14 max-w-2xl items-center justify-between px-5">
        {/* The name in the textbook font, with a stroke of highlighter on "é". */}
        <Link href="/" className="shrink-0 font-display text-xl font-bold tracking-tight">
          R<span className="mark">é</span>vise
        </Link>
        {/* text-sm on phones so four links fit next to the logo. */}
        <div className="flex items-center text-sm sm:gap-1 sm:text-base">
          <Link href="/exercices" className={`${link} px-1.5 py-3 sm:px-2`}>Exercices</Link>
          <Link href="/labo" className={`${link} px-1.5 py-3 sm:px-2`}>Labo</Link>
          {status === "signed-out" && <Link href="/connexion" className={`${link} px-1.5 py-3 sm:px-2`}>Connexion</Link>}
          {status === "signed-in" && (
            <>
              <Link href="/concentration" className={`${link} px-1.5 py-3 sm:px-2`}>Concentration</Link>
              {/* Déconnexion moved to the account page, next to "Supprimer mon compte". */}
              <Link href="/compte" className={`${link} px-1.5 py-3 sm:px-2`}>Compte</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
