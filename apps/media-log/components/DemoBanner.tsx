import { authMode } from "@/lib/auth";

// A thin strip at the top, shown only in demo (mock) mode, so it's always
// clear that nothing is really saved online yet.
export function DemoBanner() {
  if (authMode !== "mock") return null;
  return (
    <div className="bg-warn/15 px-4 py-2 text-center text-xs text-warn sm:text-sm">
      Demo mode: no Supabase keys found, so accounts and logs are saved only in this browser.
    </div>
  );
}
