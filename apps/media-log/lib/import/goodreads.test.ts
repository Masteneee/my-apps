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

// Edge cases found in the Dec 2026 bug hunt.
describe("parseGoodreadsCsv edge cases", () => {
  const header = "Title,Author,My Rating,Year Published,Original Publication Year,Date Read,Exclusive Shelf";

  it("uses Year Published when a row's Original Publication Year is empty (common in real exports)", () => {
    const rows = parseGoodreadsCsv(`${header}\nDune,Frank Herbert,5,1990,,2026/01/12,read\nEmma,Jane Austen,4,2003,1815,,read\n`)!;
    expect(rows[0].year).toBe(1990);
    expect(rows[1].year).toBe(1815); // the first edition wins when it's there
  });

  it("treats a custom shelf as read, and a CRLF file like any other", () => {
    const rows = parseGoodreadsCsv(`${header}\r\nDune,Frank Herbert,0,1965,1965,,favorites\r\n`)!;
    expect(rows).toEqual([{ title: "Dune", author: "Frank Herbert", year: 1965, rating: null, readDate: null, status: "completed" }]);
  });

  it("skips rows without a title and keeps a missing author as null", () => {
    const rows = parseGoodreadsCsv(`${header}\n,Nobody,3,2000,2000,,read\nDune,,3,1965,1965,,read\n`)!;
    expect(rows.map((r) => [r.title, r.author])).toEqual([["Dune", null]]);
  });

  it("keeps only dates in Goodreads' YYYY/MM/DD form", () => {
    const rows = parseGoodreadsCsv(`${header}\nA,X,3,2000,2000,12/01/2025,read\nB,X,3,2000,2000,2025-12-01,read\n`)!;
    expect(rows.map((r) => r.readDate)).toEqual([null, "2025-12-01"]);
  });

  it("gives an empty list for a file with only the header, and null for an empty file", () => {
    expect(parseGoodreadsCsv(`${header}\n`)).toEqual([]);
    expect(parseGoodreadsCsv("")).toBeNull();
  });

  it("mainTitle: keeps a title that is only a series note, and ignores a non-series bracket", () => {
    expect(mainTitle("The Hobbit (Annotated)")).toBe("the hobbit annotated");
    expect(mainTitle("Dune (Dune, #1)")).toBe("dune");
  });
});

// Bug hunt 4 (fuzzing, Dec 2026): Goodreads lets you make your own exclusive
// shelves. SHELF_STATUS["constructor"] is not undefined: every object inherits
// a "constructor" (and "toString"...) from Object, so the status became a
// FUNCTION and that book's save failed. Only the three real shelves map now.
describe("parseGoodreadsCsv: custom shelves named like built-in words", () => {
  it("treats a shelf called constructor, toString or __proto__ as 'read' like any custom shelf", () => {
    const rows = parseGoodreadsCsv("Title,Exclusive Shelf\nA,constructor\nB,toString\nC,__proto__\nD,hasOwnProperty")!;
    expect(rows.map((r) => r.status)).toEqual(["completed", "completed", "completed", "completed"]);
  });
});
