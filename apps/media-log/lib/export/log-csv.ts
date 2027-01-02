// "Download my log": turns everything you logged into one CSV file that opens
// in Excel, Numbers or Google Sheets. Pure functions (no database, no browser),
// tested in log-csv.test.ts. The button that loads your logs and starts the
// download is ExportSection in components/SettingsView.tsx.
//
// Why it matters: the imports (lib/import/) let people bring their history IN.
// This lets them take it OUT again, so trying the app never traps their data.
// It's also a backup you can keep on your own computer: lib/import/backup.ts puts it back.
//
// This is the mirror of lib/import/csv.ts: that file READS quoted cells, this
// one WRITES them.

import type { ListWithItems, LogWithMedia } from "../media/types";

/** The columns, in order. One row per log, newest first (like getLogsForUser). */
export const EXPORT_COLUMNS = [
  "Type",
  "Title",
  "Year",
  "Creators",
  "Status",
  "Rating",
  "Progress",
  "Progress unit",
  "Started",
  "Finished",
  "Rewatch",
  "Review",
  "Logged at",
  "Source",
  "Source id",
  // The last three are for putting the file back (lib/import/backup.ts).
  "Total units",
  "Genres",
  "Cover",
] as const;

/**
 * Writes one cell so a spreadsheet reads it back as the same text.
 *
 * - null becomes an empty cell.
 * - A cell with a comma, a double quote or a line break goes inside "quotes",
 *   and each " inside becomes "" (the same rule parseCsv undoes).
 * - A text that starts with = + - @, a tab or a carriage return gets a ' in
 *   front. Excel would otherwise run it as a formula, and titles come from
 *   outside sites (TMDB, Open Library...), so we never let one become a
 *   formula. The price: a review starting with "-" shows as "'-..." in the file.
 */
export function csvCell(value: string | number | boolean | null): string {
  if (value === null) return "";
  // Numbers and true/false can't hold commas or formulas: write them as they are.
  if (typeof value !== "string") return String(value);
  // "'*": a text that already starts with ' and then = gets one more ', so reading it back gives the same text.
  const safe = /^'*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

/** The cells of one log, in the same order as EXPORT_COLUMNS. */
function logRow(log: LogWithMedia): (string | number | boolean | null)[] {
  return [
    log.media.type,
    log.media.title,
    log.media.year,
    // Several creators share one cell, split by "; " (a comma would look like a new column to a person reading it).
    log.media.creators.length > 0 ? log.media.creators.join("; ") : null,
    log.status,
    log.rating,
    log.progress,
    log.progress_unit,
    log.started_at,
    log.finished_at,
    log.rewatch ? "yes" : "no",
    log.review_text,
    log.created_at,
    log.media.source,
    log.media.source_id,
    log.media.total_units,
    log.media.genres.length > 0 ? log.media.genres.join("; ") : null,
    log.media.cover_url,
  ];
}

/**
 * The whole file as text.
 * Starts with a BOM (an invisible "this is UTF-8" mark) so Excel shows accents
 * in titles like "Amélie" correctly. Lines end with \r\n, as the CSV standard asks.
 */
export function logsToCsv(logs: LogWithMedia[]): string {
  return toCsv(EXPORT_COLUMNS, logs.map(logRow));
}

/** The columns of the second file, your lists: one row per title in a list. */
export const LIST_COLUMNS = [
  "List",
  "Description",
  "Public",
  "List id", // two lists may have the same name: this keeps them apart
  "Type",
  "Title",
  "Year",
  "Creators",
  "Source",
  "Source id",
  "Total units",
  "Genres",
  "Cover",
] as const;

/** Oldest list first, titles in their order. An empty list is one row with nothing after "List id". */
export function listsToCsv(lists: ListWithItems[]): string {
  const rows = [...lists].reverse().flatMap((list) => {
    const start = [list.title, list.description, list.is_public ? "yes" : "no", list.id];
    if (list.items.length === 0) return [[...start, ...Array<null>(LIST_COLUMNS.length - start.length).fill(null)]];
    return list.items.map(({ media }) => [
      ...start,
      media.type,
      media.title,
      media.year,
      media.creators.join("; "),
      media.source,
      media.source_id,
      media.total_units,
      media.genres.join("; "),
      media.cover_url,
    ]);
  });
  return toCsv(LIST_COLUMNS, rows);
}

function toCsv(columns: readonly string[], rows: (string | number | boolean | null)[][]): string {
  const lines = [columns.join(","), ...rows.map((row) => row.map(csvCell).join(","))];
  return "" + lines.join("\r\n") + "\r\n";
}

/** "media-log-amasten-2026-12-11.csv" ("media-log-lists-..." for the lists). `today` is a local "YYYY-MM-DD" day. */
export function exportFileName(username: string | null, today: string, kind: "log" | "lists" = "log"): string {
  const start = kind === "lists" ? "media-log-lists" : "media-log";
  // Keep only safe file-name characters, in case a name ever has something odd.
  const name = (username ?? "").toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return name ? `${start}-${name}-${today}.csv` : `${start}-${today}.csv`;
}
