import { describe, expect, it } from "vitest";
import { filterShelf, wantTo } from "./shelf";
import type { LogStatus, LogWithMedia } from "./types";

function log(id: string, title: string, creators: string[], status: LogStatus, mediaId = id): LogWithMedia {
  return {
    id, user_id: "me", media_item_id: mediaId, status, rating: null, progress: null, progress_unit: null, review_text: null,
    started_at: null, finished_at: null, rewatch: false, created_at: "2026-03-10T17:00:00.000Z",
    media: {
      id: mediaId, type: "movie", source: "tmdb", source_id: mediaId, title, year: 2021, cover_url: null, creators,
      total_units: null, genres: [], cached_at: "2026-03-10T17:00:00.000Z",
    },
  };
}
const dune = log("1", "Dune", ["Denis Villeneuve"], "completed");
const amelie = log("2", "Amélie", ["Jean-Pierre Jeunet"], "planned");
const titan = log("3", "進撃の巨人", [], "in_progress");
const shelf = [dune, amelie, titan];

describe("filterShelf", () => {
  it("finds by title or creator, words in any order, without accents", () => {
    expect(filterShelf(shelf, "villeneuve DUNE", null)).toEqual([dune]);
    expect(filterShelf(shelf, "amelie", null)).toEqual([amelie]);
    expect(filterShelf(shelf, "進撃", null)).toEqual([titan]);
  });
  it("filters by status, alone or with words", () => {
    expect(filterShelf(shelf, "", "planned")).toEqual([amelie]);
    expect(filterShelf(shelf, "dune", "planned")).toEqual([]);
  });
  it("shows everything for an empty box, nothing for only signs", () => {
    expect(filterShelf(shelf, "  ", null)).toEqual(shelf);
    expect(filterShelf(shelf, "???", null)).toEqual([]);
  });
});

describe("wantTo", () => {
  it("leaves out a title you have started since", () => {
    const started = log("4", "Amélie", [], "in_progress", "2"); // newer log of the same title
    expect(wantTo([started, ...shelf])).toEqual([]);
    expect(wantTo(shelf)).toEqual([amelie]);
  });
});
