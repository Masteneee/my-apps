"use client";
import Link from "next/link";
import { getAuthService } from "@/lib/auth";
import { useAuth } from "./AuthProvider";
import { link } from "./ui";

export function NavBar() {
  const { status } = useAuth();
  return (
    <header className="border-b border-line">
      <nav className="mx-auto flex h-14 max-w-2xl items-center justify-between px-5">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Révise
        </Link>
        {/* text-sm on phones so four links fit next to the logo. */}
        <div className="flex items-center text-sm sm:gap-1 sm:text-base">
          <Link href="/exercices" className={`${link} px-2 py-3`}>Exercices</Link>
          {status === "signed-out" && <Link href="/connexion" className={`${link} px-2 py-3`}>Connexion</Link>}
          {status === "signed-in" && (
            <>
              <Link href="/concentration" className={`${link} px-2 py-3`}>Concentration</Link>
              <button type="button" className={`${link} px-2 py-3 text-muted`} onClick={() => getAuthService().signOut()}>
                Déconnexion
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
