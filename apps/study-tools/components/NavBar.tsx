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
        {status === "signed-out" && <Link href="/connexion" className={`${link} px-2 py-3`}>Connexion</Link>}
        {status === "signed-in" && (
          <div className="flex items-center gap-1">
            <Link href="/concentration" className={`${link} px-2 py-3`}>Concentration</Link>
            <button type="button" className={`${link} px-2 py-3 text-muted`} onClick={() => getAuthService().signOut()}>
              Déconnexion
            </button>
          </div>
        )}
      </nav>
    </header>
  );
}
