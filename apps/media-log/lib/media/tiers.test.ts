import { describe, expect, it } from "vitest";
import type { LogWithMedia, MediaType } from "./types";
import { buildTierList, cleanTierMoves, moveToTier, tierFromRating } from "./tiers";

let count = 0;
function log(item: string, rating: number | null, type: MediaType = "movie"): LogWithMedia {
  count += 1;
  const day = "2026-03-10";
  return {
    id: `log-${count}`,
    user_id: "me",
    media_item_id: `item-${item}`,
    status: "completed",
    rating,
    progress: null,
    progress_unit: null,
    review_text: null,
    started_at: null,
    finished_at: day,
    rewatch: false,
    created_at: `${day}T12:00:00.000Z`,
    media: { id: `item-${item}`, type, source: "tmdb", source_id: item, title: item, year: null, cover_url: null, creators: [], total_units: null, genres: [], cached_at: `${day}T12:00:00.000Z` },
  };
}

const titles = (rows: ReturnType<typeof buildTierList>) => Object.fromEntries(rows.map((r) => [r.tier, r.items.map((i) => i.title)]));

describe("tierFromRating", () => {
  it("maps stars to rows", () => {
    expect([5, 4.5, 4, 3.5, 3, 2, 1.5, 0.5].map(tierFromRating)).toEqual(["S", "A", "A", "B", "B", "C", "D", "D"]);
  });
});

describe("buildTierList", () => {
  // Newest first, like getLogsForUser: the first "Dune" is the newest rating.
  const logs = [log("Dune", 5), log("Alien", 4), log("Dune", 3), log("Cats", 1), log("Heat", 4.5), log("Up", null), log("Zelda", 5, "game")];

  it("uses the newest rating, skips unrated titles and sorts each row", () => {
    expect(titles(buildTierList(logs, "movie"))).toEqual({ S: ["Dune"], A: ["Heat", "Alien"], B: [], C: [], D: ["Cats"] });
  });

  it("'all' mixes every type, and a move wins over the rating", () => {
    const rows = buildTierList(logs, "all", { "item-Cats": "S" });
    expect(titles(rows).S).toEqual(["Dune", "Zelda", "Cats"]);
    expect(titles(rows).D).toEqual([]);
  });
});

describe("moveToTier and cleanTierMoves", () => {
  it("remembers a move, and forgets it when you move a title back", () => {
    const moved = moveToTier({}, "item-Cats", "B", "D");
    expect(moved).toEqual({ "item-Cats": "B" });
    expect(moveToTier(moved, "item-Cats", "D", "D")).toEqual({});
  });

  it("drops anything that isn't a known row", () => {
    expect(cleanTierMoves({ a: "S", b: "Z", c: 3 })).toEqual({ a: "S" });
    expect(cleanTierMoves(["S"])).toEqual({});
    expect(cleanTierMoves(null)).toEqual({});
  });
});
