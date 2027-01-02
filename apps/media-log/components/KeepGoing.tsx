"use client";
// One card of the "Keep going" row on the home screen: the cover, where you
// are, and a quick "+1 ep" so you don't have to open the title's page.
// The rules (24/24 = finished...) are in planLogUpdate() in
// lib/media/validation.ts, the same ones the tracker on the title's page uses.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getMediaStore, type LogWithMedia } from "@/lib/media";
import { logProgressLabel, statusLabel } from "@/lib/media/display";
import { mediaItemPath } from "@/lib/media/links";
import { defaultProgressUnit, incrementProgress, progressPercent, stepLabel } from "@/lib/media/progress";
import type { LogUpdateInput } from "@/lib/media/types";
import { Poster } from "./Poster";
import { ProgressBar } from "./ProgressBar";
import { useToast } from "./Toaster";

export function KeepGoing({ log, onUpdated }: { log: LogWithMedia; onUpdated: (log: LogWithMedia) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { media } = log;
  const href = mediaItemPath(media);
  const unit = log.progress_unit ?? defaultProgressUnit(media.type); // null for movies and albums
  const finished = log.status === "completed";
  // Nothing to add to: movies and albums, or a rewatch you left at 24/24.
  const canStep = !finished && unit !== null && incrementProgress(log.progress, unit, media.total_units) !== (log.progress ?? 0);
  const where = logProgressLabel(log);

  // At the last episode the "+1" button turns into the "Rate it" link. The button
  // had keyboard focus, so move focus to the link instead of losing it.
  const link = useRef<HTMLAnchorElement>(null);
  const justStepped = useRef(false);
  useEffect(() => {
    if (!finished || !justStepped.current) return;
    justStepped.current = false;
    if (document.activeElement === document.body) link.current?.focus();
  }, [finished]);

  async function save(change: LogUpdateInput): Promise<LogWithMedia | null> {
    try {
      const updated = await getMediaStore().updateLog(log.id, change);
      onUpdated(updated);
      return updated;
    } catch (err) {
      toast.show({ message: err instanceof Error ? err.message : "Could not save your progress." });
      return null;
    }
  }

  /** True when the saved log isn't what we think it is any more. Then we show the saved one and change nothing. */
  async function changedElsewhere(known: LogWithMedia): Promise<boolean> {
    const now = await getMediaStore()
      .getLogsForItem(known.media_item_id)
      .then((logs) => logs.find((l) => l.id === known.id))
      .catch(() => known); // couldn't ask: the save will say what's wrong
    if (!now || (now.status === known.status && now.progress === known.progress && now.progress_unit === known.progress_unit)) {
      return false; // (not found = deleted: the save says so too)
    }
    onUpdated(now);
    toast.show({ message: `${media.title} changed since. Here is the latest.` });
    return true;
  }

  async function step() {
    if (busy || !unit) return;
    setBusy(true);
    justStepped.current = true;
    // Ask for the log again first: this page may have been open for hours, and you
    // may have finished it in another tab. Then we only show that, and add nothing.
    if (await changedElsewhere(log)) return setBusy(false);
    const updated = await save({ progress: incrementProgress(log.progress, unit, media.total_units), progressUnit: unit });
    setBusy(false);
    if (!updated) return;
    toast.show({
      message: `${media.title}: ${updated.status === "completed" ? statusLabel("completed", media.type) : logProgressLabel(updated)}`,
      actionLabel: "Undo",
      // `log` is still the log from BEFORE the press (a function remembers the
      // values from when it was made), so this puts everything back. Unless you
      // changed the progress since, on its own page: that is newer, so it stays.
      onAction: async () => {
        if (await changedElsewhere(updated)) return;
        await save({ status: log.status, progress: log.progress, progressUnit: log.progress_unit });
      },
    });
  }

  return (
    <li className="flex w-28 shrink-0 flex-col sm:w-32">
      <Link href={href} className="group block">
        <div className="transition group-hover:-translate-y-0.5">
          <Poster src={media.cover_url} title={media.title} sizes="128px" />
        </div>
        <p className="mt-2 line-clamp-2 text-sm font-medium leading-tight group-hover:underline" title={media.title}>
          {media.title}
        </p>
      </Link>
      <p className="mt-1 mb-2 text-xs text-muted tabular-nums">{where ?? statusLabel(log.status, media.type)}</p>
      <ProgressBar percent={progressPercent(log.progress, log.progress_unit, media.total_units)} label={`Progress on ${media.title}`} />
      <div className="mt-auto pt-2">
        {/* Finished just now: the card stays until you leave, because this is when you want to rate it. */}
        {!canStep ? (
          <Link ref={link} href={href} className="inline-flex min-h-11 items-center text-xs font-medium text-accent hover:underline">
            {finished ? "Rate it" : "Open"}
            <span className="sr-only">: {media.title}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={step}
            aria-disabled={busy}
            className="min-h-11 w-full rounded-md border border-line-strong text-sm font-medium hover:bg-raised aria-disabled:opacity-60"
          >
            {unit && stepLabel(unit)}
            <span className="sr-only">: {media.title}</span>
          </button>
        )}
      </div>
    </li>
  );
}
