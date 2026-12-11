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
export const LETTERBOXD_ROWS_MAX = 3000;
/** Films sent to the server per request (each one is a TMDB search). */
export const LETTERBOXD_BATCH = 20;
export const LETTERBOXD_NAME_MAX = 200;

/**
 * A small CSV reader (RFC 4180): commas between cells, and a cell in "double
 * quotes" may hold commas, line breaks and "" (one quote). Film names like
 * "Crouching Tiger, Hidden Dragon" need this: splitting on commas would break them.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const clean = text.replace(/^﻿/, ""); // some files start with an invisible "BOM" character
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (quoted) {
      if (char === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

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
    const name = (cells[nameAt] ?? "").trim().slice(0, LETTERBOXD_NAME_MAX);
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

/** Checks what the browser sent the server: [{ name, year }], at most one batch. */
export function cleanMatchRequest(body: unknown): { name: string; year: number | null }[] | null {
  if (typeof body !== "object" || body === null) return null;
  const films = (body as { films?: unknown }).films;
  if (!Array.isArray(films) || films.length === 0 || films.length > LETTERBOXD_BATCH) return null;
  const out: { name: string; year: number | null }[] = [];
  for (const film of films) {
    if (typeof film !== "object" || film === null) return null;
    const { name, year } = film as { name?: unknown; year?: unknown };
    if (typeof name !== "string" || !name.trim() || name.length > LETTERBOXD_NAME_MAX) return null;
    if (year !== null && !(Number.isInteger(year) && (year as number) > 1800 && (year as number) < 2200)) return null;
    out.push({ name: name.trim(), year: year as number | null });
  }
  return out;
}

/** One batch of names sent to the server, and the films it found (null = no match), same order. */
export type MatchBatch = (films: { name: string; year: number | null }[]) => Promise<(MediaResult | null)[]>;

/**
 * Matches every row, LETTERBOXD_BATCH at a time, and says how far it got.
 * The same film twice (a rewatch in diary.csv) is looked up once; the LAST
 * row wins, because diary.csv goes oldest to newest.
 * `matchBatch` is a parameter so tests don't need a server.
 */
export async function matchLetterboxdRows(
  rows: readonly LetterboxdRow[],
  matchBatch: MatchBatch,
  report: (done: number, total: number) => void = () => {},
): Promise<{ entries: ImportEntry[]; unmatched: string[] }> {
  const unique = new Map<string, LetterboxdRow>();
  for (const row of rows) unique.set(`${normalizeText(row.name)}|${row.year ?? ""}`, row);
  const list = [...unique.values()];

  const entries: ImportEntry[] = [];
  const unmatched: string[] = [];
  for (let start = 0; start < list.length; start += LETTERBOXD_BATCH) {
    report(start, list.length);
    const batch = list.slice(start, start + LETTERBOXD_BATCH);
    const found = await matchBatch(batch.map(({ name, year }) => ({ name, year })));
    batch.forEach((row, i) => {
      const media = found[i];
      if (media) entries.push(letterboxdEntry(row, media));
      else unmatched.push(row.year ? `${row.name} (${row.year})` : row.name);
    });
  }
  return { entries, unmatched };
}

/** A made-up diary for "Try a demo list" (films that are in the saved TMDB sample). */
export const LETTERBOXD_DEMO_CSV = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
2026-01-04,Arrival,2016,,4.5,,,2026-01-03
2026-01-20,Whiplash,2014,,5,,,2026-01-19
2026-02-11,Dune: Part Two,2024,,4,,,2026-02-10
2026-03-02,Spirited Away,2001,,5,Yes,,2026-03-01
2026-03-15,A Film That Does Not Exist,2026,,3,,,2026-03-14
`;
