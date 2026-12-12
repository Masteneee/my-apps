import { describe, expect, it } from "vitest";
import type { MediaResult } from "../media/types";
import { GOODREADS_DEMO_CSV, mainTitle, matchGoodreadsRows, parseGoodreadsCsv, pickGoodreadsMatch } from "./goodreads";

const book = (title: string, year: number | null, author: string): MediaResult => ({
  type: "book", source: "openlibrary", sourceId: title + year, title, originalTitle: null, year, coverUrl: null, creators: [author], totalUnits: null, overview: null, genres: [],
});

describe("parseGoodreadsCsv", () => {
  it("maps shelves, whole stars and dates", () => {
    const rows = parseGoodreadsCsv(GOODREADS_DEMO_CSV)!;
    expect(rows[0]).toEqual({ title: "Dune (Dune, #1)", author: "Frank Herbert", year: 1965, rating: 5, readDate: "2026-01-12", status: "completed" });
    expect(rows[2]).toMatchObject({ status: "in_progress", rating: null, readDate: null });
    expect(rows[3]).toMatchObject({ status: "planned", rating: null });
    expect(parseGoodreadsCsv("Name,Year\nHeat,1995\n")).toBeNull();
  });
});

describe("pickGoodreadsMatch", () => {
  it("compares the main title and the author's last name", () => {
    expect(mainTitle("The Way of Kings (The Stormlight Archive, #1)")).toBe("the way of kings");
    expect(mainTitle("Sapiens: A Brief History of Humankind")).toBe("sapiens");
    const results = [book("Dune", null, "Frank Herbert"), book("Dune", 1965, "Frank Herbert"), book("Dune", 2020, "Someone Else")];
    expect(pickGoodreadsMatch({ name: "Dune (Dune, #1)", year: 1965, author: "Frank Herbert" }, results)?.year).toBe(1965);
    expect(pickGoodreadsMatch({ name: "Dune", year: 1999, author: "Frank Herbert" }, results)?.year).toBeNull();
    expect(pickGoodreadsMatch({ name: "Dune", year: 1965, author: "Isaac Asimov" }, results)).toBeNull();
  });

  it("ignores a Jr. or III at the end of the author's name", () => {
    // Goodreads writes "Kurt Vonnegut Jr.", Open Library just "Kurt Vonnegut".
    const results = [book("Slaughterhouse-Five", 1969, "Kurt Vonnegut")];
    expect(pickGoodreadsMatch({ name: "Slaughterhouse-Five", year: 1969, author: "Kurt Vonnegut Jr." }, results)?.year).toBe(1969);
    expect(pickGoodreadsMatch({ name: "Slaughterhouse-Five", year: 1969, author: "Kurt Vonnegut III" }, results)?.year).toBe(1969);
  });
});

describe("matchGoodreadsRows", () => {
  it("sends title, year and author, and builds entries", async () => {
    const rows = parseGoodreadsCsv(GOODREADS_DEMO_CSV)!;
    const answer = await matchGoodreadsRows(rows, async (items) => items.map((q) => (q.name.startsWith("Dune") ? book("Dune", 1965, "Frank Herbert") : null)));
    expect(answer.entries).toHaveLength(1);
    expect(answer.entries[0]).toMatchObject({ status: "completed", rating: 5, finishedAt: "2026-01-12" });
    expect(answer.unmatched).toHaveLength(4);
  });
});
