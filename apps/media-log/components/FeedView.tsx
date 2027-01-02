"use client";
// The home feed /feed: what the people you follow logged and reviewed, newest
// first, with likes. Plus "People to follow", and in demo mode a button that
// adds 3 made-up demo people (lib/demo/seed.ts) so there is someone to follow.

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { authMode, getAuthService, type Profile } from "@/lib/auth";
import { getDemoStorage } from "@/lib/auth/mock";
import { DEMO_PASSWORD, DEMO_PEOPLE, hasDemoPeople, seedDemoPeople } from "@/lib/demo/seed";
import { getMediaStore, type SocialLog } from "@/lib/media";
import { applyLikeChange, displayName } from "@/lib/media/feed";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { FollowButton } from "./FollowButton";
import { SocialLogCard } from "./SocialLogCard";
import { EmptyState } from "./EmptyState";
import { SkeletonRows } from "./Skeleton";
import { createLatestGate } from "@/lib/ui/latest";

type Loaded = {
  userId: string; // whose feed this is (stale if someone else logs in)
  feed: SocialLog[];
  following: string[];
  people: Profile[]; // everyone else, newest accounts first
  demoSeeded: boolean;
  error: string | null;
};

async function loadFeed(userId: string): Promise<Loaded> {
  const store = getMediaStore();
  // Promise.all runs the three requests at the same time instead of one after the other.
  const [feed, following, profiles] = await Promise.all([
    store.getFeed(),
    store.getFollowing(userId),
    getAuthService().listProfiles(20),
  ]);
  return {
    userId,
    feed,
    following,
    people: profiles.filter((profile) => profile.id !== userId),
    // localStorage only exists in the browser, so we read it here (in the effect), not while rendering.
    demoSeeded: authMode === "mock" && hasDemoPeople(getDemoStorage()),
    error: null,
  };
}

export function FeedView() {
  const { status, user, profile, profileLoading } = useAuth();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);
  const userId = user?.id ?? null;
  // Following two people quickly starts two reloads; answers can come back in
  // either order. The gate keeps only the newest (see lib/ui/latest.ts), so the
  // older answer, without your second follow, can't win.
  const [gate] = useState(createLatestGate);

  const reload = useCallback(() => {
    if (!userId) return;
    const ticket = gate.start();
    loadFeed(userId)
      .then((result) => {
        if (gate.isLatest(ticket)) setLoaded(result);
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "Could not load your feed.";
        if (gate.isLatest(ticket)) setLoaded({ userId, feed: [], following: [], people: [], demoSeeded: false, error: message });
      });
    return gate.cancel; // leaving the page: ignore answers still on their way
  }, [userId, gate]);

  useEffect(() => reload(), [reload]);

  if (status === "loading" || profileLoading) return <SkeletonRows label="Loading feed" />;
  if (status === "signed-out") {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">Your feed</h1>
        <p className="mt-2 text-muted">
          <Link href="/login" className="text-accent hover:underline">
            Log in
          </Link>{" "}
          to see what the people you follow are watching, reading and playing.
        </p>
      </div>
    );
  }
  if (!profile) {
    return (
      <p className="text-muted">
        <Link href="/onboarding" className="text-accent hover:underline">
          Pick a username
        </Link>{" "}
        first.
      </p>
    );
  }
  if (!loaded || loaded.userId !== userId) return <SkeletonRows label="Loading feed" />;

  function addDemoPeople() {
    setSeedError(null);
    try {
      seedDemoPeople(getDemoStorage());
      reload();
    } catch (err) {
      setSeedError(err instanceof Error ? err.message : "Could not add the demo people.");
    }
  }

  function handleFollowChange() {
    // Following someone changes the feed itself, so load everything again.
    reload();
  }

  const following = new Set(loaded.following);

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_16rem]">
      <section className="min-w-0">
        <h1 className="text-4xl leading-tight sm:text-5xl">Feed</h1>
        <p className="mt-1 text-muted">What the people you follow logged and reviewed, newest first.</p>
        {/* On a phone that box comes after the whole feed, so give a way to jump there. */}
        {loaded.feed.length > 0 && (
          <a href="#people" className="inline-flex min-h-11 items-center text-sm text-accent hover:underline md:hidden">
            Find people
          </a>
        )}

        {loaded.error && (
          <p role="alert" className="mt-6 text-sm text-danger">
            {loaded.error}
          </p>
        )}

        {loaded.feed.length === 0 && !loaded.error ? (
          <EmptyState
            picture="seats"
            title={following.size === 0 ? "The seats are empty" : "Quiet in here"}
            className="mt-8"
          >
            {following.size === 0
              ? "Follow a few people under “People to follow” and what they log shows up here."
              : "The people you follow haven't logged anything yet."}
          </EmptyState>
        ) : (
          <div className="mt-4 divide-y divide-line">
            {loaded.feed.map((log) => (
              <SocialLogCard
                key={log.id}
                log={log}
                onLikeChange={(change) =>
                  setLoaded((previous) =>
                    previous ? { ...previous, feed: applyLikeChange(previous.feed, log.id, change) } : previous,
                  )
                }
              />
            ))}
          </div>
        )}
      </section>

      <aside>
        {authMode === "mock" && (
          // Clearly labeled: this box only exists in demo mode.
          <div className="mb-8 rounded-lg border border-warn/40 bg-warn/10 p-4 text-sm text-warn">
            <p className="font-semibold">Demo mode</p>
            {loaded.demoSeeded ? (
              <p className="mt-1 text-warn">
                Demo people added: {DEMO_PEOPLE.map((p) => p.username).join(", ")}. To act as one of them (for
                example to like a review YOU wrote), log out and log in as <code>{DEMO_PEOPLE[0].email}</code>, password{" "}
                <code>{DEMO_PASSWORD}</code>.
              </p>
            ) : (
              <>
                <p className="mt-1 text-warn">
                  You&apos;re the only person in this browser. Add 3 made-up demo people with logs, reviews, likes and a
                  list, so there is someone to follow.
                </p>
                <button
                  type="button"
                  onClick={addDemoPeople}
                  className="mt-3 rounded-md bg-accent px-3 py-1.5 font-medium text-accent-ink hover:bg-accent-hover"
                >
                  Add demo people
                </button>
              </>
            )}
            {seedError && (
              <p role="alert" className="mt-2 text-danger">
                {seedError}
              </p>
            )}
          </div>
        )}

        <h2 id="people" className="text-lg font-semibold">People to follow</h2>
        {loaded.people.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nobody else has a profile yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {loaded.people.map((person) => (
              <li key={person.id} className="flex items-center gap-3">
                <Avatar name={displayName(person)} />
                <Link href={`/u/${person.username}`} className="min-w-0 flex-1 truncate text-sm hover:underline">
                  <span className="font-medium">{displayName(person)}</span>
                  <span className="block truncate text-xs text-muted">@{person.username}</span>
                </Link>
                <FollowButton userId={person.id} following={following.has(person.id)} onChange={handleFollowChange} />
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
