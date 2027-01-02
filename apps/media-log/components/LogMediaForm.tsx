"use client";
// The "log this" form: status, rating, progress, review, finished date, rewatch.
// It works for every media type; only the words change ("Watched" for a
// movie, "Read" for a book, "Finished" for a game), see wordsFor().
// The rules (rating in half steps, no rating for "Want to watch"...) live in
// lib/media/validation.ts; the store checks them and throws a friendly error.

import { announceLogsChanged } from "@/lib/ui/logs-changed";
import { useEffect, useRef, useState } from "react";
import { ratingToStars, TYPE_LABELS, unitsLabel, wordsFor } from "@/lib/media/display";
import { getMediaStore, type LogStatus, type LogWithMedia, type MediaResult } from "@/lib/media";
import { defaultProgressUnit, parseProgressText, progressFieldLabel } from "@/lib/media/progress";
import { LOG_STATUSES, type ProgressUnit } from "@/lib/media/types";
import { localToday, RATING_OPTIONS, REVIEW_MAX, validateLogInput, type LogField } from "@/lib/media/validation";
import { Poster } from "./Poster";
import { useToast } from "./Toaster";
import { ProgressField } from "./ProgressField";

type Props = {
  media: MediaResult;
  onSaved: (log: LogWithMedia) => void;
  onCancel: () => void;
  /** The text of the cancel button: "Back to results" on the search page, "Cancel" on an item page. */
  cancelLabel?: string;
  /** Runs after the Undo button on the "Logged" message deleted the new log, so the page can refresh. */
  onUndone?: () => void;
};

export function LogMediaForm({ media, onSaved, onCancel, cancelLabel = "Back to results", onUndone }: Props) {
  const toast = useToast();
  const [status, setStatus] = useState<LogStatus>("completed");
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState("");
  const [finishedAt, setFinishedAt] = useState(() => localToday());
  const [rewatch, setRewatch] = useState(false);
  // Progress is typed as text so the box can be empty ("" = no progress).
  const [progressText, setProgressText] = useState("");
  const [progressUnit, setProgressUnit] = useState<ProgressUnit | null>(() => defaultProgressUnit(media.type));
  const [error, setError] = useState<string | null>(null);
  // Which box the error is about ("rating"...), so that box is marked (aria-invalid). null = a general error.
  const [errorField, setErrorField] = useState<LogField | null>(null);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // The form replaces what was on screen (the results, the title page), so the
  // button you pressed is gone. Move focus to the form's title, so keyboard and
  // screen reader users start here instead of at the top of the page.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  // aria-invalid + aria-describedby for one box: a screen reader then reads
  // "invalid" and the error's sentence when you land on that box.
  const invalid = (field: LogField, hint?: string) => {
    const bad = errorField === field;
    const describedBy = [hint, bad ? "log-error" : null].filter(Boolean).join(" ");
    return { "aria-invalid": bad || undefined, "aria-describedby": describedBy || undefined };
  };

  const words = wordsFor(media.type);
  const finished = status === "completed";
  const canRate = status !== "planned";
  // Progress makes sense once you've started and before you've finished (7/24),
  // and for games also when finished ("finished in 60 hours"). Movies have none.
  const showProgress =
    progressUnit !== null && status !== "planned" && (status !== "completed" || media.type === "game");
  const details = [media.creators.join(", "), unitsLabel(media.type, media.totalUnits)].filter(Boolean).join(" · ");

  function changeStatus(next: LogStatus) {
    setStatus(next);
    // "Want to watch" can't have a rating, so clear it instead of showing an error later.
    if (next === "planned") setRating(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return; // the button stays focusable while saving (aria-disabled), so a second press lands here
    const input = {
      media,
      status,
      rating,
      reviewText: review,
      finishedAt: finished && finishedAt ? finishedAt : null,
      rewatch,
      // A hidden progress box is not sent, even if something was typed before.
      progress: showProgress ? parseProgressText(progressText, progressUnit) : null,
      progressUnit,
    };
    // Check here first (same rules as the store), so we know WHICH box is wrong:
    // it gets marked and the cursor moves to it.
    const check = validateLogInput(input, localToday());
    if (!check.ok) {
      setError(check.error);
      setErrorField(check.field ?? null);
      const box = check.field === "status" ? `status-${status}` : check.field;
      if (box) document.getElementById(box)?.focus();
      return;
    }
    setError(null);
    setErrorField(null);
    setBusy(true);
    try {
      const log = await getMediaStore().addLog(input);
      onSaved(log);
      // A short message with Undo. Undo deletes the log we just made; if that
      // fails (offline...), a second message says so.
      toast.show({
        message: `Logged ${log.media.title}`,
        actionLabel: "Undo",
        // Returned (not just started), so the message box can wait for the Undo
        // to finish before checking where focus ended up.
        onAction: () =>
          getMediaStore()
            .deleteLog(log.id)
            .then(() => {
              toast.show({ message: `${log.media.title} is off your log` });
              onUndone?.();
              announceLogsChanged(); // you may be on another page by now
            })
            .catch((err: unknown) =>
              toast.show({ message: err instanceof Error ? err.message : "Could not undo. Delete it from its page." }),
            ),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your log.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-line bg-card p-5 sm:p-6">
      <div className="flex gap-4">
        <div className="w-20 shrink-0 sm:w-28">
          <Poster src={media.coverUrl} title={media.title} sizes="112px" />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-muted">Log this {TYPE_LABELS[media.type].one.toLowerCase()}</p>
          {/* tabIndex -1: the code can focus it (see the effect above), Tab still skips it. */}
          <h2 ref={heading} tabIndex={-1} className="text-xl font-bold outline-none sm:text-2xl">
            {media.title} {media.year && <span className="font-normal text-muted">({media.year})</span>}
          </h2>
          {media.originalTitle && <p className="text-sm text-muted">{media.originalTitle}</p>}
          {details && <p className="mt-1 text-sm text-muted">{details}</p>}
        </div>
      </div>

      {/* fieldset + legend groups the radio buttons under one label for screen readers. */}
      <fieldset className="mt-6">
        <legend className="text-sm font-medium text-ink">Status</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {LOG_STATUSES.map((value) => (
            <label
              key={value}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm has-focus-visible:ring-2 has-focus-visible:ring-accent ${
                status === value
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-line-strong text-ink hover:bg-raised"
              }`}
            >
              {/* The real radio is hidden (sr-only) but still works with the keyboard. */}
              <input
                id={`status-${value}`}
                type="radio"
                name="status"
                value={value}
                checked={status === value}
                onChange={() => changeStatus(value)}
                className="sr-only"
              />
              {words.statuses[value]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="rating" className="block text-sm font-medium text-ink">
            Rating
          </label>
          <select
            id="rating"
            value={rating ?? ""}
            disabled={!canRate}
            {...invalid("rating", canRate ? undefined : "rating-hint")}
            // A <select> always gives text: "" means no rating, "3.5" becomes 3.5.
            onChange={(e) => setRating(e.target.value === "" ? null : Number(e.target.value))}
            className="mt-1 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none focus:border-accent disabled:opacity-50"
          >
            <option value="">No rating</option>
            {RATING_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {ratingToStars(value)} ({value})
              </option>
            ))}
          </select>
          {!canRate && <p id="rating-hint" className="mt-1 text-xs text-muted">Rate it once you&apos;ve started it.</p>}
        </div>

        {finished && (
          <div>
            <label htmlFor="finished-at" className="block text-sm font-medium text-ink">
              {words.finishedOn} <span className="text-muted">(optional)</span>
            </label>
            <input
              id="finished-at"
              type="date"
              value={finishedAt}
              max={localToday()} // the date picker won't offer future days
              {...invalid("finished-at")}
              onChange={(e) => setFinishedAt(e.target.value)}
              className="mt-1 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none focus:border-accent"
            />
          </div>
        )}
      </div>

      {showProgress && progressUnit && (
        <div className="mt-5">
          <ProgressField
            id="progress"
            label={progressFieldLabel(media.type)}
            type={media.type}
            totalUnits={media.totalUnits}
            value={progressText}
            unit={progressUnit}
            onValueChange={setProgressText}
            onUnitChange={setProgressUnit}
            invalid={errorField === "progress"}
            errorId="log-error"
          />
        </div>
      )}

      {finished && (
        <label className="mt-4 flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={rewatch}
            onChange={(e) => setRewatch(e.target.checked)}
            className="h-4 w-4 accent-accent"
          />
          {words.again}
        </label>
      )}

      <div className="mt-5">
        <label htmlFor="review" className="block text-sm font-medium text-ink">
          Review <span className="text-muted">(optional)</span>
        </label>
        <textarea
          id="review"
          rows={4}
          maxLength={REVIEW_MAX}
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="What did you think?"
          {...invalid("review", "review-count")}
          className="mt-1 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none placeholder:text-muted focus:border-accent"
        />
        <p id="review-count" className="mt-1 text-right text-xs text-muted">
          {review.length}/{REVIEW_MAX}
        </p>
      </div>

      {error && (
        <p id="log-error" role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-line-strong px-4 py-2.5 font-medium hover:bg-raised"
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          // aria-disabled (not disabled) while saving: a disabled button loses
          // keyboard focus, which drops you at the top of the page.
          aria-disabled={busy}
          className="rounded-md bg-accent px-5 py-2.5 font-medium text-accent-ink hover:bg-accent-hover aria-disabled:opacity-60"
        >
          {busy ? "Saving..." : "Save to my log"}
        </button>
      </div>
    </form>
  );
}
