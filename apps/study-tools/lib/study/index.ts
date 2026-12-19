// Picks the study store for the signed-in account: Supabase when the keys are
// set (same rule as lib/auth), otherwise the demo store in this browser.
import { authMode } from "../auth";
import { browserStorage } from "../auth/mock";
import { lazyService, once } from "../lazy";
import { createMockStudyStore } from "./mock";
import type { StudyStore } from "./types";

export type * from "./types";

// Speed pass (Dec 2026): the Supabase store (and the Supabase library) only
// downloads in Supabase mode, on the first call. See lib/lazy.ts.
const loadSupabaseStore = once(async (): Promise<StudyStore> => {
  const [{ getSupabaseClient }, { createSupabaseStudyStore }] = await Promise.all([
    import("../supabase/client"),
    import("./supabase"),
  ]);
  return createSupabaseStudyStore(getSupabaseClient());
});

export function getStudyStore(userId: string): StudyStore {
  // Every StudyStore method is async, so there's nothing to write by hand: {}.
  if (authMode === "supabase") return lazyService(loadSupabaseStore, {});
  return createMockStudyStore(browserStorage(), userId);
}
