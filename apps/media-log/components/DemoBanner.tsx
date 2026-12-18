import { authMode } from "@/lib/auth";

// A thin strip at the top, shown only in demo (mock) mode, so it's always
// clear that nothing is really saved online yet. It also warns about passwords:
// demo accounts keep them as plain text in localStorage (lib/auth/mock.ts),
// where anything running on this site could read them.
export function DemoBanner() {
  if (authMode !== "mock") return null;
  // <aside> (not <div>) makes it a "landmark": screen readers can find or skip it,
  // and no text on the page sits outside one.
  return (
    <aside aria-label="Demo mode" className="bg-warn/15 px-4 py-2 text-center text-xs text-warn sm:text-sm">
      Demo: saved in this browser only. <strong>Use a fake password.</strong>
    </aside>
  );
}
