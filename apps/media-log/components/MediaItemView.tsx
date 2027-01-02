"use client";
// A title's own page /media/[type]/[id], for EVERY title (not only the ones
// someone logged): cover, the whole synopsis, an "Information" box (studio,
// director, author, episodes, dates...), your log, your friends' ratings,
// reviews, related works, the same story in other formats, and more like this.
//
// Two kinds of data meet here:
// - what the SOURCE knows (synopsis, studio...): /api/details, on the server,
//   because TMDB and IGDB keys must stay secret (lib/sources/details.ts);
// - what OUR app knows (logs, ratings, reviews, friends): getMediaStore(), in
//   the browser, because in demo mode it only exists in this browser.

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getAuthService, type Profile } from "@/lib/auth";
import { getMediaStore, type LogWithMedia, type SocialLog } from "@/lib/media";
import {
  averageRating,
  formatAverage,
  logProgressLabel,
  statusLabel,
  TYPE_LABELS,
  unitsLabel,
} from "@/lib/media/display";
import { diaryDate, formatShortDate } from "@/lib/media/diary";
import { applyLikeChange, displayName } from "@/lib/media/feed";
import { shortName } from "@/lib/media/home";
import { mediaItemPath } from "@/lib/media/links";
import { buildCandidatePool, fillGenres, mediaResultKey, type Candidate } from "@/lib/media/recommend";
import { genresToTags, TAG_LABELS } from "@/lib/media/tags";
import { crossMediaPicks, friendsOnItem, otherFormats, similarTitles } from "@/lib/media/title";
import type { MediaItem, MediaItemRef, MediaResult } from "@/lib/media/types";
import { mediaItemToResult } from "@/lib/media/validation";
import { loadSampleCatalog } from "@/lib/sources/load-catalog";
import type { MediaDetails, RelatedWork } from "@/lib/sources/details";
import { AddToList } from "./AddToList";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { LogMediaForm } from "./LogMediaForm";
import { Poster } from "./Poster";
import { ProgressTracker } from "./ProgressTracker";
import { useReturnFocus } from "./useReturnFocus";
import { SocialLogCard } from "./SocialLogCard";
import { TitleNews } from "./TitleNews";
import { useToast } from "./Toaster";
import { SkeletonItem } from "./Skeleton";
import { createLatestGate } from "@/lib/ui/latest";
import { announceLogsChanged, onLogsChanged } from "@/lib/ui/logs-changed";
import { StarRating } from "./StarRating";

// What we loaded, and for which item (same "stale answer" trick as the profile page).
type Loaded = {
  key: string;
  item: MediaItem | null; // null = nobody has logged it yet, so it isn't in our database
  details: MediaDetails | null; // null = the source doesn't know it either (or is unreachable)
  logs: LogWithMedia[]; // everyone's, newest first
  reviews: SocialLog[]; // everyone's logs WITH a review, with authors and likes
  following: string[]; // ids of the people you follow (for "Friends")
  friendProfiles: Record<string, Profile>; // their names, by id
  pool: Candidate[]; // what "More like this" and "In other formats" pick from
  catalog: MediaResult[]; // the saved samples (loaded with the data: lib/sources/load-catalog.ts)
  error: string | null;
};

const keyOf = (ref: MediaItemRef) => `${ref.type}/${ref.source}/${ref.sourceId}`;

/** Asks our own server for the source's details. Never throws: no details is not an error. */
async function fetchDetails(ref: MediaItemRef): Promise<MediaDetails | null> {
  try {
    const params = new URLSearchParams({ type: ref.type, id: `${ref.source}-${ref.sourceId}` });
    const response = await fetch(`/api/details?${params.toString()}`);
    if (!response.ok) return null;
    return ((await response.json()) as { details: MediaDetails | null }).details;
  } catch {
    return null;
  }
}

async function loadItem(ref: MediaItemRef, userId: string | null): Promise<Loaded> {
  const store = getMediaStore();
  // Everything that doesn't depend on something else, at the same time.
  const [item, details, dbItems, following, catalog] = await Promise.all([
    store.getMediaItem(ref),
    fetchDetails(ref),
    store.listMediaItems(),
    userId ? store.getFollowing(userId) : Promise.resolve([]),
    // Speed pass (Dec 2026): no longer part of the first download. Extras only, so a failed download = no samples.
    loadSampleCatalog().catch((): MediaResult[] => []),
  ]);
  const [logs, reviews] = item
    ? await Promise.all([store.getLogsForItem(item.id), store.getReviewsForItem(item.id)])
    : [[], []];
  // Names for the "Friends" box: only the few friends who logged this item.
  const friendIds = [...new Set(logs.map((log) => log.user_id))].filter((id) => following.includes(id));
  const profiles = await Promise.all(friendIds.map((id) => getAuthService().getProfileForUser(id).catch(() => null)));
  const friendProfiles = Object.fromEntries(profiles.filter((p): p is Profile => p !== null).map((p) => [p.id, p]));
  const pool = buildCandidatePool(dbItems, catalog);
  return { key: keyOf(ref), item, details, logs, reviews, following, friendProfiles, pool, catalog, error: null };
}

/** A small poster card that links to another title's page. */
function TitleCard({ media, note }: { media: Pick<MediaResult, "type" | "source" | "sourceId" | "title" | "coverUrl" | "year">; note?: string }) {
  return (
    <li className="w-24 shrink-0 sm:w-28">
      <Link href={mediaItemPath({ type: media.type, source: media.source, source_id: media.sourceId })} className="group block">
        <Poster src={media.coverUrl} title={media.title} sizes="112px" />
        <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-tight text-ink group-hover:underline">{media.title}</p>
        <p className="text-xs text-muted">{note ?? [TYPE_LABELS[media.type].one, media.year].filter(Boolean).join(" · ")}</p>
      </Link>
    </li>
  );
}

function Strip({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      <ul className="relative -mx-4 mt-3 flex gap-4 overflow-x-auto px-4 pb-2">{children}</ul>
    </section>
  );
}

/** Long synopses are folded after ~5 lines, with a button to read the rest. */
function Synopsis({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 600;
  return (
    <div>
      <p id="synopsis-text" className={`whitespace-pre-line leading-relaxed text-ink ${long && !open ? "line-clamp-6" : ""}`}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="synopsis-text"
          className="mt-1 text-sm text-accent hover:underline"
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
}

export function MediaItemView({ itemRef }: { itemRef: MediaItemRef }) {
  const { status, user, profile, profileLoading } = useAuth();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [logging, setLogging] = useState(false);
  // The poster's main colour, for the glow behind the header. Remembered with
  // the item it belongs to, so a new title never shows the last one's colour.
  const [tint, setTint] = useState<{ key: string; color: string } | null>(null);
  // Logs you just deleted. They disappear at once, but the real delete waits
  // until the "Undo" message goes away (see deleteMyLog below).
  const [deleting, setDeleting] = useState<string[]>([]);
  const toast = useToast();
  const focusBack = useReturnFocus();
  const key = keyOf(itemRef);
  const userId = user?.id ?? null;
  // `itemRef` could be a new object on every render, so the hooks below depend
  // on its three parts (plain strings) instead of the object itself.
  const { type, source, sourceId } = itemRef;
  // reload() also runs after you log this title and after Undo. Each load asks
  // our server for the details (real network time, even in demo mode), so two
  // loads can answer in either order. The gate keeps only the newest answer.
  const [gate] = useState(createLatestGate);

  const reload = useCallback(() => {
    const ticket = gate.start();
    const ref = { type, source, sourceId };
    loadItem(ref, userId)
      .then((result) => {
        if (gate.isLatest(ticket)) setLoaded(result);
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "Could not load this title.";
        if (gate.isLatest(ticket)) {
          setLoaded({ key: keyOf(ref), item: null, details: null, logs: [], reviews: [], following: [], friendProfiles: {}, pool: [], catalog: [], error: message });
        }
      });
    // The "cleanup": if the item changes before the answer arrives, ignore the old answer.
    return gate.cancel;
  }, [type, source, sourceId, userId, gate]);

  useEffect(() => reload(), [reload]);
  useEffect(() => onLogsChanged(reload), [reload]);

  if (!loaded || loaded.key !== key) return <SkeletonItem />;
  if (loaded.error) {
    return (
      <p role="alert" className="text-danger">
        {loaded.error}
      </p>
    );
  }

  const { item, details, reviews, following, friendProfiles, pool, catalog } = loaded;
  const logs = loaded.logs.filter((log) => !deleting.includes(log.id));
  // What we show: the source's version when we have it (it has the most), else our database's copy.
  const media: MediaResult | null = details?.media ?? (item ? mediaItemToResult(item) : null);
  if (!media) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">We couldn&apos;t find this {TYPE_LABELS[itemRef.type].one.toLowerCase()}</h1>
        <p className="mt-2 text-muted">The address may be wrong, or the source is offline right now.</p>
        <Link href="/search" className="mt-6 inline-block text-accent hover:underline">
          Search for it
        </Link>
      </div>
    );
  }

  const average = averageRating(logs);
  const people = new Set(logs.map((log) => log.user_id)).size;
  // Your logs of this item, newest first. The newest one gets the tracker.
  const mine = user ? logs.filter((log) => log.user_id === user.id) : [];
  const [current, ...earlier] = mine;
  const friends = friendsOnItem(logs, following);
  const canLog = status === "signed-in" && !profileLoading && profile !== null;
  // Older cached items borrow genres from the samples.
  const tags = genresToTags(media.genres.length ? media.genres : item ? fillGenres(item, catalog).genres : []);
  const byline = [media.creators.join(", "), unitsLabel(media.type, media.totalUnits)].filter(Boolean).join(" · ");
  const facts = details?.facts ?? [];
  const formats = otherFormats(media, pool);
  const similar = similarTitles(media, pool);
  // Other media types with the same genres, minus what the two strips above already show.
  const crossPicks = crossMediaPicks(media, pool, [...formats, ...similar].map((c) => mediaResultKey(c.media)));

  // "Delete with Undo": hide the log now, delete it for real only when the
  // message's time runs out. Undo just shows it again; nothing was deleted.
  function deleteMyLog(logId: string) {
    const show = () => setDeleting((ids) => ids.filter((id) => id !== logId));
    setDeleting((ids) => [...ids, logId]);
    // The log's card (with this button) disappears, so focus goes to the
    // "My log" heading instead of the top of the page.
    focusBack.toId("my-log");
    toast.show({
      message: "Log deleted",
      actionLabel: "Undo",
      durationMs: 8000,
      onAction: show,
      // The promise is returned, so logging out can wait for the delete (NavBar).
      onExpire: () =>
        getMediaStore()
          .deleteLog(logId)
          .then(announceLogsChanged) // this page reloads, or the one you went to
          .catch((err: unknown) => {
            show();
            toast.show({ message: err instanceof Error ? err.message : "Could not delete that log." });
          }),
    });
  }

  // After the tracker saves, swap the new version into the list (no reload needed).
  function handleUpdated(updated: LogWithMedia) {
    setLoaded((previous) =>
      previous ? { ...previous, logs: previous.logs.map((log) => (log.id === updated.id ? updated : log)) } : previous,
    );
    // "Reviews" further down shows your stars and text too, so ask for the
    // fresh list when this log has a review now, or had one before.
    if (updated.review_text === null && !reviews.some((review) => review.id === updated.id)) return;
    getMediaStore()
      .getReviewsForItem(updated.media_item_id)
      // The key check: if you moved to another title meanwhile, this answer isn't for it.
      .then((fresh) => setLoaded((previous) => (previous?.key === key ? { ...previous, reviews: fresh } : previous)))
      // The save itself worked, so a failed refresh only means the old text until the next visit.
      .catch(() => {});
  }

  if (logging) {
    return (
      <LogMediaForm
        media={media}
        onSaved={() => {
          focusBack.toId("my-log");
          setLogging(false);
          reload();
        }}
        onCancel={() => {
          focusBack.toId("log-it-button"); // back to the button that opened the form
          setLogging(false);
        }}
        cancelLabel="Cancel"
      />
    );
  }

  return (
    <div>
      {/* Header: cover + the essentials. Stacks on phones, side by side from 640px up.
          `relative` + the glow div: the poster's colour spreads softly behind
          the header (see .poster-glow in globals.css). */}
      <section className="relative isolate flex flex-col gap-6 sm:flex-row">
        <div
          aria-hidden="true"
          className="poster-glow"
          style={tint?.key === key ? ({ "--tint": tint.color } as React.CSSProperties) : undefined}
          data-on={tint?.key === key ? "true" : undefined}
        />
        <div className="mx-auto w-40 shrink-0 sm:mx-0 sm:w-48">
          <Poster
            src={media.coverUrl}
            title={media.title}
            sizes="192px"
            eager
            className="shadow-xl"
            onColor={(color) => setTint({ key, color })}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-wide text-accent uppercase">{TYPE_LABELS[media.type].one}</p>
          <h1 className="text-4xl leading-tight sm:text-5xl">
            {media.title} {media.year && <span className="font-normal text-muted">({media.year})</span>}
          </h1>
          {media.originalTitle && <p className="mt-0.5 text-sm text-muted">{media.originalTitle}</p>}
          {byline && <p className="mt-1 text-muted">{byline}</p>}
          {tags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Tags">
              {tags.map((tag) => (
                <li key={tag} className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs text-ink">
                  {TAG_LABELS[tag]}
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-4 rounded-lg border border-line bg-card p-4">
            <div className="min-w-0 flex-1">
              {average.average !== null ? (
                <p>
                  <span className="text-2xl font-bold text-ink">★ {formatAverage(average.average)}</span>{" "}
                  <span className="text-sm text-muted">
                    average from {average.count} {average.count === 1 ? "rating" : "ratings"}
                  </span>
                </p>
              ) : (
                <p className="text-muted">No ratings on Media Log yet.</p>
              )}
              <p className="mt-1 text-sm text-muted">
                Logged {logs.length} {logs.length === 1 ? "time" : "times"} by {people} {people === 1 ? "person" : "people"}
              </p>
            </div>
            {canLog && (
              <button
                id="log-it-button"
                type="button"
                onClick={() => setLogging(true)}
                className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover"
              >
                {current ? "Log it again" : "Log it"}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main column (synopsis, log, friends, reviews) + an "Information" box on the side. */}
      <div className="mt-10 grid gap-10 md:grid-cols-[1fr_16rem]">
        <div className="min-w-0">
          {media.type === "album" ? (
            // Albums have no synopsis: the tracklist is what you want to see.
            <section aria-labelledby="tracklist">
              <h2 id="tracklist" className="text-xl font-semibold">
                Tracklist
              </h2>
              {details?.tracks && details.tracks.length > 0 ? (
                <ol className="mt-3 divide-y divide-line rounded-lg border border-line bg-card text-sm">
                  {details.tracks.map((track) => (
                    <li key={track.position} className="flex items-baseline gap-3 px-3 py-2">
                      <span className="w-6 shrink-0 text-right tabular-nums text-muted">{track.position}</span>
                      <span className="min-w-0 flex-1 text-ink">{track.title}</span>
                      {track.length && <span className="tabular-nums text-muted">{track.length}</span>}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-muted">
                  {details?.mode === "live" ? "MusicBrainz has no tracklist for it yet." : "The tracklist comes from MusicBrainz, with internet."}
                </p>
              )}
            </section>
          ) : (
            <section aria-labelledby="synopsis">
              <h2 id="synopsis" className="text-xl font-semibold">
                Synopsis
              </h2>
              <div className="mt-3">
                {media.overview ? <Synopsis text={media.overview} /> : <p className="text-muted">No synopsis yet.</p>}
              </div>
              {details?.mode === "sample" && (
                <p className="mt-2 text-xs text-muted">
                  Short version from the saved samples. With internet (and a key for movies, series and games), this page shows
                  the full details.
                </p>
              )}
            </section>
          )}

          <section className="mt-10">
            {/* tabIndex -1: focus lands here after saving or deleting a log (Tab skips it). */}
            <h2 id="my-log" tabIndex={-1} className="text-xl font-semibold outline-none">
              My log
            </h2>
            {status === "signed-out" && (
              <p className="mt-3 text-muted">
                <Link href="/login" className="text-accent hover:underline">
                  Log in
                </Link>{" "}
                to track this.
              </p>
            )}
            {status === "signed-in" && !profileLoading && !profile && (
              <p className="mt-3 text-muted">
                <Link href="/onboarding" className="text-accent hover:underline">
                  Pick a username
                </Link>{" "}
                to track this.
              </p>
            )}
            {canLog && !current && <p className="mt-3 text-muted">You haven&apos;t logged this yet.</p>}

            {current && item && (
              <div className="mt-4 rounded-lg border border-line bg-card p-4 sm:p-5">
                <p className="text-sm text-muted">
                  {statusLabel(current.status, item.type)}
                  {current.rating !== null && <> <StarRating rating={current.rating} /></>}
                  {current.rewatch && " · again"} · {formatShortDate(diaryDate(current))}
                </p>
                {/* The review itself isn't repeated here: it is in the tracker's
                    "Review" box just below (always shown), and under "Reviews". */}
                <div className="mt-4">
                  {/* key: a different log (e.g. you just logged it again) gets a fresh tracker. */}
                  <ProgressTracker key={current.id} log={current} onUpdated={handleUpdated} />
                </div>
                <div className="mt-4 flex justify-end border-t border-line pt-3">
                  <button
                    type="button"
                    onClick={() => deleteMyLog(current.id)}
                    className="min-h-11 rounded-md px-2 py-1 text-sm text-muted hover:text-danger"
                  >
                    Delete this log
                  </button>
                </div>
              </div>
            )}

            {earlier.length > 0 && item && (
              <div className="mt-6">
                <h3 className="text-sm font-medium text-muted">Earlier</h3>
                <ul className="mt-2 space-y-1 text-sm text-ink">
                  {earlier.map((log) => (
                    <li key={log.id}>
                      {formatShortDate(diaryDate(log))} · {statusLabel(log.status, item.type)}
                      {log.rating !== null && <> <StarRating rating={log.rating} /></>}
                      {logProgressLabel(log) && <span className="text-muted"> · {logProgressLabel(log)}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {canLog && user && profile && (
              <div className="mt-6">
                {/* No database id yet = nobody logged it, so no list can have it already. */}
                <AddToList media={media} mediaItemId={item?.id ?? ""} userId={user.id} username={profile.username} />
              </div>
            )}
          </section>

          {friends.length > 0 && (
            <section aria-labelledby="friends" className="mt-10">
              <h2 id="friends" className="text-xl font-semibold">
                Friends
              </h2>
              <ul className="mt-3 space-y-2">
                {friends.map((log) => {
                  const author = friendProfiles[log.user_id];
                  const name = author ? shortName(author) : "A friend";
                  return (
                    <li key={log.id} className="flex items-center gap-3 text-sm">
                      <Avatar name={author ? displayName(author) : name} size="xs" />
                      {author ? (
                        <Link href={`/u/${author.username}`} className="font-medium text-ink hover:underline">
                          {name}
                        </Link>
                      ) : (
                        <span className="font-medium text-ink">{name}</span>
                      )}
                      <span className="text-muted">{statusLabel(log.status, media.type).toLowerCase()}</span>
                      {log.rating !== null && <StarRating rating={log.rating} />}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <TitleNews title={media.title} type={media.type} />

          {/* Everyone's reviews, with likes. */}
          <section className="mt-10">
            <h2 className="text-xl font-semibold">
              Reviews <span className="text-base font-normal text-muted">{reviews.length}</span>
            </h2>
            {reviews.length === 0 ? (
              <p className="mt-3 text-muted">No reviews yet. Write one when you log it.</p>
            ) : (
              <div className="mt-2 divide-y divide-line">
                {reviews.map((review) => (
                  <SocialLogCard
                    key={review.id}
                    log={review}
                    showMedia={false}
                    onLikeChange={(change) =>
                      setLoaded((previous) =>
                        previous ? { ...previous, reviews: applyLikeChange(previous.reviews, review.id, change) } : previous,
                      )
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside aria-labelledby="information" className="md:pt-1">
          <h2 id="information" className="text-xs font-bold uppercase tracking-[0.18em] text-ink">
            Information
          </h2>
          <dl className="mt-3 divide-y divide-line rounded-lg border border-line bg-card text-sm">
            <div className="px-3 py-2">
              <dt className="text-xs text-muted">Type</dt>
              <dd className="text-ink">{TYPE_LABELS[media.type].one}</dd>
            </div>
            {(facts.length ? facts : fallbackFacts(media)).map((fact) => (
              <div key={fact.label} className="px-3 py-2">
                <dt className="text-xs text-muted">{fact.label}</dt>
                <dd className="break-words text-ink">{fact.value}</dd>
              </div>
            ))}
          </dl>
          {details?.sourceUrl && (
            <a href={details.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-accent hover:underline">
              More on {SOURCE_NAMES[media.source]} ↗
            </a>
          )}
        </aside>
      </div>

      {details && details.related.length > 0 && (
        <Strip id="related" title="Related">
          {details.related.map((work: RelatedWork) => (
            <TitleCard key={`${work.type}:${work.sourceId}`} media={work} note={`${work.relation} · ${TYPE_LABELS[work.type].one}`} />
          ))}
        </Strip>
      )}

      {formats.length > 0 && (
        <Strip id="other-formats" title="In other formats">
          {formats.map((c) => (
            <TitleCard key={mediaResultKey(c.media)} media={c.media} />
          ))}
        </Strip>
      )}

      {similar.length > 0 && (
        <Strip id="similar" title={`More ${TYPE_LABELS[media.type].many.toLowerCase()} like this`}>
          {similar.map((c) => (
            <TitleCard key={mediaResultKey(c.media)} media={c.media} />
          ))}
        </Strip>
      )}

      {crossPicks.length > 0 && (
        <Strip id="cross-media" title={`Liked this ${TYPE_LABELS[media.type].one.toLowerCase()}? Try these`}>
          {crossPicks.map((pick) => (
            <TitleCard
              key={mediaResultKey(pick.candidate.media)}
              media={pick.candidate.media}
              note={`${TYPE_LABELS[pick.candidate.media.type].one} · ${pick.reason}`}
            />
          ))}
        </Strip>
      )}
    </div>
  );
}

const SOURCE_NAMES: Record<MediaResult["source"], string> = {
  tmdb: "TMDB",
  anilist: "AniList",
  openlibrary: "Open Library",
  igdb: "IGDB",
  musicbrainz: "MusicBrainz",
};

/** Without the source's details: what our own copy can say. */
function fallbackFacts(media: MediaResult) {
  return [
    { label: "Made by", value: media.creators.join(", ") },
    { label: "Released", value: media.year ? String(media.year) : "" },
    { label: "Length", value: unitsLabel(media.type, media.totalUnits) ?? "" },
  ].filter((fact) => fact.value);
}

