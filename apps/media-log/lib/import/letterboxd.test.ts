import { describe, expect, it } from "vitest";
import type { MediaResult } from "../media/types";
import { cleanMatchRequest, letterboxdEntry, matchLetterboxdRows, parseCsv, parseLetterboxdCsv, pickLetterboxdMatch } from "./letterboxd";

describe("parseCsv", () => {
  it("handles quotes, commas and line breaks inside a cell", () => {
    const text = '﻿Name,Year\r\n"Crouching Tiger, Hidden Dragon",2000\n"Say ""Hi""",1999\n"Two\nlines",2001\n';
    expect(parseCsv(text)).toEqual([
      ["Name", "Year"],
      ["Crouching Tiger, Hidden Dragon", "2000"],
      ['Say "Hi"', "1999"],
      ["Two\nlines", "2001"],
    ]);
  });
});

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

describe("letterboxdEntry and cleanMatchRequest", () => {
  it("makes a completed or planned entry", () => {
    const row = { name: "Heat", year: 1995, rating: 5, watchedDate: "2026-02-02", rewatch: false, planned: false };
    expect(letterboxdEntry(row, movie("Heat", 1995))).toMatchObject({ status: "completed", rating: 5, finishedAt: "2026-02-02" });
    expect(letterboxdEntry({ ...row, planned: true }, movie("Heat", 1995)).status).toBe("planned");
  });

  it("only accepts a short list of names and years", () => {
    expect(cleanMatchRequest({ films: [{ name: "Heat", year: 1995 }, { name: "Up", year: null }] })).toHaveLength(2);
    expect(cleanMatchRequest({ films: [] })).toBeNull();
    expect(cleanMatchRequest({ films: Array.from({ length: 21 }, () => ({ name: "A", year: null })) })).toBeNull();
    expect(cleanMatchRequest({ films: [{ name: "Heat", year: "1995" }] })).toBeNull();
    expect(cleanMatchRequest("nope")).toBeNull();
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
