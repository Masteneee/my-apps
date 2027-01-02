"use client";
// The tier list page: every rated title in an S, A, B, C or D row, like a
// marquee board. The rows come from lib/media/tiers.ts (tested).
// On your own list: tap a poster to pick it up, then tap a row to put it there.
// (Tapping works on phones, where dragging is fiddly.) Moves stay on this device.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { TYPE_LABELS } from "@/lib/media/display";
import {
  buildTierList,
  cleanTierMoves,
  moveToTier,
  tierFromRating,
  tierMovesKey,
  type Tier,
  type TierMoves,
} from "@/lib/media/tiers";
import { MEDIA_TYPES, type MediaType } from "@/lib/media/types";
import { useAuth } from "./AuthProvider";
import { EmptyState } from "./EmptyState";
import { Poster } from "./Poster";
import { SkeletonRows } from "./Skeleton";
import { useProfileLogs } from "./useProfileLogs";

type Kind = MediaType | "all";

function readMoves(userId: string, kind: Kind): TierMoves {
  try {
    return cleanTierMoves(JSON.parse(window.localStorage.getItem(tierMovesKey(userId, kind)) ?? "{}"));
  } catch {
    return {};
  }
}

export function TierListView({ username }: { username: string }) {
  const { wanted, lookup } = useProfileLogs(username);
  const { user } = useAuth();
  const [kind, setKind] = useState<Kind>("all");
  // Moves for the kind on screen. null = not read yet (read on first use below).
  const [moves, setMoves] = useState<{ kind: Kind; moves: TierMoves } | null>(null);
  const [picked, setPicked] = useState<string | null>(null); // the media item id you tapped
  // Keyboard and screen readers (Accessibility pass 2): a dropped poster lands
  // in another row, which is a NEW button, so focus would fall to the top of
  // the page. We remember where focus should go, and what to read out.
  const focusNext = useRef<string | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    // preventScroll: the poster may have landed thousands of pixels away. Stay here, to move the next one.
    document.getElementById(focusNext.current)?.focus({ preventScroll: true });
    focusNext.current = null;
  });

  if (!lookup) return <SkeletonRows label="Loading tier list" />;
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
  // Only your own moves apply, and only to your own list.
  // `moves` only remembers the tab on screen. Right after you switch tabs it still
  // holds the old tab's moves, so we read the new tab's from localStorage instead.
  // Someone else's board gets {} (no moves): your moves are for your list only.
  const current = isMe && user ? (moves?.kind === kind ? moves.moves : readMoves(user.id, kind)) : {};
  const rows = buildTierList(lookup.logs, kind, current);
  const total = rows.reduce((sum, row) => sum + row.items.length, 0);
  // The kinds with at least one rating, so the tabs never lead to an empty board.
  const kinds = MEDIA_TYPES.filter((type) => lookup.logs.some((log) => log.media.type === type && log.rating !== null));
  // What row each title's rating gives it (needed to know when a move is undone).
  const ratingTier = new Map<string, Tier>();
  // Logs come newest first, so `!has` keeps the FIRST one we meet: a title you
  // rewatched and rated again uses its latest rating (same rule as buildTierList).
  for (const log of lookup.logs) {
    if (log.rating !== null && !ratingTier.has(log.media_item_id)) ratingTier.set(log.media_item_id, tierFromRating(log.rating));
  }

  const pickedTitle = picked ? rows.flatMap((r) => r.items).find((i) => i.id === picked)?.title : null;

  function save(next: TierMoves) {
    if (!user) return;
    setMoves({ kind, moves: next });
    try {
      window.localStorage.setItem(tierMovesKey(user.id, kind), JSON.stringify(next));
    } catch {
      // private mode: the move works until you leave the page
    }
  }

  function dropInto(tier: Tier) {
    if (!picked) return;
    save(moveToTier(current, picked, tier, ratingTier.get(picked) ?? tier));
    setSaid(`Moved "${pickedTitle}" to row ${tier}.`);
    focusNext.current = `tier-item-${picked}`; // the poster again, in its new row
    setPicked(null);
  }

  // Escape puts a picked-up poster back down without moving it.
  function cancelPick(event: React.KeyboardEvent) {
    if (event.key !== "Escape" || !picked) return;
    focusNext.current = `tier-item-${picked}`;
    setSaid(`"${pickedTitle}" stays where it was.`);
    setPicked(null);
  }

  return (
    <div>
      <p className="text-sm">
        <Link href={`/u/${profile.username}`} className="text-accent hover:underline">
          ← @{profile.username}
        </Link>
      </p>
      <h1 id="tier-title" tabIndex={-1} className="mt-2 text-4xl leading-tight outline-none sm:text-5xl">
        {profile.display_name || profile.username}&apos;s tier list
      </h1>

      {kinds.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="What to rank">
          {(["all", ...kinds] as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setPicked(null);
                setSaid(null);
              }}
              className={`min-h-11 rounded-full border px-4 text-sm ${kind === k ? "border-accent bg-accent text-accent-ink" : "border-line"}`}
            >
              {k === "all" ? "Everything" : TYPE_LABELS[k].many}
            </button>
          ))}
        </div>
      )}

      {total === 0 ? (
        <EmptyState picture="reel" title="Nothing rated yet" action={isMe ? { href: "/search", label: "Rate something" } : undefined}>
          Titles show up here once they have a star rating.
        </EmptyState>
      ) : (
        <>
          {isMe && (
            <p className="mt-4 min-h-6 text-sm text-muted" aria-live="polite">
              {pickedTitle
                ? `Now tap a row to move "${pickedTitle}". Escape puts it back.`
                : (said ?? "Tap a poster, then a row, to move it. Rows start from your star ratings.")}
            </p>
          )}
          {/* onKeyDown here catches Escape from any poster or row button inside. */}
          <ol className="mt-4 space-y-2" onKeyDown={cancelPick}>
            {rows.map((row) => (
              <li key={row.tier} className="flex min-h-24 gap-2">
                <button
                  type="button"
                  disabled={!isMe || !picked}
                  onClick={() => dropInto(row.tier)}
                  aria-label={picked ? `Move to row ${row.tier}` : `Row ${row.tier}`}
                  className={`tier-label tier-${row.tier} flex w-14 shrink-0 flex-col items-stretch justify-start rounded-md text-2xl font-black disabled:cursor-default`}
                >
                  {/* sticky: in a tall row the letter follows you down instead of sitting in the middle. */}
                  <span className="sticky top-2 block py-6">{row.tier}</span>
                </button>
                <ul
                  className="flex flex-1 flex-wrap content-start gap-2 rounded-md bg-raised p-2"
                  onClick={(e) => {
                    // Tapping the empty part of a row also drops the picked title there.
                    if (e.target === e.currentTarget && isMe) dropInto(row.tier);
                  }}
                >
                  {row.items.map((item) => (
                    <li key={item.id} className="w-14 sm:w-16">
                      {isMe ? (
                        <button
                          id={`tier-item-${item.id}`}
                          type="button"
                          onClick={() => {
                            setSaid(null);
                            setPicked(picked === item.id ? null : item.id);
                          }}
                          aria-pressed={picked === item.id}
                          aria-label={`${item.title}${picked === item.id ? ", picked up" : ""}`}
                          className={`block w-full rounded-md ${picked === item.id ? "ring-4 ring-accent" : ""}`}
                        >
                          <Poster src={item.cover_url} title={item.title} sizes="64px" />
                        </button>
                      ) : (
                        <Poster src={item.cover_url} title={item.title} sizes="64px" />
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          {/* While you hold a poster, the five rows are always in reach, however long the page is. */}
          {isMe && picked && (
            <div
              role="group"
              aria-label={`Move "${pickedTitle}" to`}
              onKeyDown={cancelPick}
              className="sticky bottom-3 z-10 mt-4 flex gap-2 rounded-lg border border-line-strong bg-card p-2 shadow-xl"
            >
              {rows.map((row) => (
                <button
                  key={row.tier}
                  type="button"
                  onClick={() => dropInto(row.tier)}
                  aria-label={`Move to row ${row.tier}`}
                  className={`tier-label tier-${row.tier} min-h-11 flex-1 rounded-md text-xl font-black`}
                >
                  {row.tier}
                </button>
              ))}
            </div>
          )}
          {isMe && Object.keys(current).length > 0 && (
            <button
              type="button"
              className="mt-4 min-h-11 text-sm text-muted underline hover:text-ink"
              onClick={() => {
                save({});
                // This button disappears once nothing is moved, so focus goes to the page title.
                setSaid("Every title is back in the row its rating gives.");
                focusNext.current = "tier-title";
              }}
            >
              Put everything back by rating
            </button>
          )}
          <p className="mt-3 text-xs text-muted">
            {isMe ? "Your moves are kept on this device. Others see the rows your ratings give." : "Rows come from star ratings: 5★ is S, under 2★ is D."}
          </p>
        </>
      )}
    </div>
  );
}
