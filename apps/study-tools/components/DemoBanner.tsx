import { authMode } from "@/lib/auth";

// Shown only in demo mode, so it's always clear nothing is saved online.
export function DemoBanner() {
  if (authMode !== "mock") return null;
  return (
    // <aside> with a label (not a plain <div>) so screen readers list the
    // banner as its own landmark and nothing sits outside a landmark.
    <aside aria-label="Mode démo" className="bg-accent-soft px-4 py-2 text-center text-xs text-muted">
      Démo : tout reste dans ce navigateur.{" "}
      <strong className="font-semibold">N&apos;utilise pas un vrai mot de passe ici.</strong>
    </aside>
  );
}
