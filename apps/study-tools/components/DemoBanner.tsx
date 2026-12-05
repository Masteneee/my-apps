import { authMode } from "@/lib/auth";

// Shown only in demo mode, so it's always clear nothing is saved online.
export function DemoBanner() {
  if (authMode !== "mock") return null;
  return (
    <div className="bg-accent-soft px-4 py-2 text-center text-xs text-muted">
      Mode démo : pas de clés Supabase, donc ton compte et tes cartes restent dans ce navigateur.{" "}
      <strong className="font-semibold">N&apos;utilise pas un vrai mot de passe ici.</strong>
    </div>
  );
}
