// Goodreads import. Goodreads lets you export your books (My Books > Import
// and export > Export Library) as one CSV file. It is read IN YOUR BROWSER;
// only titles, authors and years go to our server to find each book on
// Open Library. Pure functions, tested in goodreads.test.ts.

import { normalizeText } from "../sources/shared";
import type { LogStatus, MediaResult } from "../media/types";
import { CSV_ROWS_MAX, parseCsv } from "./csv";
import { matchInBatches, type MatchBatch, type MatchQuery } from "./match";
import { toStars, type ImportEntry } from "./plan";

export type GoodreadsRow = {
  title: string;
  author: string | null;
  year: number | null; // "Original Publication Year" (the first edition)
  rating: number | null; // Goodreads gives whole stars, 0 = not rated
  readDate: string | null; // "YYYY-MM-DD"
  status: LogStatus;
};

export const GOODREADS_ROWS_MAX = CSV_ROWS_MAX;
const NAME_MAX = 200;

/** Goodreads' three shelves -> our statuses. A custom shelf name means "read" there. */
const SHELF_STATUS: Record<string, LogStatus> = { "to-read": "planned", "currently-reading": "in_progress", read: "completed" };

/** "2024/03/15" (Goodreads' format) -> "2024-03-15". */
function cleanDate(text: string | undefined): string | null {
  const match = /^(\d{4})[/-](\d{2})[/-](\d{2})$/.exec((text ?? "").trim());
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

/** Reads goodreads_library_export.csv. Null when it has no "Title" and "Exclusive Shelf" columns. */
export function parseGoodreadsCsv(text: string): GoodreadsRow[] | null {
  const [header, ...rows] = parseCsv(text);
  if (!header) return null;
  const col = (name: string) => header.findIndex((h) => h.trim().toLowerCase() === name);
  const titleAt = col("title");
  const shelfAt = col("exclusive shelf");
  if (titleAt === -1 || shelfAt === -1) return null;
  const authorAt = col("author");
  const originalYearAt = col("original publication year");
  const publishedYearAt = col("year published");
  const ratingAt = col("my rating");
  const readAt = col("date read");

  const out: GoodreadsRow[] = [];
  for (const cells of rows.slice(0, GOODREADS_ROWS_MAX)) {
    const title = (cells[titleAt] ?? "").trim().slice(0, NAME_MAX);
    if (!title) continue;
    const shelf = (cells[shelfAt] ?? "").trim();
    // Object.hasOwn, not just SHELF_STATUS[shelf]: every object also "has" constructor,
    // toString... (inherited from Object), so a shelf called "constructor" gave a function.
    const status = Object.hasOwn(SHELF_STATUS, shelf) ? SHELF_STATUS[shelf] : "completed";
    // The first edition's year when the row has it, otherwise this edition's year.
    // Real exports often leave "Original Publication Year" empty for some books, so
    // the choice is made per row ("||": an empty cell gives "", which is falsy).
    const year = Number((cells[originalYearAt] ?? "").trim() || cells[publishedYearAt]);
    out.push({
      title,
      author: (cells[authorAt] ?? "").trim().slice(0, NAME_MAX) || null,
      year: Number.isInteger(year) && year > 1800 && year < 2200 ? year : null,
      rating: status === "planned" ? null : toStars(Number(cells[ratingAt]), 5),
      readDate: status === "completed" ? cleanDate(cells[readAt]) : null,
      status,
    });
  }
  return out;
}

/**
 * The part of a book title worth comparing: "The Way of Kings (The Stormlight
 * Archive, #1)" -> "the way of kings", and "Sapiens: A Brief History" -> "sapiens".
 * Catalogs write series and subtitles differently, so we leave them out.
 */
export function mainTitle(title: string): string {
  return normalizeText(title.replace(/\s*\([^)]*#[^)]*\)\s*$/, "").split(":")[0]);
}

/** Endings of a name that are not the family name. */
const NAME_SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv"]);

/**
 * The best Open Library book for a row, or null: same main title, and the
 * author's last name among the book's authors. A year that matches wins a tie
 * (Open Library often has the same book twice).
 */
export function pickGoodreadsMatch(query: MatchQuery, results: readonly MediaResult[]): MediaResult | null {
  const wanted = mainTitle(query.name);
  // "Kurt Vonnegut Jr." -> "vonnegut", not "jr": catalogs often leave the Jr./III out.
  const lastName = normalizeText(query.author).split(" ").filter((word) => !NAME_SUFFIXES.has(word)).pop() ?? "";
  const books = results.filter(
    (r) =>
      r.type === "book" &&
      mainTitle(r.title) === wanted &&
      (!lastName || r.creators.some((name) => normalizeText(name).split(" ").includes(lastName))),
  );
  return books.find((b) => query.year !== null && b.year === query.year) ?? books[0] ?? null;
}

/** What the server searches for: the main title alone (the catalog search is by title). */
export function goodreadsQuery(row: GoodreadsRow): MatchQuery {
  return { name: row.title, year: row.year, author: row.author };
}

export function goodreadsEntry(row: GoodreadsRow, media: MediaResult): ImportEntry {
  return { media, status: row.status, rating: row.rating, progress: null, finishedAt: row.readDate, rewatch: false };
}

export function matchGoodreadsRows(rows: readonly GoodreadsRow[], matchBatch: MatchBatch, report?: (done: number, total: number) => void) {
  return matchInBatches(rows, goodreadsQuery, goodreadsEntry, matchBatch, report);
}

/** A made-up export for "Try a demo list" (books that are in the saved Open Library sample). */
export const GOODREADS_DEMO_CSV = `Book Id,Title,Author,My Rating,Original Publication Year,Date Read,Exclusive Shelf
1,"Dune (Dune, #1)",Frank Herbert,5,1965,2026/01/12,read
2,Project Hail Mary,Andy Weir,4,2021,2026/02/20,read
3,The Hobbit,J.R.R. Tolkien,0,1937,,currently-reading
4,The Last Wish,Andrzej Sapkowski,0,1993,,to-read
5,A Book That Does Not Exist,Nobody,3,2020,2026/03/01,read
`;
