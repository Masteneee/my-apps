"use client";
// "Taste match" on someone else's profile: how close your ratings are to
// theirs, and the titles you disagree on most. The maths is in
// lib/media/taste.ts (tested); this file loads YOUR logs and draws the card.
// It looks like a cinema ticket stub (same .ticket-stub as the toasts).

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMediaStore, type LogWithMedia } from "@/lib/media";
import { ratingToStars } from "@/lib/media/display";
import { mediaItemPath } from "@/lib/media/links";
import { tasteMatch, tasteSentence, tasteWord } from "@/lib/media/taste";

export function TasteMatchCard({ myId, theirLogs, theirName }: { myId: string; theirLogs: LogWithMedia[]; theirName: string }) {
  // null = still loading; [] after an error too (the card is a bonus, never a blocker).
  const [mine, setMine] = useState<{ id: string; logs: LogWithMedia[] } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMediaStore()
      .getLogsForUser(myId)
      .then((logs) => !cancelled && setMine({ id: myId, logs }))
      .catch(() => !cancelled && setMine({ id: myId, logs: [] }));
    return () => {
      cancelled = true;
    };
  }, [myId]);

  if (!mine || mine.id !== myId) return null;
  const match = tasteMatch(mine.logs, theirLogs);

  return (
    <section className="ticket-stub mt-8 rounded-lg bg-card p-5" aria-labelledby="taste-title">
      <h2 id="taste-title" className="font-display text-lg font-bold uppercase tracking-wider">
        Taste match
      </h2>
      {match.status === "ok" ? (
        <>
          <p className="mt-1 flex items-baseline gap-3">
            <span className="font-display text-5xl font-bold tabular-nums text-accent">{match.percent}%</span>
            <span className="text-lg font-semibold">{tasteWord(match.percent)}</span>
          </p>
          <p className="mt-2 text-sm text-muted">{tasteSentence(match)}</p>
          {match.disagreements.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-semibold">Where you disagree most</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {match.disagreements.map((d) => (
                  <li key={d.item.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <Link href={mediaItemPath(d.item)} className="font-medium hover:underline">
                      {d.item.title}
                    </Link>
                    <span className="text-muted">
                      You <span className="text-accent">{ratingToStars(d.mine)}</span> · {theirName}{" "}
                      <span className="text-accent">{ratingToStars(d.theirs)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ) : (
        <p className="mt-2 text-sm text-muted">{tasteSentence(match)}</p>
      )}
    </section>
  );
}
