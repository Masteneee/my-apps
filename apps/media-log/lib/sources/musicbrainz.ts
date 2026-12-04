// MusicBrainz adapter: albums. MusicBrainz is a free, open music database
// (like Wikipedia for music) that needs no key. Covers come from its sister
// project, the Cover Art Archive.
//
// MusicBrainz words: a "release group" is the album itself (OK Computer);
// a "release" is one edition of it (the 1997 UK CD, the 2017 reissue...).
// We search release groups, so each album shows once.
//
// Their rules for apps: send a User-Agent naming the app, and at most about
// one request per second. Our search makes one request per search, and
// Vercel's cache (see app/api/search/route.ts) answers repeats.
//
// Two versions behind the SourceAdapter contract, like every adapter:
// createMusicBrainzSource (real API) and createMusicBrainzSampleSource (saved sample).

import { genreToTags } from "../media/tags";
import type { MediaResult } from "../media/types";
import sample from "./samples/musicbrainz-search.json";
import { cleanGenres, cleanQuery, cleanTitle, fetchJson, matchesQuery, uniqueNames, yearFromDate } from "./shared";
import type { SourceAdapter, SourceSearchOptions } from "./types";

// ---------------------------------------------------------------------------
// MusicBrainz's own shapes (musicbrainz.org/doc/MusicBrainz_API). Most fields can be missing.
// ---------------------------------------------------------------------------

export type MusicBrainzArtistCredit = { name: string; joinphrase?: string; artist?: { id: string; name: string } };
export type MusicBrainzTag = { name: string; count?: number };

export type MusicBrainzReleaseGroup = {
  id: string; // a UUID, e.g. "b1392450-e666-3926-a536-22c65f834433"
  title: string;
  "primary-type"?: string | null; // "Album", "EP", "Single"...
  "secondary-types"?: string[]; // "Soundtrack", "Live", "Compilation"...
  "first-release-date"?: string; // "1997-05-21", "1997", or ""
  "artist-credit"?: MusicBrainzArtistCredit[];
  tags?: MusicBrainzTag[]; // typed by users: "alternative rock", "art rock"...
  genres?: MusicBrainzTag[]; // the same idea, from a curated list (lookups only)
  disambiguation?: string;
};

export type MusicBrainzSearchResponse = {
  created?: string;
  count: number;
  offset: number;
  "release-groups": MusicBrainzReleaseGroup[];
};

// ---------------------------------------------------------------------------
// Converting
// ---------------------------------------------------------------------------

/** The front cover, 250 px wide. The Cover Art Archive redirects to the image (404 if there is none). */
export function musicBrainzCoverUrl(releaseGroupId: string): string {
  return `https://coverartarchive.org/release-group/${releaseGroupId}/front-250`;
}

/** "Simon & Garfunkel", or "Jay-Z & Linkin Park" from two credits joined by " & ". */
export function artistNames(credits: MusicBrainzArtistCredit[] | undefined): string[] {
  return uniqueNames((credits ?? []).map((credit) => credit.name), 3);
}

/**
 * Genres we understand, most voted first. "Soundtrack" from the album's type
 * counts too: it's what links the Interstellar soundtrack to the movie.
 */
export function musicBrainzGenres(group: MusicBrainzReleaseGroup): string[] {
  const voted = [...(group.genres ?? []), ...(group.tags ?? [])]
    .filter((tag) => typeof tag?.name === "string")
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
    .map((tag) => tag.name);
  const types = group["secondary-types"] ?? [];
  return cleanGenres([...types, ...voted].filter((name) => genreToTags(name).length > 0));
}

export function releaseGroupToMediaResult(group: MusicBrainzReleaseGroup): MediaResult {
  return {
    type: "album",
    source: "musicbrainz",
    sourceId: group.id,
    title: cleanTitle(group.title) ?? "Untitled",
    originalTitle: null,
    year: yearFromDate(group["first-release-date"]),
    coverUrl: musicBrainzCoverUrl(group.id),
    creators: artistNames(group["artist-credit"]),
    totalUnits: null, // the track count is on each edition, not in the search answer
    overview: null,
    genres: musicBrainzGenres(group),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function looksLikeReleaseGroup(value: unknown): value is MusicBrainzReleaseGroup {
  if (typeof value !== "object" || value === null) return false;
  const group = value as Record<string, unknown>;
  return typeof group.id === "string" && UUID.test(group.id) && typeof group.title === "string";
}

export function convertMusicBrainzResponse(json: unknown): MediaResult[] {
  if (typeof json !== "object" || json === null) return [];
  const groups = (json as { "release-groups"?: unknown })["release-groups"];
  if (!Array.isArray(groups)) return [];
  return groups.filter(looksLikeReleaseGroup).map(releaseGroupToMediaResult);
}

// ---------------------------------------------------------------------------
// The real API
// ---------------------------------------------------------------------------

export const MUSICBRAINZ_API = "https://musicbrainz.org/ws/2";

/**
 * MusicBrainz wants to know who's calling. Set MUSICBRAINZ_CONTACT (an email or
 * a web page) so they can reach you instead of blocking you; without it we
 * send a plain app name, which works but is less polite.
 */
export function musicBrainzHeaders(contact?: string): Record<string, string> {
  const who = contact?.trim() ? `MediaLog/0.1 ( ${contact.trim()} )` : "MediaLog/0.1 (hobby project)";
  return { accept: "application/json", "user-agent": who };
}

/**
 * The search language is "Lucene": characters like : " ( ) mean something
 * special. A backslash in front makes them plain letters again, so a title
 * like "Mr. Bad: Live" can't break the query.
 */
export function escapeLucene(text: string): string {
  return text.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, "\\$&");
}

export function buildMusicBrainzRequest(query: string, limit: number, contact?: string): { url: string; headers: Record<string, string> } {
  // Albums and EPs only: singles would flood the results.
  const lucene = `(${escapeLucene(query)}) AND (primarytype:album OR primarytype:ep)`;
  const params = new URLSearchParams({ query: lucene, limit: String(limit), fmt: "json" });
  return { url: `${MUSICBRAINZ_API}/release-group/?${params}`, headers: musicBrainzHeaders(contact) };
}

export function createMusicBrainzSource(fetchFn: typeof fetch = fetch, contact?: string): SourceAdapter {
  return {
    source: "musicbrainz",
    label: "MusicBrainz",
    types: ["album"],
    mode: "live",
    async search(rawQuery, { types, limit }: SourceSearchOptions) {
      const query = cleanQuery(rawQuery);
      if (!query || !types.includes("album")) return [];
      const { url, headers } = buildMusicBrainzRequest(query, limit, contact);
      return convertMusicBrainzResponse(await fetchJson(fetchFn, url, { headers }, { label: "MusicBrainz" }));
    },
  };
}

// ---------------------------------------------------------------------------
// The saved sample
// ---------------------------------------------------------------------------

/** Searches the saved sample (title or artist) and answers in MusicBrainz's own shape. */
export function searchMusicBrainzSample(query: string, limit: number): MusicBrainzSearchResponse {
  const wanted = cleanQuery(query);
  const groups = (sample as MusicBrainzSearchResponse)["release-groups"]
    .filter((group) => matchesQuery(wanted, [group.title, ...artistNames(group["artist-credit"])]))
    .slice(0, limit);
  return { count: groups.length, offset: 0, "release-groups": groups };
}

export function createMusicBrainzSampleSource(): SourceAdapter {
  return {
    source: "musicbrainz",
    label: "MusicBrainz",
    types: ["album"],
    mode: "sample",
    async search(query, { types, limit }) {
      if (!cleanQuery(query) || !types.includes("album")) return [];
      return convertMusicBrainzResponse(searchMusicBrainzSample(query, limit));
    },
  };
}
