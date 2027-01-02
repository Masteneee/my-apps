// Letterboxd import. Letterboxd lets you download your data (Settings > Import
// & Export > Export your data): a .zip with CSV files. Unzip it and pick
// diary.csv, ratings.csv, watched.csv or watchlist.csv here.
//
// The file is read IN YOUR BROWSER (nothing is uploaded). Only the film names
// and years go to our server, a few at a time, to find each film on TMDB.
// Pure functions, tested in letterboxd.test.ts.

import { normalizeText } from "../sources/shared";
import type { MediaResult } from "../media/types";
import { RATING_MAX, RATING_MIN } from "../media/validation";
import { CSV_ROWS_MAX, parseCsv } from "./csv";
import { matchInBatches, type MatchBatch, type MatchQuery } from "./match";
import type { ImportEntry } from "./plan";

/** One film from the CSV, before we know which TMDB film it is. */
export type LetterboxdRow = {
  name: string;
  year: number | null;
  rating: number | null; // Letterboxd already uses half stars, 0.5 to 5
  watchedDate: string | null; // "YYYY-MM-DD" (diary.csv only)
  rewatch: boolean;
  planned: boolean; // from watchlist.csv
};

/** Plenty for most people, and keeps one import from running for an hour. */
export const LETTERBOXD_ROWS_MAX = CSV_ROWS_MAX;
const NAME_MAX = 200;

function cleanRating(text: string | undefined): number | null {
  const value = Number(text);
  if (!text || !Number.isFinite(value) || value <= 0) return null;
  const halves = Math.round(value * 2) / 2;
  return Math.min(RATING_MAX, Math.max(RATING_MIN, halves));
}

function cleanDate(text: string | undefined): string | null {
  return text && /^\d{4}-\d{2}-\d{2}$/.test(text.trim()) ? text.trim() : null;
}

/**
 * Reads one Letterboxd CSV. Columns are found by their header names, so the
 * order doesn't matter. watchlist.csv (by file name) becomes "want to watch".
 * Returns null when the file has no "Name" column (not a Letterboxd file).
 */
export function parseLetterboxdCsv(text: string, fileName: string): LetterboxdRow[] | null {
  const [header, ...rows] = parseCsv(text);
  if (!header) return null;
  const col = (name: string) => header.findIndex((h) => h.trim().toLowerCase() === name);
  const nameAt = col("name");
  if (nameAt === -1) return null;
  const yearAt = col("year");
  const ratingAt = col("rating");
  const watchedAt = col("watched date");
  const rewatchAt = col("rewatch");
  const planned = /watchlist/i.test(fileName);

  const out: LetterboxdRow[] = [];
  for (const cells of rows.slice(0, LETTERBOXD_ROWS_MAX)) {
    const name = (cells[nameAt] ?? "").trim().slice(0, NAME_MAX);
    if (!name) continue;
    const year = Number(cells[yearAt]);
    out.push({
      name,
      year: Number.isInteger(year) && year > 1800 && year < 2200 ? year : null,
      rating: planned ? null : cleanRating(cells[ratingAt]),
      watchedDate: planned ? null : cleanDate(cells[watchedAt]),
      rewatch: !planned && (cells[rewatchAt] ?? "").trim().toLowerCase() === "yes",
      planned,
    });
  }
  return out;
}

/**
 * The best TMDB movie for a row, or null. We'd rather skip a film than log the
 * wrong one, so the title must match exactly (ignoring case, accents and
 * punctuation) and the year must be within one (release dates differ by country).
 */
export function pickLetterboxdMatch(row: Pick<LetterboxdRow, "name" | "year">, results: readonly MediaResult[]): MediaResult | null {
  const wanted = normalizeText(row.name);
  const sameTitle = results.filter(
    (r) => r.type === "movie" && (normalizeText(r.title) === wanted || normalizeText(r.originalTitle) === wanted),
  );
  if (row.year === null) return sameTitle[0] ?? null;
  return sameTitle.find((r) => r.year !== null && Math.abs(r.year - row.year!) <= 1) ?? null;
}

/** A matched row in OUR words, ready for planImport. */
export function letterboxdEntry(row: LetterboxdRow, media: MediaResult): ImportEntry {
  return {
    media,
    status: row.planned ? "planned" : "completed",
    rating: row.rating,
    progress: null,
    finishedAt: row.watchedDate,
    rewatch: row.rewatch,
  };
}

/** Every row matched, MATCH_BATCH films per server call (see match.ts). */
export function matchLetterboxdRows(rows: readonly LetterboxdRow[], matchBatch: MatchBatch, report?: (done: number, total: number) => void) {
  return matchInBatches(rows, (row): MatchQuery => ({ name: row.name, year: row.year, author: null }), letterboxdEntry, matchBatch, report);
}

/** A made-up diary for "Try a demo list" (films that are in the saved TMDB sample). */
export const LETTERBOXD_DEMO_CSV = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
2026-01-04,Arrival,2016,,4.5,,,2026-01-03
2026-01-20,Whiplash,2014,,5,,,2026-01-19
2026-02-11,Dune: Part Two,2024,,4,,,2026-02-10
2026-03-02,Spirited Away,2001,,5,Yes,,2026-03-01
2026-03-15,A Film That Does Not Exist,2026,,3,,,2026-03-14
`;
