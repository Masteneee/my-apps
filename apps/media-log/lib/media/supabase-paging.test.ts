// Checks that getLogsForUser and listRatings read past Supabase's
// 1000-rows-per-request cap (readAllPages in supabase.ts). The real client is
// replaced by a tiny fake that only knows the calls these methods make
// (from, select, eq, not, order, range) and hands back slices of a list.
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { createSupabaseMediaStore } from "./supabase";
import { RATINGS_LIMIT } from "./types";

function fakeClient(total: number) {
  const ranges: [number, number][] = [];
  const inSizes: number[] = []; // how many ids each .in() call carried
  const rows = Array.from({ length: total }, (_, i) => ({
    id: `log-${String(i).padStart(5, "0")}`,
    user_id: "me",
    media: { id: `item-${i}`, creators: [], genres: [] },
    author: { id: "me", username: "me" }, // reviews without an author are skipped by attachSocial
  }));
  const query = {
    select: () => query,
    eq: () => query,
    not: () => query,
    in: (_column: string, ids: string[]) => {
      inSizes.push(ids.length);
      return query;
    },
    order: () => query,
    // .range(from, to) includes both ends, like Supabase's.
    range: (from: number, to: number) => {
      ranges.push([from, to]);
      return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
    },
  };
  // auth.getSession: who is signed in (nobody here), used when marking "liked by me".
  const auth = { getSession: () => Promise.resolve({ data: { session: null } }) };
  const client = { from: () => query, auth } as unknown as SupabaseClient;
  return { client, ranges, inSizes };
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

describe("listRatings paging", () => {
  it("reads past 1000 but stops at RATINGS_LIMIT", async () => {
    const { client, ranges } = fakeClient(RATINGS_LIMIT + 1200);
    expect(await createSupabaseMediaStore(client).listRatings()).toHaveLength(RATINGS_LIMIT);
    expect(ranges).toHaveLength(RATINGS_LIMIT / 1000);
    expect(ranges.at(-1)).toEqual([RATINGS_LIMIT - 1000, RATINGS_LIMIT - 1]);
  });
});

describe("title page paging", () => {
  it("counts every log of a popular title", async () => {
    const { client, ranges } = fakeClient(1500);
    expect(await createSupabaseMediaStore(client).getLogsForItem("item-1")).toHaveLength(1500);
    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });
});

describe("review likes in chunks", () => {
  it("reads every review and asks for their likes 200 ids at a time", async () => {
    const { client, inSizes } = fakeClient(450);
    expect(await createSupabaseMediaStore(client).getReviewsForItem("item-1")).toHaveLength(450);
    expect(inSizes).toEqual([200, 200, 50]);
  });
});
