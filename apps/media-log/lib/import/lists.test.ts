import { describe, expect, it } from "vitest";
import { listsToCsv } from "../export/log-csv";
import type { ListWithItems } from "../media/types";
import { parseListsCsv, planLists } from "./lists";

function list(id: string, title: string, sourceIds: string[], extra: Partial<ListWithItems> = {}): ListWithItems {
  return {
    id,
    user_id: "me",
    title,
    description: null,
    is_public: true,
    created_at: "2026-03-10T17:00:00.000Z",
    author: { id: "me", username: "me", display_name: null, avatar_url: null },
    items: sourceIds.map((sourceId, position) => ({
      list_id: id,
      media_item_id: sourceId,
      position,
      note: null,
      media: {
        id: sourceId, type: "movie", source: "tmdb", source_id: sourceId, title: `Film, ${sourceId}`, year: 2021, cover_url: null,
        creators: ["A", "B"], total_units: null, genres: ["Drama"], cached_at: "2026-03-10T17:00:00.000Z",
      },
    })),
    ...extra,
  };
}
// Newest first, like getListsForUser().
const mine = [list("c", "Empty", []), list("b", "=Best", ["3"], { is_public: false, description: 'a "b"\nc' }), list("a", "Best", ["2", "1"])];
const read = () => parseListsCsv(listsToCsv(mine))!;

describe("lists backup", () => {
  it("brings back names, order, privacy and empty lists", () => {
    const { lists, skipped } = read();
    expect(skipped).toBe(0);
    expect(lists.map((l) => [l.title, l.isPublic, l.items.map((m) => m.sourceId)])).toEqual([
      ["Best", true, ["2", "1"]],
      ["=Best", false, ["3"]],
      ["Empty", true, []],
    ]);
    expect(lists[1].description).toBe('a "b"\nc');
    expect(lists[0].items[0]).toMatchObject({ title: "Film, 2", creators: ["A", "B"], genres: ["Drama"] });
  });

  it("adds only what is missing, and nothing the second time", () => {
    const { lists } = read();
    expect(planLists(lists, [])).toHaveLength(3);
    expect(planLists(lists, mine)).toEqual([]);
    expect(planLists(lists, [mine[0], mine[1], list("a", "Best", ["2"])])).toMatchObject([{ listId: "a", items: [{ sourceId: "1" }] }]);
  });

  it("keeps two lists with the same name apart", () => {
    const twins = [list("y", "Twin", ["2"]), list("x", "Twin", ["1"])];
    const { lists } = parseListsCsv(listsToCsv(twins))!;
    expect(lists).toHaveLength(2);
    expect(planLists(lists, twins)).toEqual([]);
    expect(planLists(lists, [twins[1]])).toMatchObject([{ listId: null, items: [{ sourceId: "2" }] }]);
  });

  it("refuses other files, and counts rows it can't read", () => {
    expect(parseListsCsv("Type,Title\nmovie,Dune")).toBeNull();
    expect(parseListsCsv("")).toBeNull();
    expect(parseListsCsv(listsToCsv(mine).replaceAll(",movie,", ",podcast,"))).toMatchObject({ skipped: 3, lists: [{}, {}, {}] });
  });
});
