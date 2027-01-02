// Finding things on a profile's shelf: the search box and the status buttons
// (components/ProfileView.tsx), and "What next?" on the home screen.
// Pure functions, tested in shelf.test.ts.

import { normalizeText } from "../sources/shared";
import { latestLogPerItem } from "./display";
import type { LogStatus, LogWithMedia } from "./types";

/** The status buttons, in the order you'd live them. The words fit every type (movie, book, game). */
export const SHELF_STATUSES: { value: LogStatus; label: string }[] = [
  { value: "planned", label: "Want to" },
  { value: "in_progress", label: "In progress" },
  { value: "completed", label: "Finished" },
  { value: "paused", label: "Paused" },
  { value: "dropped", label: "Dropped" },
];

/**
 * Keeps the logs whose title or creator holds EVERY word you typed, in any order,
 * ignoring accents and capitals: "villeneuve dune" finds Dune, "amelie" finds Amélie.
 * `status` null = any status.
 */
export function filterShelf(logs: readonly LogWithMedia[], query: string, status: LogStatus | null): LogWithMedia[] {
  const words = normalizeText(query).split(" ").filter(Boolean);
  // You typed something, but only signs ("???"): that matches nothing, not everything.
  if (query.trim() && words.length === 0) return [];
  return logs.filter((log) => {
    if (status && log.status !== status) return false;
    const text = normalizeText([log.media.title, ...log.media.creators].join(" "));
    return words.every((word) => text.includes(word));
  });
}

/** Titles whose latest log says "want to": your pile to pick from. */
export function wantTo(myLogs: LogWithMedia[]): LogWithMedia[] {
  return latestLogPerItem(myLogs).filter((log) => log.status === "planned");
}
