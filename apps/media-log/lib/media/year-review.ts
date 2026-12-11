// "Your year in review": a page laid out like a film's end credits, plus a
// picture you can share. Builds on yearlyRecap (stats.ts) and adds a few
// things that make a year feel like a story: the first and last thing you
// finished, your longest run of days in a row, how often you went back to
// something. Pure functions: no React, no clock. Tested in year-review.test.ts.

import { diaryDate } from "./diary";
import { ratingToStars, TYPE_LABELS } from "./display";
import { yearlyRecap, type YearRecap } from "./stats";
import { TAG_LABELS } from "./tags";
import { MEDIA_TYPES, type LogWithMedia, type MediaType } from "./types";

export type YearReview = YearRecap & {
  /** The first thing you finished that year ("opening night"), or null. */
  firstFinished: LogWithMedia | null;
  /** The last thing you finished that year ("final scene"), or null. */
  lastFinished: LogWithMedia | null;
  /** Logs marked as a rewatch / reread / replay. */
  rewatches: number;
  /** Different days with at least one diary entry. */
  activeDays: number;
  /** The most days in a row with an entry. */
  longestRun: number;
  /** The media type you finished most of, or null. Ties: the order of MEDIA_TYPES. */
  topType: { type: MediaType; count: number } | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** "2026-03-10" -> days since 1970, so two days next to each other differ by exactly 1. */
function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS); // UTC: no daylight-saving jumps
}

/** The longest streak of consecutive days in a list of "YYYY-MM-DD" (duplicates are fine). */
export function longestRun(dates: string[]): number {
  const days = [...new Set(dates.map(dayNumber))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === days[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** Everything the year-in-review page shows. Expects logs newest first (like getLogsForUser). */
export function yearInReview(logs: LogWithMedia[], year: number): YearReview {
  const recap = yearlyRecap(logs, year);
  const inYear = logs.filter((log) => diaryDate(log).startsWith(`${year}-`));
  const dates = inYear.map(diaryDate);

  // Oldest first, so [0] is the first of the year. Equal days keep their order.
  const finished = inYear
    .filter((log) => log.status === "completed")
    .map((log) => ({ log, date: diaryDate(log) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  let topType: YearReview["topType"] = null;
  for (const type of MEDIA_TYPES) {
    const count = recap.finishedByType[type];
    if (count > 0 && (!topType || count > topType.count)) topType = { type, count };
  }

  return {
    ...recap,
    firstFinished: finished[0]?.log ?? null,
    lastFinished: finished.length > 0 ? finished[finished.length - 1].log : null,
    rewatches: inYear.filter((log) => log.rewatch).length,
    activeDays: new Set(dates).size,
    longestRun: longestRun(dates),
    topType,
  };
}

/** One line of the share picture: a big part and a small label under it. */
export type ShareLine = { big: string; small: string };

/**
 * The lines printed on the share picture, best first, at most `max`.
 * Only facts that exist make it in, so a quiet year still gets a clean card.
 */
export function shareLines(review: YearReview, max = 5): ShareLine[] {
  const lines: ShareLine[] = [];
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (review.finished > 0) lines.push({ big: String(review.finished), small: review.finished === 1 ? "title finished" : "titles finished" });
  if (review.topRated[0]) {
    const best = review.topRated[0];
    lines.push({ big: best.media.title, small: `best rated, ${ratingToStars(best.rating)}` });
  }
  if (review.topTag) lines.push({ big: TAG_LABELS[review.topTag.tag], small: "top genre" });
  if (review.topType) {
    const label = TYPE_LABELS[review.topType.type];
    lines.push({ big: plural(review.topType.count, label.one.toLowerCase(), label.many.toLowerCase()), small: "what you finished most" });
  }
  if (review.longestRun >= 2) lines.push({ big: plural(review.longestRun, "day", "days"), small: "in a row, your longest run" });
  if (review.busiestMonth) lines.push({ big: review.busiestMonth.label.split(" ")[0], small: "your busiest month" });
  return lines.slice(0, max);
}
