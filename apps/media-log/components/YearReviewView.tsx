"use client";
// The year in review page: a year of someone's diary told like the end credits
// of a film. Each block is a "scene" that rolls up after the one before it
// (the .credits-scene animation in globals.css; off when the phone asks for
// less motion). The numbers come from yearInReview() in lib/media/year-review.ts.
//
// No "hours watched": a log doesn't store how long something is, so we would
// be making that number up. Titles and days are things we actually know.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatShortDate, diaryDate } from "@/lib/media/diary";
import { ratingToStars, TYPE_LABELS } from "@/lib/media/display";
import { ratingWords } from "@/lib/ui/a11y";
import { mediaItemPath } from "@/lib/media/links";
import { fillLogGenres } from "@/lib/media/recommend";
import { TAG_LABELS } from "@/lib/media/tags";
import type { LogWithMedia } from "@/lib/media/types";
import { shareLines, yearInReview } from "@/lib/media/year-review";
import { Poster } from "./Poster";
import { SkeletonRows } from "./Skeleton";
import { useProfileLogs } from "./useProfileLogs";
import { useSampleCatalog } from "./useSampleCatalog";

/** One block of the credits. `step` sets how late it rolls in. */
function Scene({ step, label, children }: { step: number; label: string; children: React.ReactNode }) {
  return (
    <section className="credits-scene py-10 text-center" style={{ "--i": step } as React.CSSProperties}>
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[var(--credits-muted)]">{label}</p>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** A big number with its words under it, like a credit's name and role. */
function Credit({ value, words }: { value: string | number; words: string }) {
  return (
    <div>
      <p className="font-display text-5xl font-bold tabular-nums sm:text-6xl">{value}</p>
      <p className="mt-1 text-sm text-[var(--credits-muted)]">{words}</p>
    </div>
  );
}

/** "Opening night" and "final scene": a small poster, the title and the day. */
function Bookend({ log }: { log: LogWithMedia }) {
  return (
    <Link href={mediaItemPath(log.media)} className="mx-auto flex max-w-xs items-center gap-4 text-left">
      {/* The poster sits in its own 64px box. Giving "w-16" to <Poster> itself
          did nothing: Poster already has "w-full", and when two classes set the
          same thing, the one written later in the CSS file wins (w-full). The
          poster then took all the room and pushed the title off the card. */}
      <div className="w-16 shrink-0">
        <Poster src={log.media.cover_url} title={log.media.title} sizes="64px" />
      </div>
      <span>
        <span className="block font-display text-2xl font-bold leading-tight">{log.media.title}</span>
        <span className="text-sm text-[var(--credits-muted)]">{formatShortDate(diaryDate(log))}</span>
      </span>
    </Link>
  );
}

/** The "save as image" button, with a short message once it worked. */
function SaveImage({ name, year, lines }: { name: string; year: number; lines: ReturnType<typeof shareLines> }) {
  const [state, setState] = useState<"idle" | "busy" | "shared" | "downloaded" | "failed">("idle");
  // The picture-drawing code, kept here once it has downloaded.
  const shareCode = useRef<typeof import("./yearShareImage") | null>(null);

  // Speed pass (Dec 2026): the picture-drawing code is its own file (import()).
  // Bug hunt: downloading it only AFTER the click could take long enough for
  // Safari to forget the click, and then refuse navigator.share. So we start
  // the download as soon as the button appears; by the click it's usually here.
  useEffect(() => {
    import("./yearShareImage")
      .then((code) => {
        shareCode.current = code;
      })
      .catch(() => {}); // offline: save() below tries again on the click
  }, []);

  async function save() {
    if (state === "busy") return;
    setState("busy");
    try {
      const { makeYearImage, shareOrDownload } = shareCode.current ?? (await import("./yearShareImage"));
      const file = await makeYearImage({ name, year, lines });
      if (!file) return setState("failed");
      const result = await shareOrDownload(file);
      setState(result === "cancelled" ? "idle" : result);
    } catch {
      setState("failed");
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={save}
        // aria-disabled (not disabled) while printing, so the button keeps keyboard focus.
        aria-disabled={state === "busy"}
        className="rounded-full bg-[var(--credits-accent)] px-6 py-3 font-display text-lg font-bold uppercase tracking-wider text-[#1a0508] hover:brightness-110 aria-disabled:opacity-60"
      >
        {state === "busy" ? "Printing…" : "Save as image"}
      </button>
      <p className="mt-2 min-h-5 text-sm text-[var(--credits-muted)]" role="status">
        {state === "downloaded" && "Saved to your downloads."}
        {state === "shared" && "Shared."}
        {state === "failed" && "This browser couldn't make the picture."}
      </p>
    </div>
  );
}

export function YearReviewView({ username, year }: { username: string; year: number }) {
  const { wanted, lookup } = useProfileLogs(username);
  const catalog = useSampleCatalog(); // loads alongside the logs (speed pass, Dec 2026)

  // Check the error first: an error with no catalog yet used to stay hidden
  // behind the skeleton (bug hunt, Dec 2026).
  if (lookup?.error) return <p className="text-danger">{lookup.error}</p>;
  if (!lookup || !catalog) return <SkeletonRows label="Rolling the credits" />;
  const profile = lookup.profile;
  if (!profile) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">No one here yet</h1>
        <p className="mt-2 text-muted">There is no user called @{wanted}.</p>
      </div>
    );
  }

  const logs = fillLogGenres(lookup.logs, catalog);
  const review = yearInReview(logs, year);
  const name = profile.display_name || profile.username;
  const back = (
    <Link href={`/u/${profile.username}/stats`} className="text-sm text-accent hover:underline">
      ← @{profile.username}&apos;s stats
    </Link>
  );

  if (review.entries === 0) {
    return (
      <div>
        {back}
        <div className="credits mt-4 rounded-lg px-6 py-20 text-center">
          <p className="font-display text-4xl font-bold">{year}: no credits yet</p>
          <p className="mt-3 text-[var(--credits-muted)]">Nothing was logged in {year}, so there is nothing to roll.</p>
        </div>
      </div>
    );
  }

  const typesLine = (Object.keys(TYPE_LABELS) as (keyof typeof TYPE_LABELS)[])
    .filter((type) => review.finishedByType[type] > 0)
    .map((type) => {
      const n = review.finishedByType[type];
      return `${n} ${(n === 1 ? TYPE_LABELS[type].one : TYPE_LABELS[type].many).toLowerCase()}`;
    })
    .join(" · ");

  let step = 0; // each scene rolls in one step after the last
  return (
    <div>
      {back}
      <div className="credits mt-4 overflow-hidden rounded-lg px-6 sm:px-10">
        <Scene step={step++} label="Media Log presents">
          <h1 className="font-display text-5xl font-bold uppercase leading-none sm:text-7xl">{name}</h1>
          <p className="mt-2 font-display text-3xl font-bold text-[var(--credits-accent)]">in {year}</p>
        </Scene>
        <div className="credits-rule" />

        <Scene step={step++} label="Starring">
          <div className="grid grid-cols-3 gap-3 sm:gap-6">
            <Credit value={review.finished} words={review.finished === 1 ? "title finished" : "titles finished"} />
            <Credit value={review.activeDays} words={review.activeDays === 1 ? "day with an entry" : "days with an entry"} />
            <Credit
              value={review.longestRun}
              words={review.longestRun === 1 ? "day, your longest run" : "days in a row, your longest run"}
            />
          </div>
          {typesLine && <p className="mt-6 text-sm text-[var(--credits-muted)]">{typesLine}</p>}
        </Scene>

        {review.topRated.length > 0 && (
          <Scene step={step++} label="Best performances">
            <ol className="mx-auto grid max-w-md grid-cols-3 gap-4">
              {review.topRated.map((log) => (
                <li key={log.id}>
                  <Link href={mediaItemPath(log.media)} className="block">
                    <Poster src={log.media.cover_url} title={log.media.title} sizes="(min-width: 640px) 150px, 30vw" />
                    <span className="mt-2 block truncate text-sm">{log.media.title}</span>
                    <span className="text-sm text-[#e8c25a]" aria-hidden="true">
                      {ratingToStars(log.rating)}
                    </span>
                    {log.rating !== null && <span className="sr-only">{ratingWords(log.rating)}</span>}
                  </Link>
                </li>
              ))}
            </ol>
          </Scene>
        )}

        {(review.topTag || review.busiestMonth) && (
          <Scene step={step++} label="Mood of the year">
            <div className="grid gap-6 sm:grid-cols-2">
              {review.topTag && <Credit value={TAG_LABELS[review.topTag.tag]} words="your top genre" />}
              {review.busiestMonth && (
                <Credit value={review.busiestMonth.label.split(" ")[0]} words={`your busiest month, ${review.busiestMonth.count} ${review.busiestMonth.count === 1 ? "entry" : "entries"}`} />
              )}
            </div>
          </Scene>
        )}

        {review.firstFinished && review.lastFinished && review.firstFinished.id !== review.lastFinished.id && (
          <Scene step={step++} label="Opening night and final scene">
            <div className="grid gap-6 sm:grid-cols-2">
              <Bookend log={review.firstFinished} />
              <Bookend log={review.lastFinished} />
            </div>
          </Scene>
        )}

        {review.rewatches > 0 && (
          <Scene step={step++} label="Encore">
            <Credit value={review.rewatches} words={review.rewatches === 1 ? "time you went back to an old favourite" : "times you went back to an old favourite"} />
          </Scene>
        )}

        <div className="credits-rule" />
        <Scene step={step++} label="The end">
          <p className="font-display text-3xl font-bold">See you in {year + 1}.</p>
          <div className="mt-8">
            <SaveImage name={name} year={year} lines={shareLines(review)} />
          </div>
        </Scene>
      </div>
    </div>
  );
}
