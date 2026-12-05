import { authMode } from "@/lib/auth";

// A thin strip at the top, shown only in demo (mock) mode, so it's always
// clear that nothing is really saved online yet.
export function DemoBanner() {
  if (authMode !== "mock") return null;
  return (
    <div className="bg-accent-soft px-4 py-2 text-center text-xs text-muted">
      Demo mode: no Supabase keys yet, so your account, check-ins and friends are saved only in this browser.{" "}
      {/* Security: demo passwords sit unprotected in this browser's storage, so say it plainly. */}
      <strong className="font-semibold">Don&apos;t use a real password here.</strong>
    </div>
  );
}
