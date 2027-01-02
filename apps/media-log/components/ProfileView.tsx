"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getMediaStore } from "@/lib/media";
import { countByType, groupByType, latestLogPerItem, TYPE_LABELS } from "@/lib/media/display";
import { MEDIA_TYPES } from "@/lib/media/types";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { FollowButton } from "./FollowButton";
import { PosterGrid } from "./PosterGrid";
import { useProfileLogs } from "./useProfileLogs";
import { EmptyState } from "./EmptyState";
import { SkeletonProfile } from "./Skeleton";
import { TasteMatchCard } from "./TasteMatchCard";
import { createLatestGate } from "@/lib/ui/latest";

// Who follows this profile and whom it follows, for the counters and the button.
type Follows = { profileId: string; followers: string[]; following: string[] };

/** Loads the follow lists of a profile. `reload` is called after you follow/unfollow. */
function useFollows(profileId: string | null) {
  const [follows, setFollows] = useState<Follows | null>(null);
  // Follow then unfollow fast = two reloads that can answer in either order:
  // only the newest counts (lib/ui/latest.ts), so the counter can't go back.
  const [gate] = useState(createLatestGate);

  const reload = useCallback(() => {
    if (!profileId) return;
    const ticket = gate.start();
    const store = getMediaStore();
    Promise.all([store.getFollowers(profileId), store.getFollowing(profileId)])
      .then(([followers, following]) => {
        if (gate.isLatest(ticket)) setFollows({ profileId, followers, following });
      })
      // Counters are a bonus: if they fail to load (e.g. offline), the profile still shows.
      .catch(() => {});
    return gate.cancel;
  }, [profileId, gate]);

  useEffect(() => reload(), [reload]);
  // Same "stale answer" rule as useProfileLogs: an answer for another profile counts as loading.
  return { follows: follows && follows.profileId === profileId ? follows : null, reload };
}

export function ProfileView({ username }: { username: string }) {
  const { user, profile: myProfile } = useAuth();
  // Loading the profile and its logs is shared with the diary page (see useProfileLogs.ts).
  const { wanted, lookup } = useProfileLogs(username);
  const { follows, reload: reloadFollows } = useFollows(lookup?.profile?.id ?? null);

  // Still loading (or loading a different username after navigation).
  if (!lookup) {
    return <SkeletonProfile />;
  }

  if (lookup.error) {
    return <p className="text-danger">{lookup.error}</p>;
  }

  const profile = lookup.profile;
  if (!profile) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">No one here yet</h1>
        <p className="mt-2 text-muted">There is no user called @{wanted}.</p>
        <Link href="/" className="mt-6 inline-block text-accent hover:underline">
          Back home
        </Link>
      </div>
    );
  }

  const isMe = user?.id === profile.id;
  // True when someone else's profile is set to private.
  const hidden = !isMe && profile.is_private === true;
  const name = profile.display_name || profile.username;
  // Each item once (its most recent log), split by type, and how many of each type.
  const groups = groupByType(latestLogPerItem(lookup.logs));
  const counts = countByType(lookup.logs);

  return (
    <div>
      {/* Header: stacks on phones, side by side from the "sm" breakpoint (640px) up. */}
      <section className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        {/* Placeholder avatar: the first letter of the name. Real avatars come later. */}
        <Avatar name={name} size="lg" />
        <div>
          <h1 className="text-4xl leading-tight sm:text-5xl">{name}</h1>
          <p className="text-muted">@{profile.username}</p>
          <p className="mt-2 max-w-prose text-ink">
            {profile.bio || (isMe ? "No bio yet. You'll be able to add one later." : "No bio yet.")}
          </p>
          {/* Followers, following, and the follow button. */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-muted sm:justify-start">
            {follows && (
              <>
                <span>
                  <strong className="text-ink tabular-nums">{follows.followers.length}</strong>{" "}
                  {follows.followers.length === 1 ? "follower" : "followers"}
                </span>
                <span>
                  <strong className="text-ink tabular-nums">{follows.following.length}</strong> following
                </span>
              </>
            )}
            {isMe && (
              <>
                <span className="inline-block rounded-full bg-accent-soft px-3 py-1 text-xs text-accent">
                  {profile.is_private ? "This is you (private)" : "This is you"}
                </span>
                <Link href="/settings" className="text-accent hover:underline">
                  Settings
                </Link>
              </>
            )}
            {/* You can follow others once you have a profile yourself (the database needs it). */}
            {!isMe && user && myProfile && follows && (
              <FollowButton
                userId={profile.id}
                following={follows.followers.includes(user.id)}
                onChange={reloadFollows}
              />
            )}
          </div>
        </div>
      </section>

      {/* Private profile seen by someone else: the database already sends no logs,
          so we explain why instead of showing empty counters. */}
      {hidden && (
        <section className="mt-10 rounded-lg border border-dashed border-line-strong p-10 text-center">
          <h2 className="text-lg font-semibold">This profile is private</h2>
          <p className="mt-2 text-muted">Only @{profile.username} can see what they log.</p>
        </section>
      )}

      {!hidden && (
        <>
          {/* One counter per media type you have logged, as one line that wraps
              like a sentence ("5 Movies  2 Series  1 Book"). Types at 0 are left
              out: seven boxes of "0" said nothing and pushed the posters down. */}
          {MEDIA_TYPES.some((type) => counts[type] > 0) && (
            <ul aria-label="Logged, by type" className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-1 sm:justify-start">
              {MEDIA_TYPES.filter((type) => counts[type] > 0).map((type) => (
                <li key={type} className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold tabular-nums">{counts[type]}</span>
                  <span className="text-sm text-muted">{counts[type] === 1 ? TYPE_LABELS[type].one : TYPE_LABELS[type].many}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Taste match: only on someone else's profile, when you're logged in. */}
          {!isMe && user && lookup.logs.length > 0 && (
            <TasteMatchCard myId={user.id} theirLogs={lookup.logs} theirName={`@${profile.username}`} />
          )}

          {lookup.logsError && (
            <p role="alert" className="mt-6 text-sm text-danger">
              {lookup.logsError}
            </p>
          )}

          {groups.length > 0 ? (
            <>
              <p className="mt-8 flex flex-wrap justify-center gap-x-4 text-sm sm:justify-end [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center">
                <Link href={`/u/${profile.username}/diary`} className="text-accent hover:underline">
                  Diary
                </Link>
                <Link href={`/u/${profile.username}/lists`} className="text-accent hover:underline">
                  Lists
                </Link>
                <Link href={`/u/${profile.username}/stats`} className="text-accent hover:underline">
                  Stats
                </Link>
                <Link href={`/u/${profile.username}/tiers`} className="text-accent hover:underline">
                  Tier list
                </Link>
                {isMe && (
                  <Link href="/search" className="text-accent hover:underline">
                    Log something else
                  </Link>
                )}
              </p>
              {/* One section per media type that has something in it. */}
              {groups.map((group) => (
                <section key={group.type} className="mt-6">
                  <h2 className="mb-4 text-xl font-semibold">
                    {TYPE_LABELS[group.type].many}{" "}
                    <span className="text-base font-normal text-muted">{group.logs.length}</span>
                  </h2>
                  <PosterGrid logs={group.logs} />
                </section>
              ))}
            </>
          ) : (
            <EmptyState
              picture="shelf"
              title={isMe ? "Your shelf is empty" : "An empty shelf"}
              action={isMe ? { href: "/search", label: "Find a title" } : undefined}
            >
              {isMe ? (
                <p>Log the last movie, show, book or game you finished. Its poster lands here.</p>
              ) : (
                <p>@{profile.username} hasn&apos;t logged anything yet.</p>
              )}
              <p className="mt-3 text-sm">
                <Link href={`/u/${profile.username}/lists`} className="text-accent hover:underline">
                  {isMe ? "My lists" : "Lists"}
                </Link>
              </p>
            </EmptyState>
          )}
        </>
      )}
    </div>
  );
}
