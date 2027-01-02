"use client";
// The /search page: ONE search box for every media type, filter chips, the
// merged results, and the log form.
// The search itself happens on OUR server (/api/search), which talks to TMDB,
// AniList, Open Library and IGDB, so no key ever reaches the browser.

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  applyFilters,
  browse,
  hasFilters,
  MUSIC_TAGS,
  NO_FILTERS,
  parseYear,
  SORT_LABELS,
  SORT_ORDERS,
  STORY_TAGS,
  tagCounts,
  type BrowseFilters,
  type SortOrder,
} from "@/lib/media/browse";
import { ratingToStars, statusLabel, TYPE_LABELS, unitsLabel } from "@/lib/media/display";
import { getMediaStore } from "@/lib/media";
import { genresToTags, TAG_LABELS, type Tag } from "@/lib/media/tags";
import { mediaItemToResult } from "@/lib/media/validation";
import { loadSampleCatalog } from "@/lib/sources/load-catalog";
import { mediaItemPath } from "@/lib/media/links";
import { mediaResultKey } from "@/lib/media/recommend";
import type { LogWithMedia, MediaResult } from "@/lib/media";
import {
  SEARCH_FILTERS,
  typesForFilter,
  type SearchFilter,
  type SourceStatus,
  type UnifiedSearchResponse,
} from "@/lib/sources/types";
import { useAuth } from "./AuthProvider";
import { LogMediaForm } from "./LogMediaForm";
import { Poster } from "./Poster";
import { searchErrorMessage } from "@/lib/sources/api-errors";
import { ratingWords } from "@/lib/ui/a11y";
import { useReturnFocus } from "./useReturnFocus";

async function fetchSearch(query: string, filter: SearchFilter): Promise<UnifiedSearchResponse> {
  // URLSearchParams turns spaces, "&", accents... into URL-safe text.
  const params = new URLSearchParams({ q: query, type: filter });
  const response = await fetch(`/api/search?${params.toString()}`);
  if (!response.ok) throw new Error(await searchErrorMessage(response));
  return (await response.json()) as UnifiedSearchResponse;
}

/**
 * Browse mode (tags, no search text): AniList live (anime, manga) first, then
 * everything we already have: the saved samples and the items people logged.
 */
async function fetchBrowse(filter: SearchFilter, filters: BrowseFilters): Promise<MediaResult[]> {
  const types = typesForFilter(filter);
  const params = new URLSearchParams({ tags: filters.tags.join(","), types: types.join(",") });
  // Both halves are bonuses, so each .catch turns a failure into an empty list:
  // AniList down still browses the samples, and the samples still show if the
  // database can't be read. Without them, one failure would make Promise.all fail.
  // The sample catalog downloads at the same time (lib/sources/load-catalog.ts).
  const [live, dbItems, catalog] = await Promise.all([
    fetch(`/api/browse?${params.toString()}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ results: MediaResult[] }>) : { results: [] }))
      .then((answer) => answer.results)
      .catch(() => [] as MediaResult[]),
    getMediaStore()
      .listMediaItems()
      .catch(() => []),
    loadSampleCatalog().catch(() => [] as MediaResult[]),
  ]);
  return browse([...live, ...catalog, ...dbItems.map(mediaItemToResult)], types, filters);
}

const FILTER_LABELS: Record<SearchFilter, string> = {
  all: "All",
  movie: "Movies",
  series: "Series",
  anime: "Anime",
  manga: "Manga",
  book: "Books",
  game: "Games",
  album: "Albums",
};

const SAMPLE_REASONS = {
  "no-key": "no key set",
  forced: "MEDIA_LOG_USE_SAMPLES is on",
  "live-failed": "couldn't reach it",
} as const;

/**
 * Keeps the search in the page's address (/search?q=dune&type=book&tags=space), so
 * Back from a title brings your results back, and a search can be shared as a link.
 * replaceState changes the address without loading anything or adding a Back step.
 */
function rememberInAddress(query: string, filter: SearchFilter, filters: BrowseFilters) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (filter !== "all") params.set("type", filter);
  if (filters.tags.length > 0) params.set("tags", filters.tags.join(","));
  const text = params.toString();
  window.history.replaceState(null, "", text ? `/search?${text}` : "/search");
}

/** Reads it back. Anyone can type an address, so unknown types and tags are dropped. */
function readAddress(): { query: string; filter: SearchFilter; tags: Tag[] } {
  const params = new URLSearchParams(window.location.search);
  const type = params.get("type");
  return {
    query: (params.get("q") ?? "").trim().slice(0, 100),
    filter: SEARCH_FILTERS.find((value) => value === type) ?? "all",
    tags: [...STORY_TAGS, ...MUSIC_TAGS].filter((tag) => params.get("tags")?.split(",").includes(tag)),
  };
}

// What the last finished search looked for, and what came back.
// mode "browse" = no search text, only tags/years (see fetchBrowse).
type SearchState = { mode: "search" | "browse"; query: string; filter: SearchFilter; results: MediaResult[]; error: string | null };

export function MediaSearch() {
  const { status, profile, profileLoading } = useAuth();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SearchFilter>("all");
  // Tags, years and sort order. The year boxes keep what you typed; parseYear reads them.
  const [filters, setFilters] = useState<BrowseFilters>(NO_FILTERS);
  const [yearText, setYearText] = useState({ from: "", to: "" });
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState<SearchState | null>(null);
  // How each source did in the last answer (live, sample, error).
  const [sources, setSources] = useState<SourceStatus[]>([]);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<MediaResult | null>(null);
  const [saved, setSaved] = useState<LogWithMedia | null>(null);
  // Counts searches, so a slow old answer can't replace a newer one.
  // useRef keeps a value between renders WITHOUT redrawing when it changes.
  const latestRequest = useRef(0);
  // What you asked for last, even if its answer isn't here yet (null = nothing). `search`
  // only knows FINISHED searches, so a chip tapped during a slow one used to be ignored.
  const lastAsked = useRef<string | null>(null);
  // True once a real text search has set `sources`. A tag browse doesn't count:
  // it never sets sources, so it must not block the startup answer below.
  const sourcesFromRealSearch = useRef(false);
  // Opening the log form hides the results; this puts focus back afterwards.
  const focusBack = useReturnFocus();

  // On page load, ask the server with an empty search just to learn which
  // sources use sample data, so the note shows before the first search.
  useEffect(() => {
    fetchSearch("", "all")
      // Only if no real search has answered: this empty search never has
      // errors, so a late answer would hide a real search's "couldn't reach TMDB".
      // (Bug hunt Dec 2026: we used to check latestRequest, which a browse also
      // bumps, so a browse-only visit never saw the "sample data" note.)
      // (The first call can be slow: `next dev` builds the route on first use.)
      .then((data) => {
        if (!sourcesFromRealSearch.current) setSources(data.sources);
      })
      .catch(() => {}); // not important: the first real search will tell us
  }, []);

  async function runSearch(wanted: string, wantedFilter: SearchFilter, wantedFilters: BrowseFilters = filters) {
    const requestNumber = ++latestRequest.current;
    lastAsked.current = wanted;
    rememberInAddress(wanted, wantedFilter, wantedFilters);
    const mode = wanted ? "search" : "browse";
    setBusy(true);
    setSaved(null);
    try {
      if (mode === "browse") {
        const results = await fetchBrowse(wantedFilter, wantedFilters);
        if (requestNumber !== latestRequest.current) return;
        setSearch({ mode, query: "", filter: wantedFilter, results, error: null });
        return;
      }
      const data = await fetchSearch(wanted, wantedFilter);
      if (requestNumber !== latestRequest.current) return; // a newer search started, ignore this one
      sourcesFromRealSearch.current = true;
      setSources(data.sources);
      setSearch({ mode, query: wanted, filter: wantedFilter, results: data.results, error: null });
    } catch (err) {
      if (requestNumber !== latestRequest.current) return;
      // fetch() throws a TypeError when it can't reach the server at all. Any other error
      // is a sentence from our server ("Too many requests. Wait 20 seconds...").
      const error = err instanceof Error && !(err instanceof TypeError) ? err.message : "Search failed. Is the app still running?";
      setSearch({ mode, query: wanted, filter: wantedFilter, results: [], error });
    } finally {
      if (requestNumber === latestRequest.current) setBusy(false);
    }
  }

  // Came back to a search, or opened a link to one? Run it again (once, when the page opens).
  const reopen = useEffectEvent(() => {
    const asked = readAddress();
    if (!asked.query && asked.tags.length === 0) return;
    const next = { ...NO_FILTERS, tags: asked.tags };
    setQuery(asked.query);
    setFilter(asked.filter);
    setFilters(next);
    runSearch(asked.query, asked.filter, next);
  });
  useEffect(() => {
    const timer = setTimeout(reopen, 0); // right after the first paint
    return () => clearTimeout(timer);
  }, []);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const wanted = query.trim();
    if (busy && wanted === lastAsked.current) return; // a double tap on the same search
    setSelected(null); // a new search closes the log form (a chip doesn't: you may be writing)
    if (wanted || hasFilters(filters)) runSearch(wanted, filter);
  }

  // Changing the filter re-runs the last search right away (no need to press Search again).
  function changeFilter(next: SearchFilter) {
    setFilter(next);
    if (lastAsked.current !== null) runSearch(lastAsked.current, next);
  }

  // Tags, years, sort: with search text they only filter what's on screen (no new request).
  // In browse mode they change WHAT we browse, so we browse again.
  function changeFilters(next: BrowseFilters) {
    setFilters(next);
    // Browse again when we're already browsing, OR when the search box is empty and
    // this change leaves at least one tag (picking a tag with no text starts browsing).
    // Years or sort alone never start a browse: only tags do.
    if (lastAsked.current === "" || (!query.trim() && hasFilters(next) && next.tags.length > 0)) {
      if (hasFilters(next)) runSearch("", filter, next);
      else stopSearching();
    }
  }

  /** No text and no tags left: nothing to show, and an answer still on its way doesn't count. */
  function stopSearching() {
    latestRequest.current++;
    lastAsked.current = null;
    rememberInAddress("", filter, NO_FILTERS);
    setBusy(false);
    setSearch(null);
  }

  function toggleTag(tag: Tag) {
    const tags = filters.tags.includes(tag) ? filters.tags.filter((t) => t !== tag) : [...filters.tags, tag];
    setShowFilters(true);
    changeFilters({ ...filters, tags });
  }

  function changeYear(which: "from" | "to", text: string) {
    const next = { ...yearText, [which]: text };
    setYearText(next);
    changeFilters({ ...filters, yearFrom: parseYear(next.from), yearTo: parseYear(next.to) });
  }

  function clearFilters() {
    setYearText({ from: "", to: "" });
    changeFilters({ ...NO_FILTERS, sort: filters.sort });
  }

  function handleSaved(log: LogWithMedia) {
    focusBack.toId("log-saved"); // the "Logged Dune" message, with its links
    setSaved(log);
    setSelected(null);
  }

  function pick(media: MediaResult, button: HTMLElement) {
    focusBack.remember(button);
    setSelected(media);
  }

  // Only someone signed in WITH a username can log (logs belong to a profile).
  const canLog = status === "signed-in" && !profileLoading && profile !== null;
  const sampleSources = sources.filter((s) => s.state === "sample");
  const failedSources = sources.filter((s) => s.state === "error");

  return (
    <div>
      <h1 className="text-4xl leading-tight sm:text-5xl">Search</h1>

      {sampleSources.length > 0 && (
        <div className="mt-4 rounded-md border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-warn">
          <strong>Sample data</strong> for{" "}
          {sampleSources.map((s, i) => (
            <span key={s.source}>
              {i > 0 && ", "}
              {s.label} ({s.sampleReason ? SAMPLE_REASONS[s.sampleReason] : "sample"})
            </span>
          ))}
          . Try <em>Dune</em> or <em>Spirited Away</em>.
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6" role="search">
        {/* fieldset + legend groups the filter chips under one label for screen readers. */}
        <fieldset>
          <legend className="sr-only">Media type</legend>
          <div className="flex flex-wrap gap-2">
            {SEARCH_FILTERS.map((value) => (
              <label
                key={value}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm has-focus-visible:ring-2 has-focus-visible:ring-accent ${
                  filter === value
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-line-strong text-ink hover:bg-raised"
                }`}
              >
                {/* The real radio is hidden (sr-only) but still works with the keyboard. */}
                <input
                  type="radio"
                  name="type"
                  value={value}
                  checked={filter === value}
                  onChange={() => changeFilter(value)}
                  className="sr-only"
                />
                {FILTER_LABELS[value]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="media-query" className="sr-only">
            Title
          </label>
          <input
            id="media-query"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a title, e.g. Dune"
            maxLength={100}
            className="w-full rounded-md border border-line-strong bg-page px-3 py-2.5 outline-none placeholder:text-muted focus:border-accent"
          />
          <button
            type="submit"
            disabled={!query.trim() && !hasFilters(filters)}
            className="rounded-md bg-accent px-5 py-2.5 font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-60"
          >
            {busy ? "Searching..." : query.trim() || !hasFilters(filters) ? "Search" : "Browse"}
          </button>
        </div>

        <FiltersPanel
          open={showFilters}
          onToggle={() => setShowFilters(!showFilters)}
          filters={filters}
          yearText={yearText}
          counts={search && !search.error ? tagCounts(search.results) : null}
          onTag={toggleTag}
          onYear={changeYear}
          onSort={(sort) => changeFilters({ ...filters, sort })}
          onClear={clearFilters}
        />
      </form>

      {failedSources.length > 0 && (
        <ul role="alert" className="mt-4 space-y-1 text-sm text-danger">
          {failedSources.map((s) => (
            <li key={s.source}>
              <strong>{s.label}:</strong> {s.error}
            </li>
          ))}
        </ul>
      )}

      {/* Review fix: no aria-live here any more. Focus moves onto the message after a
          save, and that already reads it; a live region on top read it twice. */}
      <div>
        {saved && (
          // tabIndex -1: focus lands here after saving (Tab skips it).
          <p id="log-saved" tabIndex={-1} className="mt-6 rounded-md border border-ok/40 bg-ok/10 px-4 py-3 text-sm text-ok outline-none">
            Logged <strong>{saved.media.title}</strong> as &ldquo;{statusLabel(saved.status, saved.media.type)}&rdquo;
            {saved.rating !== null && (
              <>
                {" "}
                <span aria-hidden="true">{ratingToStars(saved.rating)}</span>
                <span className="sr-only">{ratingWords(saved.rating)}</span>
              </>
            )}
            .{" "}
            <Link href={mediaItemPath(saved.media)} className="font-medium underline">
              Open its page
            </Link>
            {profile && " · "}
            {profile && (
              <Link href={`/u/${profile.username}`} className="font-medium underline">
                See it on your profile
              </Link>
            )}
          </p>
        )}
      </div>

      {/* Review fix: ONE status line, always on the page, whose text changes. A
          role="status" that appears already holding text (the old way, a different
          one per branch) is skipped by many screen readers. While the log form is
          open it's only hidden from sight, so closing the form doesn't re-read it. */}
      <p role="status" className={`${selected ? "sr-only" : "mt-6"} text-sm text-muted empty:hidden`}>
        {resultsSummary(search, filters)}
      </p>

      {selected ? (
        <div className="mt-6">
          <LogMediaForm
            media={selected}
            onSaved={handleSaved}
            onCancel={() => {
              focusBack.toTrigger("media-query"); // back to the "Log it" you pressed
              setSelected(null);
            }}
            onUndone={() => setSaved(null)}
          />
        </div>
      ) : (
        <SearchResults
          search={search}
          filters={filters}
          canLog={canLog}
          signedIn={status === "signed-in"}
          onPick={pick}
          onTag={toggleTag}
        />
      )}

      {/* TMDB's terms ask apps that use its data to say so; the others ask for a credit too. */}
      <p className="mt-12 text-xs text-muted">
        Data and images come from TMDB (movies, series), AniList (anime, manga), Open Library (books), IGDB
        (games) and MusicBrainz with the Cover Art Archive (albums). This product uses the TMDB API but is not
        endorsed or certified by TMDB.
      </p>
    </div>
  );
}

type FiltersProps = {
  open: boolean;
  onToggle: () => void;
  filters: BrowseFilters;
  yearText: { from: string; to: string };
  /** How many current results have each tag (null before the first search). */
  counts: Map<Tag, number> | null;
  onTag: (tag: Tag) => void;
  onYear: (which: "from" | "to", text: string) => void;
  onSort: (sort: SortOrder) => void;
  onClear: () => void;
};

/**
 * Tags + years + sort. Picking tags with NO search text browses everything
 * that has all of them ("Mecha + Space": every mecha space story we know).
 */
function FiltersPanel({ open, onToggle, filters, yearText, counts, onTag, onYear, onSort, onClear }: FiltersProps) {
  const active = filters.tags.length + (filters.yearFrom !== null ? 1 : 0) + (filters.yearTo !== null ? 1 : 0);
  const chip = (tag: Tag) => {
    const on = filters.tags.includes(tag);
    const count = counts?.get(tag);
    return (
      <button
        key={tag}
        type="button"
        aria-pressed={on}
        onClick={() => onTag(tag)}
        className={`min-h-9 rounded-full border px-3 py-1 text-xs ${
          on ? "border-accent bg-accent text-accent-ink" : "border-line-strong text-ink hover:bg-raised"
        }`}
      >
        {TAG_LABELS[tag]}
        {count !== undefined && !on && <span className="ml-1 text-muted">{count}</span>}
      </button>
    );
  };
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={onToggle} aria-expanded={open} className="min-h-11 text-accent hover:underline">
          {open ? "Hide filters" : "Tags and filters"}
          {active > 0 && ` (${active})`}
        </button>
        <label className="flex items-center gap-2 text-muted">
          Sort
          <select
            value={filters.sort}
            onChange={(event) => onSort(event.target.value as SortOrder)}
            className="rounded-md border border-line-strong min-h-11 bg-page px-2 text-ink"
          >
            {SORT_ORDERS.map((sort) => (
              <option key={sort} value={sort}>
                {SORT_LABELS[sort]}
              </option>
            ))}
          </select>
        </label>
        {active > 0 && (
          <button type="button" onClick={onClear} className="min-h-11 text-muted hover:text-ink hover:underline">
            Clear filters
          </button>
        )}
      </div>

      {open && (
        <div className="mt-3 space-y-3 rounded-lg border border-line bg-card p-4">
          <p className="text-xs text-muted">
            Pick tags to narrow results (an item needs ALL of them). No search text? Picking tags browses everything we
            know with those tags. Numbers = how many current results have that tag.
          </p>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink">Story</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{STORY_TAGS.map(chip)}</div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink">Music</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{MUSIC_TAGS.map(chip)}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>Released</span>
            <label className="sr-only" htmlFor="year-from">
              From year
            </label>
            <input
              id="year-from"
              inputMode="numeric"
              maxLength={4}
              placeholder="from"
              value={yearText.from}
              onChange={(event) => onYear("from", event.target.value)}
              className="w-20 rounded-md border border-line-strong min-h-11 bg-page px-2 text-ink"
            />
            <span>to</span>
            <label className="sr-only" htmlFor="year-to">
              To year
            </label>
            <input
              id="year-to"
              inputMode="numeric"
              maxLength={4}
              placeholder="to"
              value={yearText.to}
              onChange={(event) => onYear("to", event.target.value)}
              className="w-20 rounded-md border border-line-strong min-h-11 bg-page px-2 text-ink"
            />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The one sentence read out when a search finishes: "5 results.", "Nothing found
 * for “dune”."... "" when there's nothing to say (no search yet, or an error,
 * which has its own alert).
 */
function resultsSummary(raw: SearchState | null, filters: BrowseFilters): string {
  if (!raw || raw.error) return "";
  const shown = raw.mode === "browse" ? raw.results : applyFilters(raw.results, filters);
  const hidden = raw.results.length - shown.length;
  if (shown.length === 0) {
    const what = raw.filter === "all" ? "Nothing" : `No ${FILTER_LABELS[raw.filter].toLowerCase()}`;
    if (raw.mode === "browse" && filters.tags.length === 0) return `${what} from these years yet. Widen the years, or search a title.`;
    if (raw.mode === "browse") return `${what} with all these tags yet. Remove a tag, or search a title.`;
    return hidden > 0
      ? `${what} found for “${raw.query}” with these filters (${hidden} hidden by them).`
      : `${what} found for “${raw.query}”.`;
  }
  if (raw.mode === "browse" && filters.tags.length === 0) return `${shown.length} ${shown.length === 1 ? "title" : "titles"} from these years.`;
  if (raw.mode === "browse") return `${shown.length} ${shown.length === 1 ? "title has" : "titles have"} all these tags.`;
  return hidden > 0
    ? `${shown.length} of ${raw.results.length} results match your filters.`
    : `${shown.length} ${shown.length === 1 ? "result" : "results"}.`;
}

type ResultsProps = {
  search: SearchState | null;
  filters: BrowseFilters;
  canLog: boolean;
  signedIn: boolean;
  onPick: (media: MediaResult, button: HTMLElement) => void;
  onTag: (tag: Tag) => void;
};

function SearchResults({ search: raw, filters, canLog, signedIn, onPick, onTag }: ResultsProps) {
  if (!raw) return null;
  // Browse results already match the filters; search results get filtered + sorted here.
  const shown = raw.mode === "browse" ? raw.results : applyFilters(raw.results, filters);
  const search = { ...raw, results: shown };
  if (search.error) {
    return (
      <p role="alert" className="mt-6 text-danger">
        {search.error}
      </p>
    );
  }
  // The count / "Nothing found" sentence is drawn by MediaSearch (resultsSummary),
  // in one status line that's always on the page.
  if (search.results.length === 0) return null;

  return (
    <>
    <ul className="mt-3 space-y-3">
      {search.results.map((item) => {
        // "Studio Ghibli · 1 episode", "Frank Herbert · 604 pages"...
        const details = [item.creators.join(", "), unitsLabel(item.type, item.totalUnits)].filter(Boolean).join(" · ");
        return (
          <li
            // type is part of the key: TMDB movie 550 and series 550 are different things.
            key={`${item.source}-${item.type}-${item.sourceId}`}
            className="flex gap-4 rounded-lg border border-line bg-card p-3"
          >
            <div className="w-16 shrink-0 sm:w-20">
              <Poster src={item.coverUrl} title={item.title} sizes="80px" />
            </div>
            {/* min-w-0 lets long titles wrap instead of pushing the layout wider than the phone. */}
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="text-xs font-medium tracking-wide text-accent uppercase">{TYPE_LABELS[item.type].one}</p>
              <h2 className="font-semibold">
                {/* Every result has its own page (synopsis, studio, episodes...). */}
                <Link
                  href={mediaItemPath({ type: item.type, source: item.source, source_id: item.sourceId })}
                  className="hover:underline"
                >
                  {item.title}
                </Link>{" "}
                {item.year && <span className="font-normal text-muted">({item.year})</span>}
              </h2>
              {item.originalTitle && <p className="text-sm text-muted">{item.originalTitle}</p>}
              {details && <p className="text-sm text-muted">{details}</p>}
              {item.overview && <p className="mt-1 line-clamp-2 text-sm text-muted">{item.overview}</p>}
              {/* Its tags: press one to filter by it (find more like this). */}
              {genresToTags(item.genres).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {genresToTags(item.genres).slice(0, 6).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => onTag(tag)}
                      // A tag filter is on or off, like the chips in the filters panel.
                      aria-pressed={filters.tags.includes(tag)}
                      className={`min-h-8 rounded-full border px-2.5 py-0.5 text-xs ${
                        filters.tags.includes(tag) ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:text-ink"
                      }`}
                    >
                      {TAG_LABELS[tag]}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-auto pt-2">
                {canLog ? (
                  <button
                    type="button"
                    // A stable key (not a position): the year filters can re-filter while the form is open.
                    data-return-focus={mediaResultKey(item)}
                    onClick={(event) => onPick(item, event.currentTarget)}
                    className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink hover:bg-accent-hover"
                  >
                    Log it<span className="sr-only">: {item.title}</span>
                  </button>
                ) : signedIn ? (
                  <Link href="/onboarding" className="text-sm text-accent hover:underline">
                    Pick a username to log things
                  </Link>
                ) : (
                  <Link href="/login" className="text-sm text-accent hover:underline">
                    Log in to log this
                  </Link>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
    </>
  );
}
