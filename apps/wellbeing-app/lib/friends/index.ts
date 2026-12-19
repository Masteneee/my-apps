// The one place that decides WHICH friends store the app uses, by the same
// rule as auth and check-ins: Supabase keys set = real database, otherwise
// the localStorage demo. Pages call `getFriendsStore()` and never import
// mock.ts or supabase.ts themselves.

import { authMode, getAuthService } from "../auth";
import { browserStorage } from "../auth/mock";
import { lazyService, once } from "../lazy";
import { createMockFriendsStore, type DemoFriendTools } from "./mock";
import type { FriendsStore } from "./types";

export type { FriendshipView, FriendsStore, PublicProfile, SharedDay, SharedStreakView } from "./types";
export type { DemoFriendTools } from "./mock";

let store: (FriendsStore & Partial<DemoFriendTools>) | null = null;

// Speed pass (Dec 2026): the Supabase friends code and library load with
// import() on first use, in Supabase mode only. See lib/lazy.ts.
const loadSupabaseFriends = once(async (): Promise<FriendsStore> => {
  const [{ getSupabaseClient }, { createSupabaseFriendsStore }] = await Promise.all([
    import("../supabase/client"),
    import("./supabase"),
  ]);
  return createSupabaseFriendsStore(getSupabaseClient());
});

function getStore(): FriendsStore & Partial<DemoFriendTools> {
  if (store) return store;
  if (authMode === "supabase") {
    // `mode` is the only member that isn't async, so it's written out here.
    store = lazyService(loadSupabaseFriends, { mode: "supabase" });
  } else {
    // browserStorage: also works when the browser blocks localStorage (see ../auth/mock.ts).
    const storage = browserStorage();
    store = createMockFriendsStore({
      storage,
      getCurrentUserId: async () => (await getAuthService().getCurrentUser())?.id ?? null,
    });
  }
  return store;
}

export function getFriendsStore(): FriendsStore {
  return getStore();
}

/** The demo friend buttons ("Add Sam", "Sam checks in today"), or null in Supabase mode. */
export function getDemoFriendTools(): DemoFriendTools | null {
  // Checked first because the Supabase stand-in (lib/lazy.ts) answers ANY
  // method name, so "does it have addDemoFriend?" would wrongly say yes.
  if (authMode === "supabase") return null;
  const current = getStore();
  return current.addDemoFriend && current.demoFriendChecksInToday ? (current as DemoFriendTools) : null;
}
