"use client";
// The diary page /u/[username]/diary: everything someone logged, as a
// timeline grouped by month (newest first), like Letterboxd's diary.
// The grouping is the pure function groupDiaryByMonth() in lib/media/diary.ts,
// and inside a month groupEntriesByDay() puts each day's logs together.
// Each day reads like a cinema's printed calendar: the day number set very
// large in the marquee font on the left, the month as a small label above it,
// and that day's titles beside it.

import Link from "next/link";
import { groupDiaryByMonth, groupEntriesByDay } from "@/lib/media/diary";
import { logProgressLabel, statusLabel, TYPE_LABELS } from "@/lib/media/display";
import { mediaItemPath } from "@/lib/media/links";
import { useAuth } from "./AuthProvider";
import { Poster } from "./Poster";
import { StarRating } from "./StarRating";
import { useProfileLogs } from "./useProfileLogs";
import { EmptyState } from "./EmptyState";
import { SkeletonRows } from "./Skeleton";

export function DiaryView({ username }: { username: string }) {
  const { user } = useAuth();
  const { wanted, lookup } = useProfileLogs(username);

  if (!lookup) return <SkeletonRows label="Loading diary" rows={8} />;
  if (lookup.error) return <p className="text-danger">{lookup.error}</p>;

  const profile = lookup.profile;
  if (!profile) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">No one here yet</h1>
        <p className="mt-2 text-muted">There is no user called @{wanted}.</p>
      </div>
    );
  }

  const isMe = user?.id === profile.id;
  const months = groupDiaryByMonth(lookup.logs);

  return (
    <div>
      <p className="text-sm">
        <Link href={`/u/${profile.username}`} className="text-accent hover:underline">
          ← @{profile.username}
        </Link>
      </p>
      <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">{isMe ? "My diary" : `${profile.display_name || profile.username}'s diary`}</h1>
      <p className="mt-1 text-muted">
        Everything logged, newest first. A log goes on the day it was finished, or else the day it was logged.
      </p>

      {lookup.logsError && (
        <p role="alert" className="mt-6 text-sm text-danger">
          {lookup.logsError}
        </p>
      )}

      {months.length === 0 && !lookup.logsError && (
        <EmptyState
          picture="ticket"
          title="No tickets yet"
          action={isMe ? { href: "/search", label: "Log something" } : undefined}
        >
          Every title you log gets a dated entry here, like a ticket stub you keep.
        </EmptyState>
      )}

      {months.map((month) => (
        <section key={month.key} className="mt-10">
          {/* sticky: the month name stays at the top while you scroll through it.
              Small capitals: the big type is saved for the day numbers. */}
          <h2 className="sticky top-0 z-10 border-b border-line bg-page py-2 font-sans text-xs font-semibold tracking-widest text-muted uppercase">
            {month.label} <span className="font-normal tabular-nums">· {month.entries.length}</span>
          </h2>
          <ol className="divide-y divide-line">
            {groupEntriesByDay(month.entries).map((day) => (
              <li key={day.date} className="flex gap-3 py-4 sm:gap-5">
                {/* The calendar page: month as a small label, the day huge below it.
                    tabular-nums keeps every digit the same width, so 11 and 28 line up. */}
                <div className="w-12 shrink-0 text-center sm:w-16" aria-hidden="true">
                  <span className="block text-[0.65rem] font-semibold tracking-widest text-muted uppercase">
                    {month.label.slice(0, 3)}
                  </span>
                  <span className="font-display block text-5xl leading-none font-extrabold tabular-nums text-ink sm:text-6xl">
                    {day.day}
                  </span>
                </div>
                {/* Screen readers get the date as words instead of the big number. */}
                <span className="sr-only">{`${month.label.split(" ")[0]} ${day.day}`}</span>
                <ol className="min-w-0 flex-1 space-y-3">
                  {day.entries.map(({ log }) => {
                    const progress = logProgressLabel(log);
                    return (
                      <li key={log.id} className="flex items-center gap-4">
                        <Link href={mediaItemPath(log.media)} className="w-10 shrink-0 rounded-md sm:w-12">
                          <Poster src={log.media.cover_url} title={log.media.title} sizes="48px" />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link href={mediaItemPath(log.media)} className="font-medium hover:underline">
                            {log.media.title}
                          </Link>
                          {log.media.year && <span className="text-sm text-muted tabular-nums"> {log.media.year}</span>}
                          <p className="text-sm text-muted">
                            <span className="text-accent">{TYPE_LABELS[log.media.type].one}</span> ·{" "}
                            {statusLabel(log.status, log.media.type)}
                            {progress && ` · ${progress}`}
                            {log.rewatch && " · again"}
                          </p>
                          {log.review_text && <p className="mt-1 line-clamp-2 text-sm text-ink">{log.review_text}</p>}
                        </div>
                        {log.rating !== null && <StarRating rating={log.rating} className="shrink-0 text-sm" />}
                      </li>
                    );
                  })}
                </ol>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
