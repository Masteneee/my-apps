// The one place that decides WHICH media store the app uses, by the same rule
// as auth: Supabase keys set = real database, otherwise the localStorage demo.
// Pages call `getMediaStore()` and never import mock.ts or supabase.ts.

import { authMode, getAuthService } from "../auth";
import { getDemoStorage } from "../auth/mock";
import { lazyService, once } from "../lazy";
import type { MediaStore } from "./types";

export type {
  ListWithItems,
  LogStatus,
  LogWithMedia,
  MediaResult,
  MediaStore,
  NewLogInput,
  SocialLog,
} from "./types";

let store: MediaStore | null = null;

// Speed pass (Dec 2026): the Supabase store (and the Supabase library) only
// downloads in Supabase mode, on the first call. See lib/lazy.ts.
const loadSupabaseStore = once(async (): Promise<MediaStore> => {
  const [{ getSupabaseClient }, { createSupabaseMediaStore }] = await Promise.all([
    import("../supabase/client"),
    import("./supabase"),
  ]);
  return createSupabaseMediaStore(getSupabaseClient());
});

// The demo store is loaded the same way: pages that only show the nav bar
// don't need it, and pages that do get it a moment after the page appears
// (they already show a skeleton while their data loads).
const loadMockStore = once(async (): Promise<MediaStore> => {
  const { createMockMediaStore } = await import("./mock");
  return createMockMediaStore({
    // The same storage as the demo logins (localStorage, or memory if it's blocked).
    storage: getDemoStorage(),
    // The demo auth knows who is signed in; the demo store just asks it.
    getCurrentUserId: async () => (await getAuthService().getCurrentUser())?.id ?? null,
    // Names on the feed, reviews and lists come from the demo profiles.
    getProfile: (userId) => getAuthService().getProfileForUser(userId),
  });
});

export function getMediaStore(): MediaStore {
  if (store) return store;

  if (authMode === "supabase") {
    // `mode` is the only member that isn't async, so it's written out here.
    store = lazyService(loadSupabaseStore, { mode: "supabase" });
  } else {
    store = lazyService(loadMockStore, { mode: "mock" });
  }
  return store;
}
