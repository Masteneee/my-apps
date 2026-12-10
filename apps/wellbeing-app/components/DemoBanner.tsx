import { authMode } from "@/lib/auth";

// A thin strip at the top, shown only in demo (mock) mode, so it's always
// clear that nothing is really saved online yet.
export function DemoBanner() {
  if (authMode !== "mock") return null;
  return (
    <div className="bg-accent-soft px-4 py-2 text-center text-xs text-muted">
      Demo: saved in this browser only.{" "}
      {/* Security: demo passwords sit unprotected in this browser's storage, so say it plainly. */}
      <strong className="font-semibold">Use a fake password.</strong>
    </div>
  );
}
