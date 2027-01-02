// Importing from other apps (AniList now, Steam next): the parts every import
// shares. Each importer turns its app's list into ImportEntry objects; this
// file decides what to add, what to skip, and turns an entry into the same
// NewLogInput the "Log it" form sends (so the same checks apply).
// Pure functions, tested in plan.test.ts.

import { mediaItemKey, mediaResultKey } from "../media/recommend";
import type { LogStatus, LogWithMedia, MediaResult, NewLogInput, ProgressUnit } from "../media/types";
import { isValidDate, localToday, RATING_MAX, RATING_MIN } from "../media/validation";

/** One title from another app, already in OUR words (status, stars...). */
export type ImportEntry = {
  media: MediaResult;
  status: LogStatus;
  rating: number | null; // 0.5 to 5, half stars
  progress: number | null; // episodes, chapters, hours...
  finishedAt: string | null; // "YYYY-MM-DD"
  rewatch: boolean;
  // Only our own backup file has these three (lib/import/backup.ts).
  loggedAt?: string | null;
  reviewText?: string;
  progressUnit?: ProgressUnit | null; // missing = the type's usual unit
};

/**
 * Any score -> our half stars. `outOf` is the other app's maximum (AniList 100).
 * 0 means "not rated" everywhere, so it gives null. 87/100 -> 4.5 (rounded to the nearest half).
 */
export function toStars(score: number | null | undefined, outOf: number): number | null {
  if (!score || score <= 0 || !Number.isFinite(score)) return null;
  const stars = Math.round((score / outOf) * RATING_MAX * 2) / 2;
  return Math.min(RATING_MAX, Math.max(RATING_MIN, stars));
}

/**
 * Makes an entry pass our own rules (lib/media/validation.ts), instead of
 * failing the whole import on one odd value:
 * - "want to watch" has no rating and no progress;
 * - progress can't be more than the total (AniList sometimes counts past it);
 * - movies have no progress;
 * - a finished date must be a real day, and not after `today` (your local "YYYY-MM-DD").
 */
export function cleanEntry(entry: ImportEntry, today: string = localToday()): ImportEntry {
  const planned = entry.status === "planned";
  const total = entry.media.totalUnits;
  let progress = planned || entry.media.type === "movie" ? null : entry.progress;
  // Round hours FIRST: 2 minutes on Steam is 0.03 h, which becomes 0.0, and the
  // next line then treats it like any other 0 (no progress).
  if (progress !== null && entry.media.type === "game") progress = Math.round(progress * 10) / 10; // hours: one decimal
  // "!(progress > 0)" is true for 0, negatives AND NaN (NaN > 0 is false), so odd values become "no progress".
  if (progress !== null && !(progress > 0)) progress = null;
  // (Not for a percentage: 45% of a 30-page comic is fine, it isn't page 45.)
  const countsToTotal = entry.media.type !== "game" && entry.progressUnit !== "percent";
  if (progress !== null && total !== null && countsToTotal) progress = Math.min(progress, total);
  // A date that isn't a real day ("2024-02-30") or is after today would make the save
  // fail: drop it, keep the rest. ("YYYY-MM-DD" texts compare in date order.)
  const finishedAt =
    entry.status === "completed" && entry.finishedAt && isValidDate(entry.finishedAt) && entry.finishedAt <= today
      ? entry.finishedAt
      : null;
  return {
    ...entry,
    rating: planned ? null : entry.rating,
    progress,
    finishedAt,
    rewatch: entry.status === "completed" && entry.rewatch,
  };
}

/** Same as the form: an entry becomes the input addLog() checks and saves. */
export function toLogInput(entry: ImportEntry, today: string = localToday()): NewLogInput {
  const clean = cleanEntry(entry, today);
  return {
    media: clean.media,
    status: clean.status,
    rating: clean.rating,
    reviewText: clean.reviewText ?? "",
    finishedAt: clean.finishedAt,
    rewatch: clean.rewatch,
    progress: clean.progress,
    loggedAt: clean.loggedAt ?? null,
    progressUnit: clean.progressUnit ?? null, // null = the type's usual unit: episodes, chapters, hours
  };
}

export type ImportPlan = {
  toAdd: ImportEntry[];
  /** Already in your diary: we never add a second copy. */
  alreadyLogged: ImportEntry[];
};

/** Splits what's new from what you already logged. Duplicates inside the import count once. */
export function planImport(entries: readonly ImportEntry[], myLogs: readonly LogWithMedia[]): ImportPlan {
  const logged = new Set(myLogs.map((log) => mediaItemKey(log.media)));
  const seen = new Set<string>();
  const toAdd: ImportEntry[] = [];
  const alreadyLogged: ImportEntry[] = [];
  for (const entry of entries) {
    const key = mediaResultKey(entry.media);
    if (seen.has(key)) continue;
    seen.add(key);
    (logged.has(key) ? alreadyLogged : toAdd).push(entry);
  }
  return { toAdd, alreadyLogged };
}

/** "12 anime, 30 manga" for the preview. */
export function countLabel(entries: readonly ImportEntry[]): string {
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.media.type, (counts.get(e.media.type) ?? 0) + 1);
  const words: Record<string, [string, string]> = {
    album: ["album", "albums"],
    anime: ["anime", "anime"],
    manga: ["manga", "manga"],
    game: ["game", "games"],
    movie: ["movie", "movies"],
    series: ["series", "series"],
    book: ["book", "books"],
  };
  return [...counts].map(([type, n]) => `${n} ${n === 1 ? words[type][0] : words[type][1]}`).join(", ") || "nothing";
}
