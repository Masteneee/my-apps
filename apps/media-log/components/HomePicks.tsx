"use client";
// "Bridge picks" on the home page (signed in only): anime, manga and games for
// people who mostly log movies, series and books (the rule is bridgeAudience()
// in lib/media/recommend.ts).
// Every pick says WHY it was picked. All the choosing happens in the pure
// functions of lib/media/recommend.ts; this file loads data and draws cards.

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getMediaStore, type LogWithMedia, type MediaResult } from "@/lib/media";
import type { MediaItem } from "@/lib/media/types";
import { TYPE_LABELS } from "@/lib/media/display";
import { mediaItemPath } from "@/lib/media/links";
import {
  BRIDGE_MIN_ITEMS,
  bridgeAudience,
  bridgePicks,
  buildCandidatePool,
  fillLogGenres,
  mediaResultKey,
  reasonText,
  type BridgeAudience,
  type Recommendation,
} from "@/lib/media/recommend";
import { loadSampleCatalog } from "@/lib/sources/load-catalog";
import { useAuth } from "./AuthProvider";
import { LogMediaForm } from "./LogMediaForm";
import { useReturnFocus } from "./useReturnFocus";
import { Poster } from "./Poster";
import { Loading, SkeletonPosterGrid } from "./Skeleton";

type Picks = {
  userId: string;
  audience: BridgeAudience;
  bridge: Recommendation[];
};

/** Everything the section needs, from your logs + the pool (database items and samples). */
function computePicks(userId: string, rawLogs: LogWithMedia[], dbItems: MediaItem[], catalog: MediaResult[]): Picks {
  const logs = fillLogGenres(rawLogs, catalog);
  const pool = buildCandidatePool(dbItems, catalog);
  return { userId, audience: bridgeAudience(logs), bridge: bridgePicks(logs, pool) };
}

function PickCard({ rec, onLog }: { rec: Recommendation; onLog: (media: MediaResult, button: HTMLElement) => void }) {
  const { media } = rec.candidate;
  // Every title has its own page, even if nobody logged it yet.
  const href: string | null = mediaItemPath({ type: media.type, source: media.source, source_id: media.sourceId });
  const poster = <Poster src={media.coverUrl} title={media.title} sizes="64px" />;
  return (
    <li className="flex gap-3 rounded-lg border border-line bg-card p-3 text-left">
      <div className="w-16 shrink-0">{href ? <Link href={href}>{poster}</Link> : poster}</div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wide text-accent">{TYPE_LABELS[media.type].one}</p>
        <p className="font-medium">
          {href ? (
            <Link href={href} className="hover:underline">
              {media.title}
            </Link>
          ) : (
            media.title
          )}
          {media.year && <span className="text-sm font-normal text-muted"> {media.year}</span>}
        </p>
        {/* The whole point: say why. */}
        <p className="mt-1 text-sm text-muted">{reasonText(rec)}</p>
        <button
          type="button"
          // A stable key (not a position), so focus comes back to THIS title's button.
          data-return-focus={mediaResultKey(media)}
          onClick={(event) => onLog(media, event.currentTarget)}
          className="mt-2 rounded-md border border-line-strong px-3 py-1 text-xs hover:bg-raised"
        >
          Log it<span className="sr-only">: {media.title}</span>
        </button>
      </div>
    </li>
  );
}

/**
 * `onLogged` runs after you log (or undo) something from here, so the home
 * screen around it can refresh too. Without it, the "Picked for you" rows
 * above kept offering the title you had just logged.
 */
export function HomePicks({ onLogged }: { onLogged?: () => void } = {}) {
  const { user, profile } = useAuth();
  const [picks, setPicks] = useState<Picks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MediaResult | null>(null);
  const userId = profile ? (user?.id ?? null) : null; // picks need a profile (logs point to it)
  const focusBack = useReturnFocus(); // focus goes back after the log form closes

  const load = useCallback(() => {
    if (!userId) return;
    let cancelled = false;
    const store = getMediaStore();
    // Two requests at the same time: your logs, and the cached items (the pool).
    // The sample catalog loads alongside them (lib/sources/load-catalog.ts).
    Promise.all([store.getLogsForUser(userId), store.listMediaItems(), loadSampleCatalog().catch((): MediaResult[] => [])])
      .then(([logs, items, catalog]) => {
        if (!cancelled) {
          setPicks(computePicks(userId, logs, items, catalog));
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load your picks.");
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => load(), [load]);

  if (!userId) return null; // visitors see the landing page only
  if (error) {
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    );
  }
  // An answer for another user (after switching accounts) counts as loading.
  if (!picks || picks.userId !== userId) return (
      // Grey posters where the picks will land, so nothing jumps when they arrive.
      <Loading label="Loading your picks">
        <SkeletonPosterGrid count={6} />
      </Loading>
    );

  if (selected) {
    return (
      <section className="mx-auto max-w-2xl">
        <LogMediaForm
          media={selected}
          cancelLabel="Back to picks"
          onCancel={() => {
            focusBack.toTrigger("bridge-picks");
            setSelected(null);
          }}
          onUndone={() => {
            load();
            onLogged?.();
          }}
          onSaved={() => {
            focusBack.toId("bridge-picks"); // the pick leaves the list, so its section's title
            setSelected(null);
            load(); // it's logged now, so it leaves the picks
            onLogged?.();
          }}
        />
      </section>
    );
  }

  const { audience, bridge } = picks;
  return (
    <div className="mb-10 space-y-10">

      <section aria-labelledby="bridge-picks">
        <h2 id="bridge-picks" tabIndex={-1} className="text-xs font-bold uppercase tracking-[0.18em] text-ink outline-none">
          Bridge picks
        </h2>
        <p className="mt-1 text-sm text-muted">
          Anime, manga and games for people who mostly watch movies and series and read books, picked from what you
          rated 4★ or more.
        </p>
        {audience.status === "too-few" && (
          <p className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-sm text-muted">
            Log at least {BRIDGE_MIN_ITEMS} things (you have {audience.items}) and rate your favorites 4★ or more.{" "}
            <Link href="/search" className="text-accent hover:underline">
              Search
            </Link>
          </p>
        )}
        {audience.status === "already-niche" && (
          <p className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-sm text-muted">
            You already log plenty of anime, manga or games ({audience.items - audience.mainstreamItems} of{" "}
            {audience.items}), so no bridge needed. Your other picks are above.
          </p>
        )}
        {audience.status === "ok" && bridge.length === 0 && (
          <p className="mt-4 rounded-lg border border-dashed border-line-strong p-6 text-sm text-muted">
            Rate a movie, series or book 4★ or more to get bridge picks.
          </p>
        )}
        {bridge.length > 0 && (
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {bridge.map((rec) => (
              <PickCard
                key={mediaResultKey(rec.candidate.media)}
                rec={rec}
                onLog={(media, button) => {
                  focusBack.remember(button);
                  setSelected(media);
                }}
              />
            ))}
          </ul>
        )}
      </section>

    </div>
  );
}
