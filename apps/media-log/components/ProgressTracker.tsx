"use client";
// The progress tracker on an item page: change the status, type how far you
// are, or press the quick "+1 ep" button (saved right away, like on AniList).
// It's also where you rate, review, or correct the date of a log you already saved.
// The rules (24/24 = finished, "Want to watch" + progress = "Watching"...) are in
// planLogUpdate() in lib/media/validation.ts; the store applies them and saves.

import { useEffect, useRef, useState } from "react";
import { getMediaStore, type LogWithMedia } from "@/lib/media";
import { ratingToStars, statusLabel, wordsFor } from "@/lib/media/display";
import {
  defaultProgressUnit,
  formatProgress,
  incrementProgress,
  parseProgressText,
  progressFieldLabel,
  progressPercent,
  stepLabel,
} from "@/lib/media/progress";
import { LOG_STATUSES, type LogStatus, type LogUpdateInput, type ProgressUnit } from "@/lib/media/types";
import { changedParts, localToday, planLogUpdate, RATING_OPTIONS, REVIEW_MAX, type LogField } from "@/lib/media/validation";
import { ProgressBar } from "./ProgressBar";
import { ProgressField } from "./ProgressField";

type Props = {
  log: LogWithMedia;
  onUpdated: (log: LogWithMedia) => void;
};

export function ProgressTracker({ log, onUpdated }: Props) {
  const { media } = log;
  // The form starts from the saved log. (The parent gives this component a
  // `key` with the log id, so another log gets a fresh form.)
  const [status, setStatus] = useState<LogStatus>(log.status);
  const [progressText, setProgressText] = useState(log.progress === null ? "" : String(log.progress));
  const [unit, setUnit] = useState<ProgressUnit | null>(log.progress_unit ?? defaultProgressUnit(media.type));
  const [rating, setRating] = useState<number | null>(log.rating);
  const [review, setReview] = useState(log.review_text ?? "");
  const [finishedAt, setFinishedAt] = useState(log.finished_at ?? ""); // "" = no date
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<LogField | null>(null);
  // The quick "+1 ep" button can vanish after a press (you reached the end, or
  // "Start" turns into the normal button). Then focus goes to the progress
  // line instead of falling to the top of the page.
  const summary = useRef<HTMLDivElement>(null);
  const stepPressed = useRef(false);

  const words = wordsFor(media.type);
  const savedUnit = log.progress_unit ?? unit;
  const savedText = formatProgress(log.progress, log.progress_unit, media.total_units);
  const percent = progressPercent(log.progress, log.progress_unit, media.total_units);
  // The quick button: only while you're in the middle of it, and not past the end.
  const canStep =
    savedUnit !== null &&
    log.status !== "completed" &&
    incrementProgress(log.progress, savedUnit, media.total_units) !== (log.progress ?? 0);

  // After a +1 press, if the button that had focus is gone, move focus to the summary.
  useEffect(() => {
    if (!stepPressed.current || busy) return;
    stepPressed.current = false;
    if (document.activeElement === document.body) summary.current?.focus();
  });

  // Marks the box the error is about, and ties it to the error's sentence (same as the log form).
  const invalid = (field: LogField, hint?: string) => {
    const bad = errorField === field;
    const describedBy = [hint, bad ? "tracker-error" : null].filter(Boolean).join(" ");
    return { "aria-invalid": bad || undefined, "aria-describedby": describedBy || undefined };
  };

  function changeStatus(next: LogStatus) {
    setStatus(next);
    // Just finished it? Suggest today. A log that was already finished keeps its date (or no date).
    if (next === "completed" && log.status !== "completed" && finishedAt === "") setFinishedAt(localToday());
  }

  async function save(change: LogUpdateInput, isStep = false) {
    if (busy) return; // buttons stay focusable while saving (aria-disabled), so check here
    setBusy(true);
    setError(null);
    setErrorField(null);
    setNote(null);
    // Changed but not part of this save (the quick "+1" sends neither): keep them in their boxes.
    const keepRating = change.rating === undefined && rating !== log.rating;
    const keepReview = change.reviewText === undefined && review !== (log.review_text ?? "");
    try {
      const updated = await getMediaStore().updateLog(log.id, change);
      // Show what was really saved (the rules may have changed the status).
      // Each box only if it still holds what it held when you pressed Save
      // (`status`, `rating`... are the values from that moment): what you changed
      // while it was saving stays. The "+1" always shows its new number.
      const savedProgress = updated.progress === null ? "" : String(updated.progress);
      setStatus((now) => (now === status ? updated.status : now));
      setProgressText((now) => (isStep || now === progressText ? savedProgress : now));
      setUnit((now) => (isStep || now === unit ? (updated.progress_unit ?? now) : now));
      setFinishedAt((now) => (now === finishedAt ? (updated.finished_at ?? "") : now));
      if (!keepRating) setRating((now) => (now === rating ? updated.rating : now));
      if (!keepReview) setReview((now) => (now === review ? (updated.review_text ?? "") : now));
      // A save without a status or progress can still bring back a new status,
      // saved in another tab. This save didn't do that, so it only says "Saved".
      const moved = change.status !== undefined || change.progress !== undefined;
      if (moved && updated.status === "completed" && log.status !== "completed") {
        // Reaching the end deserves more than a grey line. It's also the moment you want to rate it.
        const rateIt = updated.rating === null ? " You can rate it above." : "";
        setNote(`${statusLabel("completed", media.type)}! It's in your diary now.${rateIt}`);
      } else if (moved && updated.status !== (change.status ?? log.status)) {
        setNote(`Marked as “${statusLabel(updated.status, media.type)}”.`);
      } else {
        // Say it was saved too: the bar moving is only seen, not heard.
        const now = formatProgress(updated.progress, updated.progress_unit, media.total_units);
        setNote(now ? `Saved: ${now}.` : "Saved.");
      }
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your progress.");
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const progress = unit ? parseProgressText(progressText, unit) : null;
    const change = changedParts(log, { status, progress, unit, rating, review, finishedAt });
    // Same rules as the store, checked first so the wrong box gets marked and focused.
    const check = planLogUpdate(log, change, localToday());
    if (!check.ok) {
      setError(check.error);
      setErrorField(check.field ?? null);
      // Every box's id is "tracker-" + its field name, e.g. "tracker-rating".
      if (check.field) document.getElementById(`tracker-${check.field}`)?.focus();
      return;
    }
    save(change);
  }

  function handleStep() {
    if (!savedUnit) return;
    stepPressed.current = true;
    // Starts from the SAVED progress, not from whatever is typed in the box.
    const progress = incrementProgress(log.progress, savedUnit, media.total_units);
    save({ progress, progressUnit: savedUnit }, true);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {savedText && (
        // tabIndex -1: focus can be put here by the code (after +1), but Tab skips it.
        <div ref={summary} tabIndex={-1} className="outline-none">
          {/* items-center (not baseline) now that the button is taller (44px, a finger's size).
              tabular-nums: "Episode 9/24" -> "10/24" doesn't make the text jump. */}
          <div className="flex items-center justify-between gap-3">
            <p className="font-medium tabular-nums">{savedText}</p>
            {canStep && savedUnit && (
              <button
                type="button"
                onClick={handleStep}
                aria-disabled={busy}
                className="min-h-11 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover aria-disabled:opacity-60"
              >
                {stepLabel(savedUnit)}
              </button>
            )}
          </div>
          <div className="mt-2">
            <ProgressBar percent={percent} label={`Progress on ${media.title}`} />
          </div>
        </div>
      )}
      {/* No progress saved yet: still offer the quick button to start. */}
      {!savedText && canStep && savedUnit && (
        <button
          type="button"
          onClick={handleStep}
          aria-disabled={busy}
          className="min-h-11 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover aria-disabled:opacity-60"
        >
          Start: {stepLabel(savedUnit)}
        </button>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="tracker-status" className="block text-sm font-medium text-ink">
            Status
          </label>
          <select
            id="tracker-status"
            value={status}
            onChange={(e) => changeStatus(e.target.value as LogStatus)}
            {...invalid("status")}
            className="mt-1 min-h-11 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none focus:border-accent"
          >
            {LOG_STATUSES.map((value) => (
              <option key={value} value={value}>
                {words.statuses[value]}
              </option>
            ))}
          </select>
        </div>
        {unit && (
          <ProgressField
            id="tracker-progress"
            label={progressFieldLabel(media.type)}
            type={media.type}
            totalUnits={media.total_units}
            value={progressText}
            unit={unit}
            onValueChange={setProgressText}
            onUnitChange={setUnit}
            invalid={errorField === "progress"}
            errorId="tracker-error"
          />
        )}
        <div>
          <label htmlFor="tracker-rating" className="block text-sm font-medium text-ink">
            Rating
          </label>
          <select
            id="tracker-rating"
            value={rating ?? ""}
            // A <select> always gives text: "" means no rating, "3.5" becomes 3.5.
            onChange={(e) => setRating(e.target.value === "" ? null : Number(e.target.value))}
            {...invalid("rating")}
            className="mt-1 min-h-11 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none focus:border-accent"
          >
            <option value="">No rating</option>
            {RATING_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {ratingToStars(value)} ({value})
              </option>
            ))}
          </select>
        </div>
        {status === "completed" && (
          <div>
            <label htmlFor="tracker-finished-at" className="block text-sm font-medium text-ink">
              {words.finishedOn} <span className="text-muted">(optional)</span>
            </label>
            <input
              id="tracker-finished-at"
              type="date"
              value={finishedAt}
              max={localToday()} // the date picker won't offer future days
              onChange={(e) => setFinishedAt(e.target.value)}
              {...invalid("finished-at")}
              className="mt-1 min-h-11 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none focus:border-accent"
            />
          </div>
        )}
      </div>

      <div>
        <label htmlFor="tracker-review" className="block text-sm font-medium text-ink">
          Review <span className="text-muted">(optional)</span>
        </label>
        <textarea
          id="tracker-review"
          rows={3}
          maxLength={REVIEW_MAX}
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="What did you think?"
          {...invalid("review", "tracker-review-count")}
          className="mt-1 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none placeholder:text-muted focus:border-accent"
        />
        <p id="tracker-review-count" className="mt-1 text-right text-xs text-muted">
          {review.length}/{REVIEW_MAX}
        </p>
      </div>

      {error && (
        <p id="tracker-error" role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div aria-live="polite">
        {/* key={note}: a new note is a new element, so the pop plays again. */}
        {note && (
          <p key={note} className="pop text-sm font-medium text-ok">
            {note}
          </p>
        )}
      </div>

      <button
        type="submit"
        aria-disabled={busy}
        // Save is this card's main action, so it gets the filled (accent) look.
        className="min-h-11 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover aria-disabled:opacity-60"
      >
        {busy ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
