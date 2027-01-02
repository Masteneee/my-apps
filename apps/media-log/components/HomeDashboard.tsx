"use client";
// The home screen once you're signed in (with a username):
// 0. "Keep going" (<KeepGoing />): what you're in the middle of, with a quick +1.
//    Then "What next?" (<WhatNext />): one title from your want-to list.
// 1. "New from friends": a strip of posters, what the people you follow
//    watched, read and played lately, with their rating.
// 2. "Picked for you": one row per media type (movies, series, anime, manga,
//    books, games). The choosing is in lib/media/home.ts; this file only loads
//    the data and draws it.
// 3. "Bridge picks" (<HomePicks />) stays at the bottom.

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { authMode } from "@/lib/auth";
import { getDemoStorage } from "@/lib/auth/mock";
import { getMediaStore, type MediaResult, type LogWithMedia, type SocialLog } from "@/lib/media";
import { logProgressLabel, TYPE_LABELS } from "@/lib/media/display";
import { displayName } from "@/lib/media/feed";
import {
  exploreRows,
  friendActivity,
  homeRows,
  keepGoing,
  shortName,
  type ExploreRow,
  type HomePick,
  type HomeRow,
} from "@/lib/media/home";
import { mediaItemPath } from "@/lib/media/links";
import { fillLogGenres, mediaResultKey } from "@/lib/media/recommend";
import { wantTo } from "@/lib/media/shelf";
import { TAG_LABELS } from "@/lib/media/tags";
import { synopsisStart } from "@/lib/media/title";
import { loadSampleCatalog } from "@/lib/sources/load-catalog";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { FirstSteps } from "./FirstSteps";
import { HomePicks } from "./HomePicks";
import { KeepGoing } from "./KeepGoing";
import { WhatNext } from "./WhatNext";
import { LogMediaForm } from "./LogMediaForm";
import { useReturnFocus } from "./useReturnFocus";
import { Poster } from "./Poster";
import { SkeletonRows } from "./Skeleton";
import { createLatestGate } from "@/lib/ui/latest";
import { onLogsChanged } from "@/lib/ui/logs-changed";
import { StarRating } from "./StarRating";

type Loaded = {
  userId: string; // whose home this is (stale if someone else logs in)
  going: LogWithMedia[]; // what you are in the middle of
  next: LogWithMedia[]; // your want-to list, for "What next?"
  strip: SocialLog[];
  rows: HomeRow[];
  explore: ExploreRow[]; // genre rows, shown a few at a time as you scroll
  followingCount: number;
  myLogCount: number; // for the "three things to start" card
};

/** How many genre rows appear each time you reach the bottom. */
const EXPLORE_BATCH = 3;

async function loadHome(userId: string): Promise<Loaded> {
  const store = getMediaStore();
  // Six requests at the same time instead of one after the other.
  // (The sample catalog loads at the same time: see lib/sources/load-catalog.ts.)
  const [myLogs, feed, dbItems, following, ratings, catalog] = await Promise.all([
    store.getLogsForUser(userId),
    store.getFeed(),
    store.listMediaItems(),
    store.getFollowing(userId),
    store.listRatings(),
    loadSampleCatalog().catch((): MediaResult[] => []), // extras only: a failed download = no samples
  ]);
  // Older cached items have no genres: borrow them from the samples.
  const filledFeed = fillLogGenres(feed, catalog) as SocialLog[];
  const input = { myLogs: fillLogGenres(myLogs, catalog), feed: filledFeed, dbItems, catalog, me: userId, ratings };
  const rows = homeRows(input);
  // What the six rows already show goes last in the genre rows, so scrolling brings new things first.
  const shown = new Set(rows.flatMap((row) => row.picks.map((pick) => mediaResultKey(pick.candidate.media))));
  return {
    userId,
    going: keepGoing(myLogs),
    next: wantTo(myLogs),
    strip: friendActivity(feed),
    rows,
    explore: exploreRows(input, shown),
    followingCount: following.length,
    myLogCount: myLogs.length,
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
          <StarRating rating={log.rating} />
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
function PickCard({ pick, onLog }: { pick: HomePick; onLog: (media: MediaResult, button: HTMLElement) => void }) {
  const { media } = pick.candidate;
  // Every title has its own page now, even if nobody logged it yet.
  const href = mediaItemPath({ type: media.type, source: media.source, source_id: media.sourceId });
  const synopsis = synopsisStart(media.overview);
  // The reason's style tells you its kind at a glance: friends = bold ink,
  // same creator = ink, your taste / other fans / everyone = normal, starter filler = faint.
  const reasonClass =
    pick.kind === "friends"
      ? "font-semibold text-ink"
      : pick.kind === "creator"
        ? "text-ink"
        : pick.kind === "starter"
          ? "text-muted"
          : "text-muted";
  return (
    <li className="flex w-32 shrink-0 flex-col sm:w-36">
      <Link href={href} className="group block">
        <div className="transition group-hover:-translate-y-0.5">
          <Poster src={media.coverUrl} title={media.title} sizes="144px" />
        </div>
        <p className="mt-2 line-clamp-2 text-sm font-medium leading-tight text-ink group-hover:underline" title={media.title}>
          {media.title}
        </p>
      </Link>
      <p className={`mt-1 line-clamp-2 text-xs leading-snug ${reasonClass}`}>{pick.reason}</p>
      {/* The start of the synopsis, so you know what it's about before you click. */}
      {/* 2 lines, not 3. The full synopsis is on the title page. */}
      {synopsis && <p className="mt-1 line-clamp-2 text-xs leading-snug text-muted">{synopsis}</p>}
      <button
        type="button"
        // A stable key (not a position), so focus comes back to THIS title's button.
        data-return-focus={mediaResultKey(media)}
        onClick={(event) => onLog(media, event.currentTarget)}
        // min-h-11 = 44px, a finger-sized target; the text itself stays small.
        className="mt-auto inline-flex min-h-11 min-w-11 items-center self-start text-xs font-medium text-accent hover:underline"
      >
        {/* The title is read too: a page of "Log it" buttons is useless to a screen reader. */}
        + Log it<span className="sr-only">: {media.title}</span>
      </button>
    </li>
  );
}

/**
 * The endless bottom of the home screen: genre rows, EXPLORE_BATCH at a time.
 * An invisible line (the "sentinel") sits under the last row; when it scrolls
 * into view, IntersectionObserver tells us, and we show the next few rows.
 * That's how "infinite scroll" works: no button, the page just keeps going.
 */
function Explore({ rows, onLog }: { rows: ExploreRow[]; onLog: (media: MediaResult, button: HTMLElement) => void }) {
  const [visible, setVisible] = useState(EXPLORE_BATCH);
  const sentinel = useRef<HTMLDivElement>(null);
  const done = visible >= rows.length;

  useEffect(() => {
    const element = sentinel.current;
    if (!element || done) return;
    // rootMargin "600px": start loading a bit BEFORE you reach the bottom, so you never wait.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible((count) => count + EXPLORE_BATCH);
      },
      { rootMargin: "600px" },
    );
    observer.observe(element);
    return () => observer.disconnect(); // stop watching when the page changes
    // `visible` is in the list on purpose: after each batch the effect runs again
    // and makes a NEW observer. A new observer always reports once at the start, so
    // if the line is still on screen (the new rows were short), the next batch loads
    // too. An old observer only speaks when the line enters or leaves the screen.
  }, [done, visible]);

  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="explore" className="space-y-8">
      <SectionTitle id="explore">Keep exploring</SectionTitle>
      {rows.slice(0, visible).map((row) => (
        <div key={row.tag}>
          <h3 className="text-lg font-bold">
            {TAG_LABELS[row.tag]}, in every format
            {row.liked && <span className="ml-2 text-xs font-normal text-muted">you like this</span>}
          </h3>
          <Strip label={`${TAG_LABELS[row.tag]} picks`}>
            {row.picks.map((pick) => (
              <PickCard key={mediaResultKey(pick.candidate.media)} pick={pick} onLog={onLog} />
            ))}
          </Strip>
        </div>
      ))}
      <div ref={sentinel} aria-hidden="true" />
      {done ? (
        <p className="rounded-lg border border-dashed border-line-strong p-6 text-center text-sm text-muted">
          That&apos;s every genre for now.{" "}
          <Link href="/search" className="text-accent hover:underline">
            Search
          </Link>{" "}
          to find more, and every title you log makes these rows smarter.
        </p>
      ) : (
        // text-muted, not text-faint: faint is for decoration and is too light to read.
        <p role="status" className="text-center text-sm text-muted">Loading more...</p>
      )}
    </section>
  );
}

// A row you can swipe sideways (overflow-x-auto) without the whole page scrolling sideways.
// No CSS "scroll snap" on purpose: when the row reloads with a new first card,
// the browser would jump to keep the OLD first card in view and hide the new one.
// "relative" matters: each "+ Log it" button holds a hidden label for screen
// readers (sr-only), which is position: absolute. An absolute element is only
// clipped by a scrolling box that is ALSO positioned; without "relative" the
// hidden labels of the off-screen cards made the whole page 2000px wide.
function Strip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <ul aria-label={label} className="relative -mx-4 mt-4 flex gap-4 overflow-x-auto px-4 pb-2">
      {children}
    </ul>
  );
}

export function HomeDashboard() {
  const { user, profile } = useAuth();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MediaResult | null>(null);
  const userId = user?.id ?? null;
  // The log form replaces the whole home screen; this puts focus back afterwards.
  const focusBack = useReturnFocus();
  const openLog = useCallback(
    (media: MediaResult, button: HTMLElement) => {
      focusBack.remember(button);
      setSelected(media);
    },
    [focusBack],
  );
  // reload() runs on page load AND after you log something or press Undo.
  // Two reloads can answer in either order; the gate keeps only the newest,
  // so a slow answer from before Undo can't bring back what you just undid.
  // useState(createLatestGate): one gate for the life of this component.
  const [gate] = useState(createLatestGate);

  const reload = useCallback(() => {
    if (!userId) return;
    const ticket = gate.start();
    loadHome(userId)
      .then((result) => {
        if (gate.isLatest(ticket)) {
          setLoaded(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (gate.isLatest(ticket)) setError(err instanceof Error ? err.message : "Could not load your home screen.");
      });
    return gate.cancel; // leaving the page: ignore answers still on their way
  }, [userId, gate]);

  // A short way to say two things. reload() returns gate.cancel, and whatever an
  // effect returns is its "cleanup": React calls it when the page is left or before
  // the effect runs again. And because reload is rebuilt by useCallback only when
  // userId changes, this effect re-runs exactly when someone else logs in.
  useEffect(() => reload(), [reload]);
  // An Undo or a delete from the page you just left finishes now: show it here.
  useEffect(() => onLogsChanged(reload), [reload]);

  /** Demo mode only: add the 3 made-up people AND follow them, so the strip fills up at once. */
  async function addAndFollowDemoPeople() {
    setError(null);
    try {
      // Speed pass (Dec 2026): the demo seed is only needed when this button is
      // pressed, so it's loaded here with import() instead of with the page.
      const { DEMO_PEOPLE, seedDemoPeople } = await import("@/lib/demo/seed");
      seedDemoPeople(getDemoStorage()); // does nothing if they're already there
      const store = getMediaStore();
      // A demo person whose account you deleted can't be followed: skip them.
      for (const person of DEMO_PEOPLE) await store.follow(person.id).catch(() => {});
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
  if (!loaded || loaded.userId !== userId) return <SkeletonRows />;

  if (selected) {
    return (
      <section className="mx-auto max-w-2xl">
        <LogMediaForm
          media={selected}
          cancelLabel="Back to home"
          onCancel={() => {
            // Back to the "Log it" you pressed (or the greeting if that row isn't shown any more).
            focusBack.toTrigger("home-title");
            setSelected(null);
          }}
          onSaved={() => {
            focusBack.toId("home-title"); // the title leaves the rows, so not its button
            setSelected(null);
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
        <div className="max-w-full min-w-0">
          {/* "back" only makes sense once you've been here before. */}
          <p className="text-sm text-muted">{loaded.myLogCount === 0 ? "Welcome," : "Welcome back,"}</p>
          <h1 id="home-title" tabIndex={-1} className="text-4xl leading-tight outline-none sm:text-5xl">
            {name}.
          </h1>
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
          <Link href="/import" className="rounded-md border border-line-strong px-4 py-2 hover:bg-raised">
            Import
          </Link>
        </div>
      </header>

      <FirstSteps userId={userId} logCount={loaded.myLogCount} followingCount={loaded.followingCount} />

      {loaded.going.length > 0 && (
        <section aria-labelledby="keep-going">
          <SectionTitle id="keep-going">Keep going</SectionTitle>
          <Strip label="What you are in the middle of">
            {loaded.going.map((log) => (
              <KeepGoing
                key={log.id}
                log={log}
                // Only this card changes: no need to load the whole home screen again.
                onUpdated={(updated) =>
                  setLoaded((now) => now && { ...now, going: now.going.map((l) => (l.id === updated.id ? updated : l)) })
                }
              />
            ))}
          </Strip>
        </section>
      )}

      {/* With only one title there is nothing to choose. */}
      {loaded.next.length > 1 && (
        <section aria-labelledby="what-next">
          <SectionTitle id="what-next">What next?</SectionTitle>
          <WhatNext titles={loaded.next} />
        </section>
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
                No one followed yet.{" "}
                <Link href="/feed" className="text-accent hover:underline">
                  Find people
                </Link>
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
              Each pick collects points. <strong className="text-ink">Your friends:</strong> people you follow who
              rated it 4★ or more. <strong className="text-ink">Same creator:</strong> made by the director, author,
              studio or developer of something you rated 4★+. <strong className="text-ink">Fans like you:</strong>{" "}
              people who loved your favorites and loved this too. <strong className="text-ink">Your taste:</strong>{" "}
              genres it shares with your favorites. <strong className="text-ink">Everyone:</strong> a high average
              rating from several people. Things that look like what you rated 2★ or less lose points. The line under
              each cover says which part counted most. Things you already logged never show up.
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
                  <PickCard key={mediaResultKey(pick.candidate.media)} pick={pick} onLog={openLog} />
                ))}
              </Strip>
            </div>
          ),
        )}
      </section>

      {/* The cross-media "bridge" picks, the app's bigger mission. */}
      <HomePicks onLogged={reload} />

      <Explore rows={loaded.explore} onLog={openLog} />
    </div>
  );
}
