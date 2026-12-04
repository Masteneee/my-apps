// Picks the study store for the signed-in account: Supabase when the keys are
// set (same rule as lib/auth), otherwise the demo store in this browser.
import { authMode } from "../auth";
import { createMemoryStorage } from "../auth/mock";
import { getSupabaseClient } from "../supabase/client";
import { createMockStudyStore } from "./mock";
import { createSupabaseStudyStore } from "./supabase";
import type { StudyStore } from "./types";

export type * from "./types";

export function getStudyStore(userId: string): StudyStore {
  if (authMode === "supabase") return createSupabaseStudyStore(getSupabaseClient());
  return createMockStudyStore(typeof window === "undefined" ? createMemoryStorage() : window.localStorage, userId);
}
