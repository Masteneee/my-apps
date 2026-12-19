import { describe, expect, it } from "vitest";
import type { MediaResult } from "../media/types";
import { letterboxdEntry, matchLetterboxdRows, parseLetterboxdCsv, pickLetterboxdMatch } from "./letterboxd";

describe("parseLetterboxdCsv", () => {
  it("reads diary.csv: rating, watched date and rewatch", () => {
    const text = "Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2026-03-02,Dune: Part Two,2024,https://boxd.it/x,4.5,Yes,,2026-03-01\n2026-03-03,Up,2009,https://boxd.it/y,,,,2026-03-03\n";
    expect(parseLetterboxdCsv(text, "diary.csv")).toEqual([
      { name: "Dune: Part Two", year: 2024, rating: 4.5, watchedDate: "2026-03-01", rewatch: true, planned: false },
      { name: "Up", year: 2009, rating: null, watchedDate: "2026-03-03", rewatch: false, planned: false },
    ]);
  });

  it("turns watchlist.csv into want-to-watch, and refuses other files", () => {
    const rows = parseLetterboxdCsv("Date,Name,Year\n2026-01-01,Heat,1995\n", "watchlist.csv");
    expect(rows?.[0]).toMatchObject({ name: "Heat", planned: true, rating: null });
    expect(parseLetterboxdCsv("Title,Author\nDune,Herbert\n", "books.csv")).toBeNull();
  });
});

const movie = (title: string, year: number | null, originalTitle: string | null = null): MediaResult => ({
  type: "movie", source: "tmdb", sourceId: title + year, title, originalTitle, year, coverUrl: null, creators: [], totalUnits: null, overview: null, genres: [],
});

describe("pickLetterboxdMatch", () => {
  const results = [movie("Dune", 1984), movie("Dune", 2021), movie("Dune: Part Two", 2024), movie("Le Fabuleux Destin", 2001, "Amélie")];

  it("needs the same title and a year within one", () => {
    expect(pickLetterboxdMatch({ name: "Dune", year: 2021 }, results)?.year).toBe(2021);
    expect(pickLetterboxdMatch({ name: "dune", year: 1985 }, results)?.year).toBe(1984);
    expect(pickLetterboxdMatch({ name: "Dune", year: 2010 }, results)).toBeNull();
    expect(pickLetterboxdMatch({ name: "Amelie", year: 2001 }, results)?.title).toBe("Le Fabuleux Destin");
    expect(pickLetterboxdMatch({ name: "Dun", year: 2021 }, results)).toBeNull();
  });
});

describe("letterboxdEntry", () => {
  it("makes a completed or planned entry", () => {
    const row = { name: "Heat", year: 1995, rating: 5, watchedDate: "2026-02-02", rewatch: false, planned: false };
    expect(letterboxdEntry(row, movie("Heat", 1995))).toMatchObject({ status: "completed", rating: 5, finishedAt: "2026-02-02" });
    expect(letterboxdEntry({ ...row, planned: true }, movie("Heat", 1995)).status).toBe("planned");
  });
});

describe("matchLetterboxdRows", () => {
  it("looks each film up once, in batches, and lists the misses", async () => {
    const rows = parseLetterboxdCsv("Name,Year,Rating\nHeat,1995,3\nUp,2009,4\nHeat,1995,5\n", "ratings.csv")!;
    const asked: string[][] = [];
    const steps: number[] = [];
    const answer = await matchLetterboxdRows(
      rows,
      async (films) => {
        asked.push(films.map((f) => f.name));
        return films.map((f) => (f.name === "Heat" ? movie("Heat", 1995) : null));
      },
      (done) => steps.push(done),
    );
    expect(asked).toEqual([["Heat", "Up"]]);
    expect(steps).toEqual([0]);
    expect(answer.entries).toHaveLength(1);
    expect(answer.entries[0].rating).toBe(5); // the later row won
    expect(answer.unmatched).toEqual(["Up (2009)"]);
  });
});

// Edge cases found in the Dec 2026 bug hunt.
describe("parseLetterboxdCsv edge cases", () => {
  it("reads quoted names with commas, rounds odd ratings to half stars, and ignores bad years", () => {
    const text = 'Name,Year,Rating\n"Crouching Tiger, Hidden Dragon",2000,4.3\nOld,1700,0\nNoYear,,6\n';
    expect(parseLetterboxdCsv(text, "ratings.csv")).toEqual([
      { name: "Crouching Tiger, Hidden Dragon", year: 2000, rating: 4.5, watchedDate: null, rewatch: false, planned: false },
      { name: "Old", year: null, rating: null, watchedDate: null, rewatch: false, planned: false },
      { name: "NoYear", year: null, rating: 5, watchedDate: null, rewatch: false, planned: false },
    ]);
  });

  it("gives an empty list for a header-only file and null for an empty one", () => {
    expect(parseLetterboxdCsv("Name,Year\n", "watched.csv")).toEqual([]);
    expect(parseLetterboxdCsv("", "watched.csv")).toBeNull();
  });

  it("finds columns whatever their order or case", () => {
    expect(parseLetterboxdCsv("year,NAME\n1995,Heat\n", "watched.csv")?.[0]).toMatchObject({ name: "Heat", year: 1995 });
  });
});
