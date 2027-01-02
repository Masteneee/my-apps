// Pure checks for what the "log this" form sends. Both stores (demo and
// Supabase) call validateLogInput(), so the rules live in one place.
// The database checks the same things again (see the logs table in the migration).

import { reachedEnd, validateProgress } from "./progress";
import {
  LOG_STATUSES,
  type LogStatus,
  type LogUpdateInput,
  type LogWithMedia,
  type MediaItem,
  type MediaResult,
  type NewLogInput,
  type ProgressUnit,
} from "./types";

export const RATING_MIN = 0.5;
export const RATING_MAX = 5;
export const RATING_STEP = 0.5;
export const REVIEW_MAX = 5000; // KEEP IN SYNC with logs.review_text in the migration

/** 0.5, 1, 1.5, ... 5: every rating the form offers. */
export const RATING_OPTIONS: number[] = Array.from({ length: RATING_MAX / RATING_STEP }, (_, i) => (i + 1) * RATING_STEP);

/**
 * `field` (optional) names the form box the problem is about, like "rating",
 * so the form can mark that box and move the cursor to it (Accessibility pass 2).
 */
export type Result<T> = { ok: true; value: T } | { ok: false; error: string; field?: LogField };

/** The boxes of the log form and the progress tracker an error can point at. */
export type LogField = "status" | "rating" | "progress" | "review" | "finished-at" | "title" | "description";

/**
 * A rating is optional (null = "not rated"). If given, it must be between 0.5
 * and 5, in half steps: 3.5 is fine, 3.3 and 0 are not.
 */
export function validateRating(value: unknown): Result<number | null> {
  if (value === null || value === undefined) return { ok: true, value: null };
  // typeof NaN is "number", so we also check Number.isFinite.
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return { ok: false, error: "The rating must be a number." };
  }
  if (value < RATING_MIN || value > RATING_MAX) {
    return { ok: false, error: `The rating must be between ${RATING_MIN} and ${RATING_MAX} stars.` };
  }
  // "A multiple of 0.5" = "times 2 gives a whole number". Multiplying by 2 is
  // exact for halves, so we avoid rounding surprises like 0.1 + 0.2 !== 0.3.
  if (!Number.isInteger(value * 2)) {
    return { ok: false, error: "The rating must be in half stars (like 3 or 3.5)." };
  }
  return { ok: true, value };
}

export function isLogStatus(value: unknown): value is LogStatus {
  return typeof value === "string" && (LOG_STATUSES as readonly string[]).includes(value);
}

/**
 * Today's date as "YYYY-MM-DD" in the user's own time zone.
 * (new Date().toISOString() would give the UTC date, which is "tomorrow"
 * in the evening in Quebec.) `now` is a parameter so tests can fix the date.
 */
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A log's "logged at" moment when it's a real one in the past. Anything else: null (= use now). */
export function pastMoment(value: string | null | undefined, now: Date = new Date()): string | null {
  const time = new Date(value || NaN); // an empty text is no date either
  return Number.isNaN(time.getTime()) || time > now ? null : time.toISOString();
}

/** True for a real calendar date written "YYYY-MM-DD" (so "2026-02-30" is false). */
export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  // JavaScript quietly turns Feb 30 into Mar 2. If the parts changed, it wasn't real.
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** The cleaned log fields, ready to be saved (snake_case like the database). */
export type CleanLogFields = {
  status: LogStatus;
  rating: number | null;
  review_text: string | null;
  finished_at: string | null;
  rewatch: boolean;
  progress: number | null;
  progress_unit: ProgressUnit | null;
};

/** A review: spaces around it are removed, and an empty one becomes null, like display names. */
function validateReview(text: string): Result<string | null> {
  const review = text.trim();
  if (review.length > REVIEW_MAX) {
    return { ok: false, error: `Your review is too long (${review.length}/${REVIEW_MAX} characters).`, field: "review" };
  }
  return { ok: true, value: review || null };
}

/** The day you finished something: a real date, not in the future. Empty = null (the diary then uses the day you logged it). */
function validateFinishedAt(date: string | null, today: string): Result<string | null> {
  if (!date) return { ok: true, value: null };
  if (!isValidDate(date)) {
    return { ok: false, error: "That date doesn't look right. Use the date picker.", field: "finished-at" };
  }
  // "YYYY-MM-DD" strings sort like dates, so plain > works here.
  if (date > today) return { ok: false, error: "The finished date can't be in the future.", field: "finished-at" };
  return { ok: true, value: date };
}

const PLANNED_RATING_ERROR =
  "You can't rate something you haven't watched, read or played yet. Remove the rating or change the status.";

/**
 * Checks the whole form and returns either the cleaned values or the first
 * problem as a sentence we can show the user.
 * `today` ("YYYY-MM-DD") is passed in so tests don't depend on the real date.
 */
export function validateLogInput(input: NewLogInput, today: string): Result<CleanLogFields> {
  if (!isLogStatus(input.status)) {
    return { ok: false, error: "Pick a status.", field: "status" };
  }

  const rating = validateRating(input.rating);
  if (!rating.ok) return { ...rating, field: "rating" };
  // You can't rate what you haven't seen yet.
  if (input.status === "planned" && rating.value !== null) {
    return { ok: false, error: PLANNED_RATING_ERROR, field: "rating" };
  }

  // Progress. "Want to watch" means you haven't started, so no progress.
  const hasProgress = input.progress !== null && input.progress !== undefined;
  if (input.status === "planned" && hasProgress) {
    return {
      ok: false,
      error: "You haven't started it yet, so there's no progress to save. Clear it or change the status.",
      field: "progress",
    };
  }
  const progress = validateProgress(input.media.type, input.progress, input.progressUnit, input.media.totalUnits);
  if (!progress.ok) return { ...progress, field: "progress" };

  const review = validateReview(input.reviewText ?? "");
  if (!review.ok) return review;

  // A "finished on" date and the rewatch flag only make sense once it's finished.
  const finished = input.status === "completed";
  const finishedAt = validateFinishedAt(finished ? input.finishedAt : null, today);
  if (!finishedAt.ok) return finishedAt;

  return {
    ok: true,
    value: {
      status: input.status,
      rating: rating.value,
      review_text: review.value,
      finished_at: finishedAt.value,
      rewatch: finished && input.rewatch === true,
      ...progress.value,
    },
  };
}

/**
 * The columns the progress tracker changes on an existing log. The rating and
 * the review are only there when the change included them (Partial = "maybe missing").
 */
export type LogUpdateFields = Pick<CleanLogFields, "status" | "progress" | "progress_unit" | "finished_at" | "rewatch"> &
  Partial<Pick<CleanLogFields, "rating" | "review_text">>;

/**
 * What to send when you press Save in the tracker: only the parts you changed.
 * undefined = "leave it alone". Without this, an old tab would write its old
 * rating or page over what you just saved in another tab.
 * `log` is the log the form started from.
 */
export function changedParts(
  log: Pick<LogWithMedia, "status" | "progress" | "progress_unit" | "rating" | "review_text" | "finished_at">,
  form: {
    status: LogStatus;
    progress: number | null;
    unit: ProgressUnit | null;
    rating: number | null;
    review: string;
    finishedAt: string;
  },
): LogUpdateInput {
  // "50" can be a page or a percentage, so the number and its unit go together.
  // An empty box has no unit to compare: the form just shows the usual one.
  const sendProgress =
    form.progress !== log.progress || (form.progress !== null && form.unit !== log.progress_unit);
  // The date box only shows for a finished log. If it's only finished NOW, the
  // date is always sent, even empty: left out, planLogUpdate would fill in today.
  const sendDate =
    form.status === "completed" && (log.status !== "completed" || form.finishedAt !== (log.finished_at ?? ""));
  return {
    status: form.status !== log.status ? form.status : undefined,
    progress: sendProgress ? form.progress : undefined,
    progressUnit: sendProgress ? form.unit : undefined,
    rating: form.rating !== log.rating ? form.rating : undefined,
    reviewText: form.review !== (log.review_text ?? "") ? form.review : undefined,
    finishedAt: sendDate ? form.finishedAt || null : undefined,
  };
}

/**
 * Works out what to save when the progress tracker changes a log, so both
 * stores follow exactly the same rules. `today` is "YYYY-MM-DD".
 *
 * On top of checking the values, it fixes the status the way you'd expect,
 * but only when you changed the progress:
 * - "Want to watch" + you add progress     -> "Watching" (you've obviously started)
 * - "Watching" + you reach the end or 100% -> "Watched" (finished today)
 * Dropped and Paused are left alone: that's a choice you made on purpose.
 */
export function planLogUpdate(log: LogWithMedia, change: LogUpdateInput, today: string): Result<LogUpdateFields> {
  // undefined = "not part of this change": use what's saved. (null is different: it clears the progress.)
  let status = change.status === undefined ? log.status : change.status;
  const newProgress = change.progress === undefined ? log.progress : change.progress;
  const newUnit = change.progressUnit === undefined ? log.progress_unit : change.progressUnit;
  if (!isLogStatus(status)) return { ok: false, error: "Pick a status.", field: "status" };

  const checked = validateProgress(log.media.type, newProgress, newUnit, log.media.total_units);
  if (!checked.ok) return { ...checked, field: "progress" };
  const { progress, progress_unit } = checked.value;

  // The automatic status changes only happen when you CHANGED the progress.
  // The tracker's box is pre-filled with the saved progress, so "there is a
  // progress" doesn't mean "you just added it": switching a finished 25/25
  // anime back to "Watching" (a rewatch) must not finish it again right away.
  const progressChanged = progress !== log.progress || progress_unit !== log.progress_unit;
  if (progressChanged && status === "planned" && progress !== null && progress > 0) status = "in_progress";
  if (progressChanged && status === "in_progress" && reachedEnd(progress, progress_unit, log.media.total_units)) {
    status = "completed";
  }

  // Not part of this change? The saved rating still counts for the rule below.
  const rating = validateRating(change.rating === undefined ? log.rating : change.rating);
  if (!rating.ok) return { ...rating, field: "rating" };
  if (status === "planned" && rating.value !== null) {
    // Point at the rating box when you just changed the rating, else at the status.
    return { ok: false, error: PLANNED_RATING_ERROR, field: change.rating === undefined ? "status" : "rating" };
  }

  const review = validateReview(change.reviewText ?? "");
  if (!review.ok) return review;

  const completed = status === "completed";
  let finishedAt: string | null = null; // an unfinished log has no finished date
  if (completed && change.finishedAt === undefined) {
    // Keep the date you entered if it was already finished; otherwise it's finished today.
    finishedAt = log.status === "completed" ? log.finished_at : today;
  } else if (completed) {
    const date = validateFinishedAt(change.finishedAt ?? null, today);
    if (!date.ok) return date;
    finishedAt = date.value;
  }

  return {
    ok: true,
    value: {
      status,
      // "Want to watch" never keeps a progress (0 episodes = not started).
      progress: status === "planned" ? null : progress,
      progress_unit: status === "planned" ? null : progress_unit,
      finished_at: finishedAt,
      // Same rule as the form: "rewatch" only makes sense on a finished log.
      rewatch: completed && log.rewatch,
      // Only save what was in the change. "...(false && x)" adds nothing to the object.
      ...(change.rating !== undefined && { rating: rating.value }),
      ...(change.reviewText !== undefined && { review_text: review.value }),
    },
  };
}

/**
 * The columns of a new `media_items` row, made from a search result.
 * (The database or the demo store adds `id` and `cached_at`.)
 */
export function mediaItemFields(result: MediaResult): Omit<MediaItem, "id" | "cached_at"> {
  return {
    type: result.type,
    source: result.source,
    source_id: result.sourceId,
    title: result.title,
    year: result.year,
    cover_url: result.coverUrl,
    creators: result.creators,
    total_units: result.totalUnits,
    genres: result.genres,
  };
}

/**
 * The other way round: a cached item back into a search result, so the item
 * page can reuse the same "log this" form as the search page.
 * (The original title and description aren't cached, so they're empty.)
 */
export function mediaItemToResult(item: MediaItem): MediaResult {
  return {
    type: item.type,
    source: item.source,
    sourceId: item.source_id,
    title: item.title,
    originalTitle: null,
    year: item.year,
    coverUrl: item.cover_url,
    creators: item.creators,
    totalUnits: item.total_units,
    overview: null,
    genres: item.genres,
  };
}
