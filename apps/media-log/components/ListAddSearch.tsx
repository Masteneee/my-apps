"use client";
// On your own list page: a small search box to add items to the list without
// logging them first. It asks the same /api/search as the search page.

import { useState } from "react";
import { getMediaStore, type ListWithItems, type MediaResult } from "@/lib/media";
import { TYPE_LABELS } from "@/lib/media/display";
import type { UnifiedSearchResponse } from "@/lib/sources/types";
import { Poster } from "./Poster";
import { searchErrorMessage } from "@/lib/sources/api-errors";

type Props = { list: ListWithItems; onAdded: (list: ListWithItems) => void };

// Same "is it already there?" rule as the database's primary key, from the search result side.
const sameItem = (result: MediaResult, list: ListWithItems) =>
  list.items.some(
    (item) =>
      item.media.source === result.source && item.media.type === result.type && item.media.source_id === result.sourceId,
  );

export function ListAddSearch({ list, onAdded }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MediaResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // True while an add is saving, so the Add buttons wait. A double click used
  // to send two adds, and the second showed "It's already in this list."
  const [adding, setAdding] = useState(false);
  // What a screen reader hears after a search or an add (the list itself only shows it).
  const [announcement, setAnnouncement] = useState("");

  async function search(event: React.FormEvent) {
    event.preventDefault();
    if (!query.trim() || busy) return;
    setBusy(true);
    setError(null);
    // Review fix: empty it first, so searching again with the same count
    // ("3 results." twice) is still read out: a status only speaks on a change.
    setAnnouncement("");
    try {
      const params = new URLSearchParams({ q: query, type: "all" });
      const response = await fetch(`/api/search?${params.toString()}`);
      if (!response.ok) throw new Error(await searchErrorMessage(response));
      const answer = (await response.json()) as UnifiedSearchResponse;
      const shown = answer.results.slice(0, 8); // a short list is enough here
      setResults(shown);
      setAnnouncement(
        shown.length === 0
          ? `Nothing found for “${query.trim()}”.`
          : `${shown.length} ${shown.length === 1 ? "result" : "results"} for “${query.trim()}”.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setBusy(false);
    }
  }

  async function add(result: MediaResult) {
    if (adding) return; // the Add buttons stay focusable while saving (aria-disabled)
    setAdding(true);
    setError(null);
    try {
      onAdded(await getMediaStore().addToList(list.id, result));
      setAnnouncement(`Added ${result.title} to the list.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add it.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="rounded-lg border border-line bg-card p-4">
      <form onSubmit={search} className="flex gap-2">
        <label htmlFor="list-add-search" className="sr-only">
          Search something to add
        </label>
        <input
          id="list-add-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Add a movie, anime, book, game..."
          className="min-w-0 flex-1 rounded-md border border-line-strong bg-page px-3 py-2 outline-none placeholder:text-muted focus:border-accent"
        />
        <button
          type="submit"
          aria-disabled={busy}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover aria-disabled:opacity-60"
        >
          {busy ? (
            <>
              <span aria-hidden="true">...</span>
              <span className="sr-only">Searching</span>
            </>
          ) : (
            "Search"
          )}
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {results && results.length === 0 && <p className="mt-3 text-sm text-muted">Nothing found.</p>}
      {results && results.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {results.map((result) => {
            const already = sameItem(result, list);
            return (
              <li key={`${result.source}-${result.type}-${result.sourceId}`} className="flex items-center gap-3 py-2">
                <div className="w-8 shrink-0">
                  <Poster src={result.coverUrl} title={result.title} sizes="32px" />
                </div>
                <p className="min-w-0 flex-1 truncate text-sm">
                  {result.title} <span className="text-muted">{result.year}</span>
                  <span className="block text-xs text-accent">{TYPE_LABELS[result.type].one}</span>
                </p>
                {/* aria-disabled, not disabled: right after you press Add the button
                    turns into "Added", and a disabled button would drop keyboard focus. */}
                <button
                  type="button"
                  aria-disabled={already || adding}
                  onClick={() => {
                    if (!already) void add(result);
                  }}
                  className="rounded-md border border-line-strong px-3 py-1 text-sm hover:bg-raised aria-disabled:opacity-50"
                >
                  {already ? "Added" : "Add"}
                  <span className="sr-only">: {result.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
