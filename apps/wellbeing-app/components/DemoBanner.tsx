import { authMode } from "@/lib/auth";

// A thin strip at the top, shown only in demo (mock) mode, so it's always
// clear that nothing is really saved online yet.
export function DemoBanner() {
  if (authMode !== "mock") return null;
  // <aside> (not <div>) makes it a "landmark": screen readers can find or skip it,
  // and no text on the page sits outside one.
  return (
    <aside aria-label="Demo mode" className="bg-accent-soft px-4 py-2 text-center text-xs text-muted">
      Demo: saved in this browser only.{" "}
      {/* Security: demo passwords sit unprotected in this browser's storage, so say it plainly. */}
      <strong className="font-semibold">Use a fake password.</strong>
    </aside>
  );
}
