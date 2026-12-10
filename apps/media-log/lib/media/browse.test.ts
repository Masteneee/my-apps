import { describe, expect, it } from "vitest";
import { sampleCatalog } from "../sources/catalog";
import { applyFilters, browse, hasFilters, matchesFilters, NO_FILTERS, parseYear, sortResults, tagCounts } from "./browse";
import type { MediaResult } from "./types";

const make = (title: string, year: number | null, genres: string[], type: MediaResult["type"] = "movie"): MediaResult => ({
  type,
  source: type === "anime" ? "anilist" : "tmdb",
  sourceId: title,
  title,
  originalTitle: null,
  year,
  coverUrl: null,
  creators: [],
  totalUnits: null,
  overview: null,
  genres,
});

const alien = make("Alien", 1979, ["Horror", "Science Fiction"]);
const arrival = make("Arrival", 2016, ["Drama", "Science Fiction", "Mystery"]);
const noYear = make("Mystery Box", null, ["Mystery"]);

describe("matchesFilters", () => {
  it("needs EVERY picked tag (more tags = fewer results)", () => {
    expect(matchesFilters(alien, { ...NO_FILTERS, tags: ["sci-fi"] })).toBe(true);
    expect(matchesFilters(alien, { ...NO_FILTERS, tags: ["sci-fi", "mystery"] })).toBe(false);
    expect(matchesFilters(arrival, { ...NO_FILTERS, tags: ["sci-fi", "mystery"] })).toBe(true);
  });

  it("filters by year, and an unknown year never passes a year filter", () => {
    expect(matchesFilters(alien, { ...NO_FILTERS, yearFrom: 2000 })).toBe(false);
    expect(matchesFilters(arrival, { ...NO_FILTERS, yearFrom: 2000, yearTo: 2020 })).toBe(true);
    expect(matchesFilters(noYear, { ...NO_FILTERS, yearTo: 2020 })).toBe(false);
    expect(matchesFilters(noYear, NO_FILTERS)).toBe(true);
  });
});

describe("sortResults / applyFilters", () => {
  it("sorts a copy, unknown years last both ways", () => {
    const list = [noYear, arrival, alien];
    expect(sortResults(list, "newest").map((m) => m.title)).toEqual(["Arrival", "Alien", "Mystery Box"]);
    expect(sortResults(list, "oldest").map((m) => m.title)).toEqual(["Alien", "Arrival", "Mystery Box"]);
    expect(sortResults(list, "title").map((m) => m.title)).toEqual(["Alien", "Arrival", "Mystery Box"]);
    expect(sortResults(list, "relevance")).toEqual(list);
    expect(list[0]).toBe(noYear); // the original wasn't touched
  });

  it("filters then sorts", () => {
    expect(applyFilters([alien, arrival, noYear], { ...NO_FILTERS, tags: ["mystery"], sort: "title" }).map((m) => m.title)).toEqual([
      "Arrival",
      "Mystery Box",
    ]);
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(hasFilters({ ...NO_FILTERS, sort: "newest" })).toBe(false);
    expect(hasFilters({ ...NO_FILTERS, yearTo: 2000 })).toBe(true);
  });
});

describe("browse", () => {
  it("finds every type with all the tags, each item once", () => {
    const pool = [...sampleCatalog(), ...sampleCatalog()];
    const found = browse(pool, ["movie", "series", "anime", "manga", "book", "game"], { ...NO_FILTERS, tags: ["sci-fi"] });
    const titles = found.map((m) => `${m.type}:${m.title}`);
    expect(titles).toContain("movie:Interstellar");
    expect(titles).toContain("anime:Planetes");
    expect(new Set(titles).size).toBe(titles.length);
    expect(browse(pool, ["game"], { ...NO_FILTERS, tags: ["sci-fi"] }).every((m) => m.type === "game")).toBe(true);
  });
});

describe("tagCounts / parseYear", () => {
  it("counts tags across results, most common first", () => {
    const counts = [...tagCounts([alien, arrival, noYear])];
    expect(counts[0]).toEqual(["sci-fi", 2]);
    expect(counts).toContainEqual(["mystery", 2]);
  });

  it("reads year boxes safely", () => {
    expect(parseYear("1999")).toBe(1999);
    expect(parseYear(" ")).toBeNull();
    expect(parseYear("abc")).toBeNull();
    expect(parseYear("99")).toBeNull();
  });
});
