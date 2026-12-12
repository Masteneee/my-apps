// Checks that getLogsForUser reads past Supabase's 1000-rows-per-request cap.
// The real client is replaced by a tiny fake that only knows the calls this
// method makes (from, select, eq, order, range) and hands back slices of a list.
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { createSupabaseMediaStore } from "./supabase";

function fakeClient(total: number) {
  const ranges: [number, number][] = [];
  const rows = Array.from({ length: total }, (_, i) => ({
    id: `log-${String(i).padStart(5, "0")}`,
    user_id: "me",
    media: { id: `item-${i}`, creators: [], genres: [] },
  }));
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    // .range(from, to) includes both ends, like Supabase's.
    range: (from: number, to: number) => {
      ranges.push([from, to]);
      return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
    },
  };
  const client = { from: () => query } as unknown as SupabaseClient;
  return { client, ranges };
}

describe("getLogsForUser paging", () => {
  it("keeps asking until a page comes back short", async () => {
    const { client, ranges } = fakeClient(2500);
    const logs = await createSupabaseMediaStore(client).getLogsForUser("me");
    expect(logs).toHaveLength(2500);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
    expect(new Set(logs.map((l) => l.id)).size).toBe(2500); // nothing repeated
  });

  it("asks one extra page when the count is an exact multiple of 1000", async () => {
    const { client, ranges } = fakeClient(1000);
    expect(await createSupabaseMediaStore(client).getLogsForUser("me")).toHaveLength(1000);
    expect(ranges).toHaveLength(2); // the second page is empty, which is how we know we're done
  });

  it("makes one request for a small log", async () => {
    const { client, ranges } = fakeClient(3);
    expect(await createSupabaseMediaStore(client).getLogsForUser("me")).toHaveLength(3);
    expect(ranges).toEqual([[0, 999]]);
  });
});
