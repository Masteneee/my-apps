import { authMode } from "@/lib/auth";

// A thin strip at the top, shown only in demo (mock) mode, so it's always
// clear that nothing is really saved online yet. It also warns about passwords:
// demo accounts keep them as plain text in localStorage (lib/auth/mock.ts),
// where anything running on this site could read them.
export function DemoBanner() {
  if (authMode !== "mock") return null;
  return (
    <div className="bg-warn/15 px-4 py-2 text-center text-xs text-warn sm:text-sm">
      Demo mode: no Supabase keys found, so accounts and logs are saved only in this browser.{" "}
      <strong>Don&apos;t use a real password here.</strong>
    </div>
  );
}
