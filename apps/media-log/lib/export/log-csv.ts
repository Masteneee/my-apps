// "Download my log": turns everything you logged into one CSV file that opens
// in Excel, Numbers or Google Sheets. Pure functions (no database, no browser),
// tested in log-csv.test.ts. The button that loads your logs and starts the
// download is ExportSection in components/SettingsView.tsx.
//
// Why it matters: the imports (lib/import/) let people bring their history IN.
// This lets them take it OUT again, so trying the app never traps their data.
// It's also a backup you can keep on your own computer.
//
// This is the mirror of lib/import/csv.ts: that file READS quoted cells, this
// one WRITES them.

import type { LogWithMedia } from "../media/types";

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
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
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
  ];
}

/**
 * The whole file as text.
 * Starts with a BOM (an invisible "this is UTF-8" mark) so Excel shows accents
 * in titles like "Amélie" correctly. Lines end with \r\n, as the CSV standard asks.
 */
export function logsToCsv(logs: LogWithMedia[]): string {
  const lines = [EXPORT_COLUMNS.join(","), ...logs.map((log) => logRow(log).map(csvCell).join(","))];
  return "" + lines.join("\r\n") + "\r\n";
}

/** "media-log-amasten-2026-12-11.csv". `today` is a local "YYYY-MM-DD" day. */
export function exportFileName(username: string | null, today: string): string {
  // Keep only safe file-name characters, in case a name ever has something odd.
  const name = (username ?? "").toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return name ? `media-log-${name}-${today}.csv` : `media-log-${today}.csv`;
}
