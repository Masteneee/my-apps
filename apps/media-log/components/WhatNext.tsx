"use client";
// "What next?" on the home screen: one title from your want-to list, so you
// don't scroll through all of it every evening. "Not this one" shows another.

import Link from "next/link";
import { useState } from "react";
import type { LogWithMedia } from "@/lib/media";
import { statusLabel, TYPE_LABELS, unitsLabel } from "@/lib/media/display";
import { mediaItemPath } from "@/lib/media/links";
import { Poster } from "./Poster";

export function WhatNext({ titles }: { titles: LogWithMedia[] }) {
  // Starts somewhere random (a function here = React runs it only once), then goes
  // through the list in order, so nothing comes back before you've seen them all.
  const [turn, setTurn] = useState(() => Math.floor(Math.random() * titles.length));
  // % = the remainder: after the last one, back to the first.
  const { media, status } = titles[turn % titles.length];
  const facts = [TYPE_LABELS[media.type].one, media.year, unitsLabel(media.type, media.total_units)].filter(Boolean);
  return (
    <div className="mt-4 flex items-center gap-4">
      <Link href={mediaItemPath(media)} className="w-24 shrink-0" tabIndex={-1} aria-hidden="true">
        <Poster src={media.cover_url} title={media.title} sizes="96px" />
      </Link>
      <div className="min-w-0 flex-1">
        {/* role="status": a screen reader says the new title after "Not this one". */}
        <div role="status">
          <p className="line-clamp-3 text-xl leading-tight font-semibold">{media.title}</p>
          <p className="mt-1 text-sm text-muted">{facts.join(" · ")}</p>
        </div>
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          <Link
            href={mediaItemPath(media)}
            aria-label={`Open ${media.title} (${statusLabel(status, media.type)})`}
            className="inline-flex min-h-11 items-center rounded-md bg-accent px-4 font-medium text-accent-ink hover:bg-accent-hover"
          >
            Open
          </Link>
          <button
            type="button"
            onClick={() => setTurn(turn + 1)}
            className="min-h-11 rounded-md border border-line-strong px-4 hover:bg-raised"
          >
            Not this one
          </button>
        </div>
      </div>
    </div>
  );
}
