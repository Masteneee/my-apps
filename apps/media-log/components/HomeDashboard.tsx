"use client";
// The home screen once you're signed in (with a username):
// 1. "New from friends": a strip of posters, what the people you follow
//    watched, read and played lately, with their rating.
// 2. "Picked for you": one row per media type (movies, series, anime, manga,
//    books, games). The choosing is in lib/media/home.ts; this file only loads
//    the data and draws it.
// 3. "Bridge picks" (Stage 6, <HomePicks />) stays at the bottom.

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { authMode } from "@/lib/auth";
import { DEMO_PEOPLE, seedDemoPeople } from "@/lib/demo/seed";
import { getMediaStore, type MediaResult, type SocialLog } from "@/lib/media";
import { logProgressLabel, ratingToStars, TYPE_LABELS } from "@/lib/media/display";
import { displayName } from "@/lib/media/feed";
import { friendActivity, homeRows, shortName, type HomePick, type HomeRow } from "@/lib/media/home";
import { mediaItemPath } from "@/lib/media/links";
import { fillLogGenres, mediaResultKey } from "@/lib/media/recommend";
import { sampleCatalog } from "@/lib/sources/catalog";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { HomePicks } from "./HomePicks";
import { LogMediaForm } from "./LogMediaForm";
import { Poster } from "./Poster";

type Loaded = {
  userId: string; // whose home this is (stale if someone else logs in)
  strip: SocialLog[];
  rows: HomeRow[];
  followingCount: number;
};

async function loadHome(userId: string): Promise<Loaded> {
  const store = getMediaStore();
  // Four requests at the same time instead of one after the other.
  const [myLogs, feed, dbItems, following] = await Promise.all([
    store.getLogsForUser(userId),
    store.getFeed(),
    store.listMediaItems(),
    store.getFollowing(userId),
  ]);
  const catalog = sampleCatalog();
  // Items cached before Stage 6 have no genres: borrow them from the samples.
  const filledFeed = fillLogGenres(feed, catalog) as SocialLog[];
  return {
    userId,
    strip: friendActivity(feed),
    rows: homeRows({ myLogs: fillLogGenres(myLogs, catalog), feed: filledFeed, dbItems, catalog }),
    followingCount: following.length,
  };
}

/** A small section title with a thin rule after it, our own "diary page" look. */
function SectionTitle({ id, children, action }: { id: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3">
      <h2 id={id} className="shrink-0 text-xs font-bold uppercase tracking-[0.18em] text-ink">
        {children}
      </h2>
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
      {action}
    </div>
  );
}

/** One poster in "New from friends": the cover, who, and how they rated it. */
function FriendCard({ log }: { log: SocialLog }) {
  const name = shortName(log.author);
  const progress = log.status === "in_progress" ? logProgressLabel(log) : null;
  return (
    <li className="w-28 shrink-0 sm:w-32">
      <Link href={mediaItemPath(log.media)} className="block transition hover:-translate-y-0.5">
        <Poster src={log.media.cover_url} title={log.media.title} sizes="128px" />
      </Link>
      <Link href={`/u/${log.author.username}`} className="mt-2 flex items-center gap-1.5 hover:underline">
        <Avatar name={displayName(log.author)} size="xs" />
        <span className="truncate text-xs font-medium text-ink">{name}</span>
      </Link>
      <p className="mt-0.5 text-xs text-muted">
        {log.rating !== null ? (
          <span className="text-ink" aria-label={`${log.rating} out of 5 stars`}>
            {ratingToStars(log.rating)}
          </span>
        ) : log.status === "in_progress" ? (
          // No rating yet: say where they are instead ("ep 6/9").
          <>in progress{progress ? ` · ${progress}` : ""}</>
        ) : (
          TYPE_LABELS[log.media.type].one
        )}
      </p>
    </li>
  );
}

/** One card in a "Picked for you" row: cover, title, why, and a Log button. */
function PickCard({ pick, onLog }: { pick: HomePick; onLog: (media: MediaResult) => void }) {
  const { media, mediaItemId } = pick.candidate;
  // Items someone already logged have an item page; sample-only items don't yet.
  const href = mediaItemId
    ? mediaItemPath({ type: media.type, source: media.source, source_id: media.sourceId })
    : null;
  const poster = <Poster src={media.coverUrl} title={media.title} sizes="128px" />;
  // The reason's style tells you its kind at a glance: friends = bold ink,
  // your taste = normal, starter filler = faint.
  const reasonClass =
    pick.kind === "friends" ? "font-semibold text-ink" : pick.kind === "taste" ? "text-muted" : "text-faint";
  return (
    <li className="flex w-28 shrink-0 flex-col sm:w-32">
      {href ? (
        <Link href={href} className="block transition hover:-translate-y-0.5">
          {poster}
        </Link>
      ) : (
        poster
      )}
      <p className="mt-2 line-clamp-2 text-sm font-medium leading-tight text-ink" title={media.title}>
        {media.title}
      </p>
      <p className={`mt-1 line-clamp-2 text-xs leading-snug ${reasonClass}`}>{pick.reason}</p>
      <button
        type="button"
        onClick={() => onLog(media)}
        className="mt-auto self-start pt-2 text-xs font-medium text-accent hover:underline"
      >
        + Log it
      </button>
    </li>
  );
}

// A row you can swipe sideways (overflow-x-auto) without the whole page scrolling sideways.
// No CSS "scroll snap" on purpose: when the row reloads with a new first card,
// the browser would jump to keep the OLD first card in view and hide the new one.
function Strip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <ul aria-label={label} className="-mx-4 mt-4 flex gap-4 overflow-x-auto px-4 pb-2">
      {children}
    </ul>
  );
}

export function HomeDashboard() {
  const { user, profile } = useAuth();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MediaResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const userId = user?.id ?? null;

  const reload = useCallback(() => {
    if (!userId) return;
    let cancelled = false;
    loadHome(userId)
      .then((result) => {
        if (!cancelled) {
          setLoaded(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load your home screen.");
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => reload(), [reload]);

  /** Demo mode only: add the 3 made-up people AND follow them, so the strip fills up at once. */
  async function addAndFollowDemoPeople() {
    setError(null);
    try {
      seedDemoPeople(window.localStorage); // does nothing if they're already there
      const store = getMediaStore();
      for (const person of DEMO_PEOPLE) await store.follow(person.id);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the demo people.");
    }
  }

  if (!profile || !userId) return null;
  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    );
  }
  if (!loaded || loaded.userId !== userId) return <p className="text-muted">Loading your home...</p>;

  if (selected) {
    return (
      <section className="mx-auto max-w-2xl">
        <LogMediaForm
          media={selected}
          cancelLabel="Back to home"
          onCancel={() => setSelected(null)}
          onSaved={(log) => {
            setSelected(null);
            setMessage(`Logged ${log.media.title}.`);
            reload(); // it's logged now, so it leaves the rows
          }}
        />
      </section>
    );
  }

  const name = profile.display_name || profile.username;

  return (
    <div className="space-y-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Welcome back,</p>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{name}.</h1>
        </div>
        <div className="flex gap-2 text-sm">
          <Link
            href="/search"
            className="rounded-md bg-accent px-4 py-2 font-medium text-accent-ink hover:bg-accent-hover"
          >
            Log something
          </Link>
          <Link href={`/u/${profile.username}/diary`} className="rounded-md border border-line-strong px-4 py-2 hover:bg-raised">
            My diary
          </Link>
        </div>
      </header>

      {message && (
        <p role="status" className="rounded-md bg-ok/15 px-4 py-2 text-sm text-ok">
          {message}
        </p>
      )}

      <section aria-labelledby="from-friends">
        <SectionTitle
          id="from-friends"
          action={
            <Link href="/feed" className="shrink-0 text-xs text-accent hover:underline">
              Full feed and reviews
            </Link>
          }
        >
          New from friends
        </SectionTitle>

        {loaded.strip.length > 0 ? (
          <Strip label="What your friends logged lately">
            {loaded.strip.map((log) => (
              <FriendCard key={log.id} log={log} />
            ))}
          </Strip>
        ) : (
          <div className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-sm text-muted">
            {loaded.followingCount === 0 ? (
              <p>
                You don&apos;t follow anyone yet. Find people on the{" "}
                <Link href="/feed" className="text-accent hover:underline">
                  feed page
                </Link>{" "}
                and their posters show up here.
              </p>
            ) : (
              <p>The people you follow haven&apos;t logged anything yet.</p>
            )}
            {authMode === "mock" && loaded.followingCount === 0 && (
              <button
                type="button"
                onClick={addAndFollowDemoPeople}
                className="mt-3 rounded-md bg-accent px-3 py-1.5 font-medium text-accent-ink hover:bg-accent-hover"
              >
                Demo: add 3 made-up friends
              </button>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="for-you" className="space-y-8">
        <div>
          <SectionTitle id="for-you">Picked for you</SectionTitle>
          <details className="mt-2 text-sm text-muted">
            <summary className="cursor-pointer select-none hover:text-ink">How are these picked?</summary>
            <p className="mt-2 max-w-2xl">
              Each pick gets points two ways. <strong className="text-ink">Your taste:</strong> genres it shares with
              things you rated 4★ or more. <strong className="text-ink">Your friends:</strong> people you follow who
              rated it 4★ or more count double. The line under each cover says which one won. Things you already
              logged never show up. When there isn&apos;t enough to go on yet, a row fills with good places to start.
            </p>
          </details>
        </div>

        {loaded.rows.map((row) =>
          row.picks.length === 0 ? null : (
            <div key={row.type} aria-labelledby={`row-${row.type}`}>
              <h3 id={`row-${row.type}`} className="text-lg font-bold">
                {TYPE_LABELS[row.type].many}
              </h3>
              <Strip label={`Picked for you: ${TYPE_LABELS[row.type].many}`}>
                {row.picks.map((pick) => (
                  <PickCard key={mediaResultKey(pick.candidate.media)} pick={pick} onLog={setSelected} />
                ))}
              </Strip>
            </div>
          ),
        )}
      </section>

      {/* Stage 6: the cross-media "bridge" picks, the app's bigger mission. */}
      <HomePicks />
    </div>
  );
}
