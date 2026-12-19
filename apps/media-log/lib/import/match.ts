// The shared part of the FILE imports (Letterboxd, Goodreads): the browser
// reads the file, then sends names to POST /api/import/match a batch at a
// time, and the server finds each one in a catalog (TMDB or Open Library).
// Pure functions, tested in match.test.ts.

import { normalizeText } from "../sources/shared";
import type { MediaResult } from "../media/types";
import type { ImportEntry } from "./plan";

/** Titles sent to the server per call (each one is one catalog search). */
export const MATCH_BATCH = 20;
const NAME_MAX = 200;

/** What the server needs to find one title. `author` is for books only. */
export type MatchQuery = { name: string; year: number | null; author: string | null };
export type MatchType = "movie" | "book";

/** One batch sent to the server, and what it found (null = no match), same order. */
export type MatchBatch = (items: MatchQuery[]) => Promise<(MediaResult | null)[]>;

const isYear = (year: unknown) => Number.isInteger(year) && (year as number) > 1800 && (year as number) < 2200;
const isText = (text: unknown) => typeof text === "string" && text.trim() !== "" && text.length <= NAME_MAX;

/** Checks what the browser sent: { type, items: [{ name, year, author }] }, one batch at most. */
export function cleanMatchRequest(body: unknown): { type: MatchType; items: MatchQuery[] } | null {
  if (typeof body !== "object" || body === null) return null;
  const { type, items } = body as { type?: unknown; items?: unknown };
  if (type !== "movie" && type !== "book") return null;
  if (!Array.isArray(items) || items.length === 0 || items.length > MATCH_BATCH) return null;
  const out: MatchQuery[] = [];
  for (const item of items) {
    if (typeof item !== "object" || item === null) return null;
    const { name, year, author } = item as Record<string, unknown>;
    if (!isText(name) || !(year === null || isYear(year)) || !(author === null || isText(author))) return null;
    out.push({ name: (name as string).trim(), year: year as number | null, author: author === null ? null : (author as string).trim() });
  }
  return { type, items: out };
}

/**
 * Matches every row, MATCH_BATCH at a time, and says how far it got.
 * The same title twice (a rewatch, a reread) is looked up once; the LAST row
 * wins, because exports go oldest to newest.
 * `matchBatch` is a parameter so tests don't need a server.
 */
export async function matchInBatches<Row>(
  rows: readonly Row[],
  toQuery: (row: Row) => MatchQuery,
  toEntry: (row: Row, media: MediaResult) => ImportEntry,
  matchBatch: MatchBatch,
  report: (done: number, total: number) => void = () => {},
): Promise<{ entries: ImportEntry[]; unmatched: string[] }> {
  const unique = new Map<string, Row>();
  for (const row of rows) {
    const q = toQuery(row);
    unique.set(`${normalizeText(q.name)}|${q.year ?? ""}|${normalizeText(q.author)}`, row);
  }
  const list = [...unique.values()];

  const entries: ImportEntry[] = [];
  const unmatched: string[] = [];
  for (let start = 0; start < list.length; start += MATCH_BATCH) {
    report(start, list.length);
    const batch = list.slice(start, start + MATCH_BATCH);
    const queries = batch.map(toQuery);
    const found = await matchBatch(queries);
    batch.forEach((row, i) => {
      const media = found[i];
      if (media) entries.push(toEntry(row, media));
      else unmatched.push(queries[i].year ? `${queries[i].name} (${queries[i].year})` : queries[i].name);
    });
  }
  return { entries, unmatched };
}

/**
 * Reads the server's answer to one batch (POST /api/import/match).
 * The body is read as text first, then parsed in a try: an error page from
 * the server or the host is HTML, and response.json() would throw a message
 * meant for programmers ("Unexpected token '<'...").
 */
export async function readMatchAnswer(response: Response): Promise<(MediaResult | null)[]> {
  let answer: { matches?: unknown; error?: unknown } | null = null;
  try {
    answer = JSON.parse(await response.text());
  } catch {
    throw new Error(`Couldn't match the titles (error ${response.status}). Try again in a minute.`);
  }
  if (response.ok && Array.isArray(answer?.matches)) return answer.matches as (MediaResult | null)[];
  throw new Error(typeof answer?.error === "string" && answer.error ? answer.error : "Couldn't match the titles.");
}
