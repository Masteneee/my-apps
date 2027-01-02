// "Restore my log": reads back the CSV that Settings > Download my log makes
// (lib/export/log-csv.ts). The file is read IN YOUR BROWSER, and it already
// holds each title's catalog id, so there is nothing to look up.
//
// Why it matters: a backup is only a backup if you can put it back. It's also
// how a log made in demo mode (saved in one browser) moves to a real account.
// Pure functions, tested in backup.test.ts.

import { parseCacheRequest } from "../media/cache-item";
import { isOptimizableCover } from "../media/covers";
import { diaryDate } from "../media/diary";
import { isProgressUnit } from "../media/progress";
import { mediaItemKey, mediaResultKey } from "../media/recommend";
import type { LogWithMedia } from "../media/types";
import { isLogStatus, localToday } from "../media/validation";
import { parseCsv } from "./csv";
import { cleanEntry, toStars, type ImportEntry, type ImportPlan } from "./plan";

/** Undoes the ' that csvCell() puts in front of a text that looks like a formula. */
function plainText(cell: string): string {
  return /^'+[=+\-@\t\r]/.test(cell) ? cell.slice(1) : cell;
}

/** "Denis Villeneuve; Someone Else" -> two names. Empty -> []. */
function splitNames(cell: string): string[] {
  return plainText(cell)
    .split(";")
    .map((name) => name.trim())
    .filter(Boolean);
}

/** A number above 0, or null (an empty cell gives 0, text gives NaN). */
function positive(cell: string): number | null {
  const value = Number(cell);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Reads the file. Null when it isn't one of ours (a column we need is missing).
 * A row we can't use (unknown type or status, no id) goes in `unmatched`, so
 * the preview says so instead of dropping it silently.
 */
export function parseBackupCsv(text: string): { entries: ImportEntry[]; unmatched: string[] } | null {
  const [header, ...rows] = parseCsv(text);
  if (!header) return null;
  // Columns are found by NAME, so files saved before "Cover" and "Genres" existed still work.
  const column = new Map(header.map((name, index) => [name.trim(), index]));
  if (!["Type", "Title", "Status", "Source", "Source id"].every((name) => column.has(name))) return null;

  const entries: ImportEntry[] = [];
  const unmatched: string[] = [];
  for (const row of rows) {
    const cell = (name: string) => row[column.get(name) ?? -1] ?? "";
    const title = plainText(cell("Title")).trim();
    const status = cell("Status");
    // The same check our server does on "which title is this?": known type, known source, short id.
    const ref = parseCacheRequest({ type: cell("Type"), source: cell("Source"), sourceId: plainText(cell("Source id")) });
    if (!title || !ref || !isLogStatus(status)) {
      unmatched.push(title || "A row with no title");
      continue;
    }
    const unit = cell("Progress unit");
    const loggedAt = new Date(cell("Logged at"));
    // A restored log is saved today. Without a finished date the diary would put it
    // under today too, so we use the day it was first logged, like the diary did.
    const loggedDay = Number.isNaN(loggedAt.getTime()) ? null : localToday(loggedAt);
    const cover = cell("Cover");
    entries.push({
      media: {
        ...ref,
        title,
        originalTitle: null,
        year: positive(cell("Year")),
        // Anyone can edit a CSV: only keep a picture from the sites our covers come from.
        coverUrl: isOptimizableCover(cover) ? cover : null,
        creators: splitNames(cell("Creators")),
        totalUnits: positive(cell("Total units")),
        overview: null,
        genres: splitNames(cell("Genres")),
      },
      status,
      rating: toStars(Number(cell("Rating")), 5),
      progress: positive(cell("Progress")),
      progressUnit: isProgressUnit(unit) ? unit : null,
      finishedAt: cell("Finished") || loggedDay,
      rewatch: cell("Rewatch") === "yes",
      reviewText: plainText(cell("Review")),
    });
  }
  return { entries, unmatched };
}

/** Takes one away from a counter. False when there was none left. */
function takeOne(counts: Map<string, number>, key: string): boolean {
  const left = counts.get(key) ?? 0;
  if (left === 0) return false;
  counts.set(key, left - 1);
  return true;
}

/**
 * What to add back. Unlike the other imports, the same title may be in the file
 * several times on purpose (each rewatch is its own log), so "you have this title"
 * isn't enough: each row is paired with one log in your diary.
 * - A finished row needs a log of the same title finished the SAME DAY.
 * - Any other row ("Reading", "Want to play"...) pairs with any log left over: you've
 *   probably finished it since the backup, and the old "Reading" shouldn't come back.
 * Restoring the same file twice adds nothing.
 */
export function planRestore(entries: readonly ImportEntry[], myLogs: readonly LogWithMedia[], today: string = localToday()): ImportPlan {
  const finished = new Map<string, number>(); // "title|day" -> finished logs not paired yet
  const all = new Map<string, number>(); // title -> logs of any kind not paired yet
  const addOne = (counts: Map<string, number>, key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
  for (const log of myLogs) {
    const key = mediaItemKey(log.media);
    addOne(all, key);
    if (log.status === "completed") addOne(finished, `${key}|${diaryDate(log)}`);
  }

  const paired = new Set<ImportEntry>();
  // Finished rows choose first, because they are the picky ones.
  for (const entry of entries) {
    if (entry.status !== "completed") continue;
    const key = mediaResultKey(entry.media);
    // cleanEntry drops a date that can't be right; the save then counts as today.
    const day = cleanEntry(entry, today).finishedAt ?? today;
    if (takeOne(finished, `${key}|${day}`)) {
      takeOne(all, key);
      paired.add(entry);
    }
  }
  for (const entry of entries) {
    if (entry.status !== "completed" && takeOne(all, mediaResultKey(entry.media))) paired.add(entry);
  }

  // The file is newest first. Oldest first here, so the last log saved is the
  // newest one ("your latest log" of a title is what its page shows).
  const oldestFirst = [...entries].reverse();
  return {
    toAdd: oldestFirst.filter((entry) => !paired.has(entry)),
    alreadyLogged: oldestFirst.filter((entry) => paired.has(entry)),
  };
}
