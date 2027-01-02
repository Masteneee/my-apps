"use client";
// Every title on a profile, one section per type, with a search box and status
// buttons on top once there is enough to get lost in. The matching itself is
// filterShelf() in lib/media/shelf.ts.

import { useState } from "react";
import type { LogWithMedia } from "@/lib/media";
import { groupByType, TYPE_LABELS } from "@/lib/media/display";
import { filterShelf, SHELF_STATUSES } from "@/lib/media/shelf";
import type { LogStatus } from "@/lib/media/types";
import { PosterGrid } from "./PosterGrid";

/** Below this, everything fits on about one screen: no need for a filter. */
const FILTER_FROM = 7;

/** `logs`: one per title (the latest). */
export function Shelf({ logs }: { logs: LogWithMedia[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<LogStatus | null>(null);
  // Only the statuses this shelf has: a button that finds nothing is no help.
  const statuses = SHELF_STATUSES.filter(({ value }) => logs.some((log) => log.status === value));
  const filtering = query.trim() !== "" || status !== null;
  const shown = filtering ? filterShelf(logs, query, status) : logs;

  return (
    <>
      {logs.length >= FILTER_FROM && (
        <div className="mt-2 space-y-3">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={100}
            placeholder="Title or creator"
            aria-label="Search this shelf"
            className="min-h-11 w-full rounded-md border border-line-strong bg-page px-3 py-2 text-ink sm:max-w-sm"
          />
          {statuses.length > 1 && (
            <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
              {statuses.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={status === value}
                  onClick={() => setStatus(status === value ? null : value)}
                  className={`min-h-11 rounded-full border px-4 text-sm ${
                    status === value ? "border-accent bg-accent text-accent-ink" : "border-line-strong hover:bg-raised"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          <p role="status" className={filtering ? "text-sm text-muted" : "sr-only"}>
            {filtering && (shown.length === 0 ? "Nothing matches." : `${shown.length} of ${logs.length}`)}
          </p>
        </div>
      )}
      {groupByType(shown).map((group) => (
        <section key={group.type} className="mt-6">
          <h2 className="mb-4 text-xl font-semibold">
            {TYPE_LABELS[group.type].many} <span className="text-base font-normal text-muted">{group.logs.length}</span>
          </h2>
          <PosterGrid logs={group.logs} />
        </section>
      ))}
    </>
  );
}
