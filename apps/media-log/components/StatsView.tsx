"use client";
// The stats page /u/[username]/stats: how many of each media type,
// how someone rates, their top genres, and a recap of one year.
// Every number comes from the pure functions in lib/media/stats.ts; this file
// only draws them. The bars are plain HTML: a box whose width is a percentage.

import Link from "next/link";
import { useState } from "react";
import { countByType, TYPE_LABELS } from "@/lib/media/display";
import { mediaItemPath } from "@/lib/media/links";
import { fillLogGenres } from "@/lib/media/recommend";
import { barPercent, busiestDay, diaryHeatmap, HEATMAP_WEEKS, maxCount, ratingDistribution, recapYears, topTags, yearlyRecap, type HeatDay } from "@/lib/media/stats";
import { formatShortDate } from "@/lib/media/diary";
import { TAG_LABELS } from "@/lib/media/tags";
import { MEDIA_TYPES } from "@/lib/media/types";
import { Poster } from "./Poster";
import { useProfileLogs } from "./useProfileLogs";
import { useSampleCatalog } from "./useSampleCatalog";
import { useToday } from "./useToday";
import { useAuth } from "./AuthProvider";
import { EmptyState } from "./EmptyState";
import { SkeletonRows } from "./Skeleton";
import { ChallengesCard } from "./ChallengesCard";
import { StarRating } from "./StarRating";
import { heatmapSummary, ratingHistogramLabel } from "@/lib/ui/a11y";

/** One horizontal bar: a label, a bar, a number. */
function Bar({ label, count, max }: { label: string; count: number; max: number }) {
  return (
    <li className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-3 text-sm">
      <span className="truncate text-ink">{label}</span>
      {/* The grey track is the full width; the violet part is count / max of it. */}
      <span className="h-3 overflow-hidden rounded-full bg-raised" aria-hidden="true">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${barPercent(count, max)}%` }} />
      </span>
      <span className="text-right tabular-nums text-muted">{count}</span>
    </li>
  );
}

/** On a phone the strip is wider than the screen: start at its right end, where this week is. */
function showNewest(strip: HTMLDivElement | null) {
  if (strip) strip.scrollLeft = strip.scrollWidth;
}

/**
 * The diary heatmap: one frame per day, like a strip of film, darker the more
 * you logged. Columns are weeks (oldest on the left), rows are days (Monday on
 * top). Each frame's title says the date and count, and the line under the
 * strip says the busiest day, so colour is never the only way to read it.
 */
function DiaryHeatmap({ grid }: { grid: HeatDay[][] }) {
  const busiest = busiestDay(grid);
  return (
    <>
      <div ref={showNewest} className="film-strip flex w-fit max-w-full gap-[3px] overflow-x-auto" aria-hidden="true">
        {grid.map((week) => (
          <div key={week[0].date} className="flex flex-col gap-[3px]">
            {week.map((day) => (
              <span
                key={day.date}
                title={day.future ? undefined : `${formatShortDate(day.date)}: ${day.count}`}
                className={`frame frame-${day.future ? "future" : day.level}`}
              />
            ))}
          </div>
        ))}
      </div>
      {/* The squares are hidden from screen readers (and their counts were only
          in mouse tooltips), so the totals are said in words here. */}
      <p className="sr-only">{heatmapSummary(grid.flat())}</p>
      <p className="mt-3 text-sm text-muted">
        {busiest && busiest.count > 1
          ? `Busiest day: ${formatShortDate(busiest.date)}, with ${busiest.count} ${busiest.count === 1 ? "title" : "titles"}.`
          : busiest
            ? "One title at a time so far." // every day is a tie at 1, so no day is the busiest
            : `Nothing logged in the last ${HEATMAP_WEEKS} weeks.`}
      </p>
    </>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-card p-4 sm:p-5">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function StatsView({ username }: { username: string }) {
  const { wanted, lookup } = useProfileLogs(username);
  const catalog = useSampleCatalog(); // loads alongside the logs (speed pass, Dec 2026)
  const today = useToday(); // changes at midnight, so the heatmap moves on by itself
  const { user } = useAuth();
  // Which year the recap shows. null = "the newest year with entries".
  const [pickedYear, setPickedYear] = useState<number | null>(null);

  // Check the error first: an error with no catalog yet used to stay hidden
  // behind the skeleton (bug hunt, Dec 2026).
  if (lookup?.error) return <p className="text-danger">{lookup.error}</p>;
  if (!lookup || !catalog) return <SkeletonRows label="Loading stats" />;

  const profile = lookup.profile;
  if (!profile) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">No one here yet</h1>
        <p className="mt-2 text-muted">There is no user called @{wanted}.</p>
      </div>
    );
  }

  // Older items have no genres yet: borrow them from the samples when possible.
  const logs = fillLogGenres(lookup.logs, catalog);
  const counts = countByType(logs);
  const typeRows = MEDIA_TYPES.map((type) => ({ type, count: counts[type] }));
  const ratings = ratingDistribution(logs);
  const tags = topTags(logs);
  const years = recapYears(logs);
  const year = pickedYear !== null && years.includes(pickedYear) ? pickedYear : (years[0] ?? null);
  const recap = year !== null ? yearlyRecap(logs, year) : null;
  const name = profile.display_name || profile.username;
  const isMe = user?.id === profile.id;

  return (
    <div>
      <p className="text-sm">
        <Link href={`/u/${profile.username}`} className="text-accent hover:underline">
          ← @{profile.username}
        </Link>
      </p>
      <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">{name}&apos;s stats</h1>

      {lookup.logsError && (
        <p role="alert" className="mt-6 text-sm text-danger">
          {lookup.logsError}
        </p>
      )}

      {logs.length === 0 && !lookup.logsError ? (
        <EmptyState
          picture="reel"
          title="No numbers yet"
          action={isMe ? { href: "/search", label: "Log your first title" } : undefined}
        >
          Your stats start rolling after the first thing you log.
        </EmptyState>
      ) : (
        // One column on phones, two from the "md" breakpoint (768px) up.
        // "grid-cols-1" matters: without it the phone column grows as wide as the
        // 6-month heatmap and pushes every card past the screen edge. With it, the
        // column stays screen-wide and the heatmap scrolls sideways on its own.
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Only you see your own challenges (they live on your device). */}
          {isMe && user && (
            <div className="md:col-span-2">
              <ChallengesCard userId={user.id} logs={logs} />
            </div>
          )}

          <div className="md:col-span-2">
            <Card title="Diary, last 6 months">
              <DiaryHeatmap grid={diaryHeatmap(logs, today)} />
            </Card>
          </div>

          <Card title="By media type">
            <ul className="space-y-2">
              {typeRows.map((row) => (
                <Bar key={row.type} label={TYPE_LABELS[row.type].many} count={row.count} max={maxCount(typeRows)} />
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">Each item counts once, even if logged again.</p>
          </Card>

          <Card title="Ratings">
            {ratings.rated === 0 ? (
              <p className="text-sm text-muted">No ratings yet.</p>
            ) : (
              <>
                {/* Vertical bars, 0.5★ to 5★, like Letterboxd's rating histogram. */}
                <div
                  className="flex h-28 items-end gap-1"
                  role="img"
                  // The bars' numbers in words (before, only "Rating distribution of 12 rated items").
                  aria-label={`Rating distribution. ${ratingHistogramLabel(ratings.buckets)}`}
                >
                  {ratings.buckets.map((bucket) => (
                    <div
                      key={bucket.rating}
                      className="flex h-full flex-1 flex-col justify-end"
                      title={`${bucket.rating}★: ${bucket.count}`}
                    >
                      <div
                        className="rounded-t bg-accent"
                        style={{ height: `${barPercent(bucket.count, maxCount(ratings.buckets))}%` }}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-xs text-muted">
                  <span>½★</span>
                  <span>5★</span>
                </div>
                <p className="mt-3 text-sm text-muted">
                  {ratings.rated} rated · average{" "}
                  <strong className="text-ink">{ratings.average!.toFixed(1)}★</strong>
                </p>
              </>
            )}
          </Card>

          <Card title="Top genres">
            {tags.length === 0 ? (
              <p className="text-sm text-muted">No genres known yet for these items.</p>
            ) : (
              <ul className="space-y-2">
                {tags.map((row) => (
                  <Bar key={row.tag} label={TAG_LABELS[row.tag]} count={row.count} max={maxCount(tags)} />
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">
              Shared tags across movies, anime, books and games. &quot;Want to&quot; items don&apos;t count.
            </p>
          </Card>

          {recap && (
            <Card title={`${recap.year} recap`}>
              {years.length > 1 && (
                <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Pick a year">
                  {years.map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setPickedYear(y)}
                      aria-pressed={y === recap.year}
                      className={`min-h-11 rounded-full border px-4 text-sm ${
                        y === recap.year
                          ? "border-accent bg-accent-soft text-accent"
                          : "border-line-strong text-ink hover:bg-raised"
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              )}
              <dl className="grid grid-cols-3 gap-3 text-center">
                <div>
                  <dt className="text-xs text-muted">Diary entries</dt>
                  <dd className="text-2xl font-bold tabular-nums">{recap.entries}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Finished</dt>
                  <dd className="text-2xl font-bold tabular-nums">{recap.finished}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Average</dt>
                  <dd className="text-2xl font-bold tabular-nums">
                    {recap.averageRating !== null ? `${recap.averageRating.toFixed(1)}★` : "–"}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-sm text-ink">
                {MEDIA_TYPES.filter((type) => recap.finishedByType[type] > 0)
                  .map(
                    (type) =>
                      `${recap.finishedByType[type]} ${recap.finishedByType[type] === 1 ? TYPE_LABELS[type].one.toLowerCase() : TYPE_LABELS[type].many.toLowerCase()}`,
                  )
                  .join(" · ") || "Nothing finished yet this year."}
              </p>
              {(recap.topTag || recap.busiestMonth) && (
                <p className="mt-2 text-sm text-muted">
                  {recap.topTag && (
                    <>
                      Top genre: <strong className="text-ink">{TAG_LABELS[recap.topTag.tag]}</strong>.{" "}
                    </>
                  )}
                  {recap.busiestMonth && (
                    <>
                      Busiest month: <strong className="text-ink">{recap.busiestMonth.label}</strong> (
                      {recap.busiestMonth.count}).
                    </>
                  )}
                </p>
              )}
              {recap.topRated.length > 0 && (
                <>
                  <h3 className="mt-4 text-sm font-semibold text-ink">Best rated</h3>
                  <ol className="mt-2 grid grid-cols-3 gap-3">
                    {recap.topRated.map((log) => (
                      <li key={log.id}>
                        <Link href={mediaItemPath(log.media)} className="block">
                          <Poster src={log.media.cover_url} title={log.media.title} sizes="(min-width: 640px) 200px, 33vw" />
                          <span className="mt-1 block truncate text-xs text-ink">{log.media.title}</span>
                          <StarRating rating={log.rating} className="text-xs" />
                        </Link>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              <p className="mt-4 text-sm">
                <Link href={`/u/${profile.username}/year/${recap.year}`} className="font-semibold text-accent hover:underline">
                  See {recap.year} in review →
                </Link>
              </p>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
