import { authMode } from "@/lib/auth";

// Shown only in demo mode, so it's always clear nothing is saved online.
export function DemoBanner() {
  if (authMode !== "mock") return null;
  // <aside> (not <div>) makes it a "landmark": screen readers can find or skip it,
  // and no text on the page sits outside one.
  return (
    <aside aria-label="Mode démo" className="bg-accent-soft px-4 py-2 text-center text-xs text-muted">
      Démo : tout reste dans ce navigateur.{" "}
      <strong className="font-semibold">N&apos;utilise pas un vrai mot de passe ici.</strong>
    </aside>
  );
}
