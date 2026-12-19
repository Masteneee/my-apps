// A title's FULL page (/media/<type>/<source>-<id>): everything about one
// anime, manga, movie, series, book, game or album, like a MyAnimeList page.
//
// Search only gives a short summary of each result. Here we ask the source
// for ONE item with many more fields: the whole synopsis, studio, director,
// author, platforms, status, dates, and related works (sequels, adaptations).
//
// Same rules as search (./setup.ts):
// - AniList, Open Library and MusicBrainz need no key: live, and the saved samples if the call fails.
// - TMDB and IGDB need a key: live with a key, samples without one.
// - MEDIA_LOG_USE_SAMPLES=1 forces the samples everywhere.
// When nothing is found anywhere, the answer is null and the page shows what
// our own database knows (the item someone logged).
//
// Converters are pure functions, tested in details.test.ts with saved answers.

import { unitsLabel } from "../media/display";
import type { MediaItemRef, MediaResult, MediaSource, MediaType } from "../media/types";
import { aniListMediaToMediaResult, ANILIST_API_URL, MEDIA_FIELDS, type AniListMedia } from "./anilist";
import { sampleCatalog } from "./catalog";
import { igdbGameToMediaResult, IGDB_GAMES_URL, IGDB_KEY_HINT, type IgdbCredentials, type IgdbGame, type TokenProvider } from "./igdb";
import {
  MUSICBRAINZ_API,
  musicBrainzHeaders,
  releaseGroupToMediaResult,
  type MusicBrainzReleaseGroup,
} from "./musicbrainz";
import { openLibraryCoverUrl } from "./openlibrary";
import { cleanGenres, cleanText, cleanTitle, cleanYear, fetchJson, uniqueNames } from "./shared";
import { samplesForced, type SourceEnv } from "./setup";
import { pickTmdbCredentials, posterUrl, TMDB_API_BASE, TMDB_KEY_HINT, type TmdbCredentials } from "./tmdb";

/** One line of the "Information" box: "Studio: MADHOUSE". */
export type MediaFact = { label: string; value: string };

/** A sequel, prequel, adaptation... with enough to draw a small card and link to its page. */
export type RelatedWork = {
  type: MediaType;
  source: MediaSource;
  sourceId: string;
  title: string;
  coverUrl: string | null;
  year: number | null;
  /** "Sequel", "Adaptation", "Source"... */
  relation: string;
};

/** One song of an album's tracklist. */
export type Track = { position: number; title: string; /** "4:43", or null if unknown. */ length: string | null };

export type MediaDetails = {
  media: MediaResult;
  facts: MediaFact[];
  related: RelatedWork[];
  /** Albums only: the songs, in order (all discs one after the other). */
  tracks?: Track[];
  /** The page on the source's own site ("More on AniList"). */
  sourceUrl: string | null;
  mode: "live" | "sample";
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** Keeps only facts that have a value, so the box never shows "Studio: ". */
export function facts(list: [label: string, value: string | number | null | undefined][]): MediaFact[] {
  return list
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== "")
    .map(([label, value]) => ({ label, value: String(value) }));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** {year: 2023, month: 9, day: 29} -> "Sep 29, 2023". Missing parts are left out. */
export function fuzzyDate(date: { year?: number | null; month?: number | null; day?: number | null } | null | undefined): string | null {
  if (!date?.year) return null;
  if (!date.month) return String(date.year);
  return `${MONTHS[date.month - 1]}${date.day ? ` ${date.day},` : ""} ${date.year}`;
}

/** "2014-11-05" -> "Nov 5, 2014". */
export function isoDate(text: string | null | undefined): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text ?? "");
  return match ? fuzzyDate({ year: +match[1], month: +match[2], day: +match[3] }) : null;
}

/** "FINISHED" / "RELEASING" / "Returning Series" -> "Finished", "Releasing", "Returning series". */
export function niceWords(text: string | null | undefined): string | null {
  if (!text) return null;
  const words = text.replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** 148 -> "2 h 28 min". */
export function minutesLabel(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}

/** Who made it, with the right word for each type. */
export const CREATOR_LABEL: Record<MediaType, string> = {
  movie: "Made by",
  series: "Created by",
  anime: "Studio",
  manga: "Story & art",
  book: "Author",
  game: "Developer",
  album: "Artist",
};

// ---------------------------------------------------------------------------
// From what we already have (the samples, or our database): basic facts
// ---------------------------------------------------------------------------

/** Facts any MediaResult can give, used when the source can't be asked. */
export function basicFacts(media: MediaResult): MediaFact[] {
  return facts([
    [CREATOR_LABEL[media.type], media.creators.join(", ")],
    ["Released", media.year],
    ["Length", unitsLabel(media.type, media.totalUnits)],
    ["Original title", media.originalTitle],
  ]);
}

/** Details from the saved samples (no network), or null if the item isn't in them. */
export function sampleDetails(ref: MediaItemRef, catalog: readonly MediaResult[] = sampleCatalog()): MediaDetails | null {
  const media = catalog.find((m) => m.type === ref.type && m.source === ref.source && m.sourceId === ref.sourceId);
  return media ? { media, facts: basicFacts(media), related: [], sourceUrl: sourceUrlOf(ref), mode: "sample" } : null;
}

/** The item's page on the source's own website. */
export function sourceUrlOf(ref: MediaItemRef): string | null {
  switch (ref.source) {
    case "anilist":
      return `https://anilist.co/${ref.type}/${ref.sourceId}`;
    case "tmdb":
      return `https://www.themoviedb.org/${ref.type === "movie" ? "movie" : "tv"}/${ref.sourceId}`;
    case "openlibrary":
      return `https://openlibrary.org/works/${ref.sourceId}`;
    case "igdb":
      return null; // IGDB pages use a name ("slug"), not the id; the live answer gives the url
    case "musicbrainz":
      return `https://musicbrainz.org/release-group/${ref.sourceId}`;
  }
}

// ---------------------------------------------------------------------------
// AniList
// ---------------------------------------------------------------------------

/** What our detail query adds on top of the search fields. */
export type AniListDetailMedia = AniListMedia & {
  status?: string | null;
  season?: string | null;
  seasonYear?: number | null;
  endDate?: { year: number | null; month: number | null; day: number | null } | null;
  duration?: number | null; // minutes per episode
  source?: string | null; // "MANGA", "ORIGINAL", "LIGHT_NOVEL"...
  averageScore?: number | null; // out of 100
  siteUrl?: string | null;
  relations?: {
    edges: {
      relationType: string | null;
      node: Pick<AniListMedia, "id" | "type" | "format" | "title" | "coverImage" | "startDate" | "isAdult">;
    }[];
  } | null;
};

export function buildAniListDetailRequest(id: string): { url: string; init: RequestInit } {
  const query = `query ($id: Int) {
  Media(id: $id) {
    ...mediaFields
    status season seasonYear duration source averageScore siteUrl
    endDate { year month day }
    relations { edges { relationType(version: 2) node { id type format title { romaji english native } coverImage { large } startDate { year month day } isAdult } } }
  }
}
${MEDIA_FIELDS}`;
  return {
    url: ANILIST_API_URL,
    init: {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables: { id: Number(id) } }),
    },
  };
}

/** AniList's relation words that are worth showing (not "CHARACTER" or "OTHER"). */
const ANILIST_RELATIONS: Record<string, string> = {
  ADAPTATION: "Adaptation",
  SOURCE: "Source",
  PREQUEL: "Prequel",
  SEQUEL: "Sequel",
  PARENT: "Main story",
  SIDE_STORY: "Side story",
  SPIN_OFF: "Spin-off",
  ALTERNATIVE: "Alternative version",
  SUMMARY: "Summary",
};

export function convertAniListDetails(json: unknown): MediaDetails | null {
  const media = (json as { data?: { Media?: AniListDetailMedia | null } } | null)?.data?.Media;
  if (!media || typeof media.id !== "number" || media.isAdult) return null;
  const result = aniListMediaToMediaResult(media);
  const isAnime = media.type === "ANIME";
  // Skip staff whose edge, node or name is missing (AniList allows null there).
  const staff = (media.staff?.edges ?? []).flatMap((e) => (e?.node?.name?.full ? [`${e.node.name.full} (${e.role})`] : []));

  const related: RelatedWork[] = (media.relations?.edges ?? [])
    .filter((edge) => edge.relationType && ANILIST_RELATIONS[edge.relationType] && !edge.node.isAdult)
    // Light novels are books on AniList, and our books come from Open Library: skip them.
    .filter((edge) => edge.node.format !== "NOVEL")
    .map((edge) => ({
      type: edge.node.type === "ANIME" ? "anime" : "manga",
      source: "anilist",
      sourceId: String(edge.node.id),
      title: cleanTitle(edge.node.title.english) ?? cleanTitle(edge.node.title.romaji) ?? "Untitled",
      coverUrl: edge.node.coverImage?.large ?? null,
      year: cleanYear(edge.node.startDate?.year),
      relation: ANILIST_RELATIONS[edge.relationType as string],
    }));

  return {
    media: result,
    facts: facts([
      ["Format", media.format === "TV" ? "TV" : niceWords(media.format)],
      [isAnime ? "Studio" : "Story & art", result.creators.join(", ")],
      ["Status", niceWords(media.status)],
      [isAnime ? "Aired" : "Published", [fuzzyDate(media.startDate), fuzzyDate(media.endDate)].filter(Boolean).join(" to ")],
      ["Season", media.season && media.seasonYear ? `${niceWords(media.season)} ${media.seasonYear}` : null],
      [isAnime ? "Episodes" : "Chapters", isAnime ? media.episodes : media.chapters],
      ["Volumes", isAnime ? null : media.volumes],
      ["Episode length", isAnime ? minutesLabel(media.duration) : null],
      ["Based on", niceWords(media.source)],
      ["AniList score", media.averageScore ? `${media.averageScore}%` : null],
      ["Staff", isAnime ? null : staff.join(", ")],
      ["Original title", result.originalTitle],
    ]),
    related,
    sourceUrl: media.siteUrl ?? `https://anilist.co/${result.type}/${media.id}`,
    mode: "live",
  };
}

// ---------------------------------------------------------------------------
// TMDB (movies and series)
// ---------------------------------------------------------------------------

type Named = { name?: string | null };

/** The fields we read from GET /movie/{id} and GET /tv/{id} with credits. */
export type TmdbDetail = {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string | null;
  tagline?: string | null;
  release_date?: string;
  first_air_date?: string;
  last_air_date?: string | null;
  runtime?: number | null;
  episode_run_time?: number[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  status?: string;
  poster_path?: string | null;
  genres?: Named[];
  created_by?: Named[];
  networks?: Named[];
  production_companies?: Named[];
  credits?: { crew?: (Named & { job?: string })[]; cast?: Named[] };
};

export function buildTmdbDetailRequest(
  type: "movie" | "series",
  id: string,
  credentials: TmdbCredentials,
): { url: string; headers: Record<string, string> } {
  // append_to_response=credits: the cast and crew come in the same answer (one call, not two).
  const params = new URLSearchParams({ language: "en-US", append_to_response: "credits" });
  const headers: Record<string, string> = { accept: "application/json" };
  if (credentials.kind === "token") headers.authorization = `Bearer ${credentials.value}`;
  else params.set("api_key", credentials.value);
  const path = type === "movie" ? "movie" : "tv";
  return { url: `${TMDB_API_BASE}/${path}/${encodeURIComponent(id)}?${params.toString()}`, headers };
}

const names = (list: Named[] | undefined, max: number) => uniqueNames((list ?? []).map((x) => x?.name), max);

export function convertTmdbDetails(type: "movie" | "series", json: unknown): MediaDetails | null {
  const d = json as TmdbDetail | null;
  if (!d || typeof d.id !== "number") return null;
  const isMovie = type === "movie";
  const title = cleanTitle(isMovie ? d.title : d.name) ?? "Untitled";
  const original = cleanTitle(isMovie ? d.original_title : d.original_name);
  const directors = uniqueNames((d.credits?.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name), 2);
  const creators = isMovie ? directors : names(d.created_by, 3);
  const date = isMovie ? d.release_date : d.first_air_date;

  const media: MediaResult = {
    type,
    source: "tmdb",
    sourceId: String(d.id),
    title,
    originalTitle: original && original !== title ? original : null,
    year: cleanYear(Number((date ?? "").slice(0, 4)) || null),
    coverUrl: posterUrl(d.poster_path),
    creators,
    totalUnits: isMovie ? null : (d.number_of_episodes ?? null),
    overview: cleanText(d.overview),
    genres: cleanGenres(names(d.genres, 12)),
  };
  return {
    media,
    facts: facts([
      [isMovie ? "Director" : "Created by", creators.join(", ")],
      ["Starring", names(d.credits?.cast, 4).join(", ")],
      [isMovie ? "Released" : "First aired", isoDate(date)],
      ["Last aired", isMovie ? null : isoDate(d.last_air_date)],
      ["Runtime", isMovie ? minutesLabel(d.runtime) : minutesLabel(d.episode_run_time?.[0])],
      ["Seasons", isMovie ? null : d.number_of_seasons],
      ["Episodes", isMovie ? null : d.number_of_episodes],
      ["Network", isMovie ? null : names(d.networks, 2).join(", ")],
      ["Studio", isMovie ? names(d.production_companies, 2).join(", ") : null],
      ["Status", niceWords(d.status)],
      ["Tagline", cleanText(d.tagline)],
      ["Original title", media.originalTitle],
    ]),
    related: [],
    sourceUrl: sourceUrlOf({ type, source: "tmdb", sourceId: String(d.id) }),
    mode: "live",
  };
}

// ---------------------------------------------------------------------------
// Open Library (books)
// ---------------------------------------------------------------------------

export type OpenLibraryWork = {
  key: string; // "/works/OL893415W"
  title?: string;
  description?: string | { value?: string };
  subjects?: string[];
  first_publish_date?: string;
  covers?: number[];
  authors?: { author?: { key?: string } }[];
};

/** A work page doesn't have the authors' NAMES, only their keys ("/authors/OL79034A"). */
export function openLibraryAuthorKeys(work: OpenLibraryWork, max = 2): string[] {
  return (work.authors ?? [])
    .map((a) => a.author?.key)
    .filter((key): key is string => typeof key === "string" && /^\/authors\/OL\w+A$/.test(key))
    .slice(0, max);
}

export function convertOpenLibraryDetails(json: unknown, authorNames: string[], base: MediaResult | null): MediaDetails | null {
  const work = json as OpenLibraryWork | null;
  if (!work || typeof work.key !== "string" || !work.key.startsWith("/works/")) return null;
  const sourceId = work.key.replace(/^\/works\//, "");
  const description = typeof work.description === "string" ? work.description : work.description?.value;
  const creators = authorNames.length ? uniqueNames(authorNames, 3) : (base?.creators ?? []);
  const media: MediaResult = {
    type: "book",
    source: "openlibrary",
    sourceId,
    title: cleanTitle(work.title) ?? base?.title ?? "Untitled",
    originalTitle: null,
    year: cleanYear(Number(/\d{4}/.exec(work.first_publish_date ?? "")?.[0]) || null) ?? base?.year ?? null,
    coverUrl: openLibraryCoverUrl(work.covers?.find((c) => c > 0)) ?? base?.coverUrl ?? null,
    creators,
    // A work has no page count (each edition differs): keep the search's median.
    totalUnits: base?.totalUnits ?? null,
    // Open Library descriptions sometimes end with a "([source][1])" footnote: cut it.
    overview: cleanText(description?.split(/\n-{3,}\n|\(\[source\]/)[0]),
    genres: base?.genres ?? [],
  };
  return {
    media,
    facts: facts([
      ["Author", creators.join(", ")],
      ["First published", work.first_publish_date ?? media.year],
      ["Pages", media.totalUnits],
      ["Subjects", (work.subjects ?? []).slice(0, 6).join(", ")],
    ]),
    related: [],
    sourceUrl: `https://openlibrary.org/works/${sourceId}`,
    mode: "live",
  };
}

// ---------------------------------------------------------------------------
// IGDB (games)
// ---------------------------------------------------------------------------

export type IgdbDetailGame = Omit<IgdbGame, "involved_companies"> & {
  storyline?: string;
  url?: string;
  platforms?: { name: string }[];
  game_modes?: { name: string }[];
  involved_companies?: { id: number; developer: boolean; publisher?: boolean; company: { id: number; name: string } }[];
};

export function buildIgdbDetailQuery(id: string): string {
  return [
    "fields name,summary,storyline,url,first_release_date,cover.image_id,genres.name,themes.name,platforms.name,game_modes.name,involved_companies.developer,involved_companies.publisher,involved_companies.company.name;",
    // Only digits get through, so nothing can be "injected" into the query.
    `where id = ${Number.parseInt(id, 10) || 0};`,
    "limit 1;",
  ].join("\n");
}

export function convertIgdbDetails(json: unknown): MediaDetails | null {
  const game = Array.isArray(json) ? (json[0] as IgdbDetailGame | undefined) : undefined;
  if (!game || typeof game.id !== "number") return null;
  const media = igdbGameToMediaResult(game);
  const publishers = uniqueNames((game.involved_companies ?? []).filter((c) => c.publisher).map((c) => c.company?.name), 2);
  const released = game.first_release_date ? new Date(game.first_release_date * 1000).toISOString().slice(0, 10) : null;
  // The summary says what the game is; the storyline (when there is one) adds the plot.
  const story = cleanText(game.storyline);
  return {
    media: story && media.overview ? { ...media, overview: `${media.overview}\n\n${story}` } : media,
    facts: facts([
      ["Developer", media.creators.join(", ")],
      ["Publisher", publishers.join(", ")],
      ["Released", isoDate(released)],
      ["Platforms", (game.platforms ?? []).map((p) => p.name).slice(0, 8).join(", ")],
      ["Modes", (game.game_modes ?? []).map((m) => m.name).join(", ")],
    ]),
    related: [],
    sourceUrl: typeof game.url === "string" && game.url.startsWith("https://www.igdb.com/") ? game.url : null,
    mode: "live",
  };
}

// ---------------------------------------------------------------------------
// MusicBrainz (albums): two small calls. 1) the album ("release group") with
// its editions ("releases"), 2) the tracklist of its main edition.
// ---------------------------------------------------------------------------

export type MusicBrainzRelease = {
  id: string;
  title?: string;
  status?: string; // "Official", "Bootleg", "Promotion"...
  date?: string; // "1997-05-21"
  media?: { "track-count"?: number; format?: string; tracks?: MusicBrainzTrack[] }[];
  "label-info"?: { label?: { name?: string } | null }[];
};
export type MusicBrainzTrack = { position?: number; title?: string; length?: number | null };
export type MusicBrainzGroupDetails = MusicBrainzReleaseGroup & { releases?: MusicBrainzRelease[] };

const MBID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function buildMusicBrainzGroupUrl(id: string): string | null {
  if (!MBID.test(id)) return null;
  return `${MUSICBRAINZ_API}/release-group/${id}?inc=artist-credits+genres+tags+releases+media&fmt=json`;
}

export function buildMusicBrainzReleaseUrl(id: string): string {
  return `${MUSICBRAINZ_API}/release/${id}?inc=recordings+labels&fmt=json`;
}

/**
 * The edition to read the tracklist from: an OFFICIAL one (not a bootleg),
 * the earliest (the original, not a reissue with 10 bonus tracks).
 */
export function mainRelease(releases: readonly MusicBrainzRelease[] | undefined): MusicBrainzRelease | null {
  const official = (releases ?? []).filter((r) => r.status === "Official");
  const pool = official.length > 0 ? official : [...(releases ?? [])];
  // "9999" puts editions without a date last.
  return [...pool].sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))[0] ?? null;
}

/** 283000 ms -> "4:43". */
export function trackLength(ms: number | null | undefined): string | null {
  if (!ms || ms <= 0) return null;
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Every disc's tracks in one list, numbered 1, 2, 3... across discs. */
export function tracklist(release: MusicBrainzRelease | null): { tracks: Track[]; totalMs: number } {
  const tracks: Track[] = [];
  let totalMs = 0;
  for (const disc of release?.media ?? []) {
    for (const track of disc.tracks ?? []) {
      const title = cleanTitle(track.title);
      if (!title) continue;
      tracks.push({ position: tracks.length + 1, title, length: trackLength(track.length) });
      totalMs += track.length && track.length > 0 ? track.length : 0;
    }
  }
  return { tracks, totalMs };
}

/** `release` = the main edition WITH its tracks (the 2nd call), or null if that call failed. */
export function convertMusicBrainzDetails(json: unknown, release: MusicBrainzRelease | null): MediaDetails | null {
  if (typeof json !== "object" || json === null) return null;
  const group = json as MusicBrainzGroupDetails;
  if (typeof group.id !== "string" || !MBID.test(group.id) || typeof group.title !== "string") return null;
  const media = releaseGroupToMediaResult(group);
  const { tracks, totalMs } = tracklist(release);
  // Without the 2nd call, the edition list still knows how many tracks there are.
  const trackCount = tracks.length || (mainRelease(group.releases)?.media ?? []).reduce((n, d) => n + (d["track-count"] ?? 0), 0);
  const kind = [group["primary-type"], ...(group["secondary-types"] ?? [])].filter(Boolean).join(" · ");
  const labels = uniqueNames((release?.["label-info"] ?? []).map((info) => info.label?.name), 2);
  return {
    media: { ...media, totalUnits: trackCount > 0 ? trackCount : null },
    facts: facts([
      ["Artist", media.creators.join(", ")],
      ["Released", isoDate(group["first-release-date"]) ?? media.year],
      ["Type", kind],
      ["Tracks", trackCount || null],
      ["Length", minutesLabel(Math.round(totalMs / 60000))],
      ["Label", labels.join(", ")],
      ["Editions", group.releases?.length || null],
    ]),
    related: [],
    tracks,
    sourceUrl: sourceUrlOf({ type: "album", source: "musicbrainz", sourceId: group.id }),
    mode: "live",
  };
}

// ---------------------------------------------------------------------------
// Choosing: live or samples
// ---------------------------------------------------------------------------

export type DetailDeps = {
  fetchFn?: typeof fetch;
  /** The IGDB token, remembered between requests (see server.ts). */
  igdbTokens?: (credentials: IgdbCredentials) => TokenProvider;
};

const OPEN_LIBRARY_HEADERS = { accept: "application/json", "user-agent": "MediaLog/0.1 (personal learning project)" };

async function fetchLive(ref: MediaItemRef, env: SourceEnv, fetchFn: typeof fetch, deps: DetailDeps): Promise<MediaDetails | null | "no-key"> {
  switch (ref.source) {
    case "anilist": {
      const { url, init } = buildAniListDetailRequest(ref.sourceId);
      return convertAniListDetails(await fetchJson(fetchFn, url, init, { label: "AniList" }));
    }
    case "tmdb": {
      const credentials = pickTmdbCredentials(env);
      if (!credentials || (ref.type !== "movie" && ref.type !== "series")) return "no-key";
      const { url, headers } = buildTmdbDetailRequest(ref.type, ref.sourceId, credentials);
      return convertTmdbDetails(ref.type, await fetchJson(fetchFn, url, { headers }, { label: "TMDB", keyHint: TMDB_KEY_HINT }));
    }
    case "openlibrary": {
      if (!/^OL\w+W$/.test(ref.sourceId)) return null;
      const work = (await fetchJson(fetchFn, `https://openlibrary.org/works/${ref.sourceId}.json`, { headers: OPEN_LIBRARY_HEADERS }, {
        label: "Open Library",
      })) as OpenLibraryWork;
      // The authors' names need one small call each (at most 2), at the same time.
      const authorNames = await Promise.all(
        openLibraryAuthorKeys(work).map((key) =>
          fetchJson(fetchFn, `https://openlibrary.org${key}.json`, { headers: OPEN_LIBRARY_HEADERS }, { label: "Open Library" })
            .then((a) => (a as { name?: string }).name ?? null)
            .catch(() => null),
        ),
      );
      const base = sampleDetails(ref)?.media ?? null;
      return convertOpenLibraryDetails(work, authorNames.filter((n): n is string => !!n), base);
    }
    case "igdb": {
      const id = env.IGDB_CLIENT_ID?.trim();
      const secret = env.IGDB_CLIENT_SECRET?.trim();
      if (!id || !secret || !deps.igdbTokens) return "no-key";
      const token = await deps.igdbTokens({ clientId: id, clientSecret: secret }).get();
      const json = await fetchJson(
        fetchFn,
        IGDB_GAMES_URL,
        {
          method: "POST",
          headers: { "client-id": id, authorization: `Bearer ${token}`, accept: "application/json", "content-type": "text/plain" },
          body: buildIgdbDetailQuery(ref.sourceId),
        },
        { label: "IGDB", keyHint: IGDB_KEY_HINT },
      );
      return convertIgdbDetails(json);
    }
    case "musicbrainz": {
      const url = buildMusicBrainzGroupUrl(ref.sourceId);
      if (!url) return null;
      const headers = musicBrainzHeaders(env.MUSICBRAINZ_CONTACT);
      const group = (await fetchJson(fetchFn, url, { headers }, { label: "MusicBrainz" })) as MusicBrainzGroupDetails;
      const main = mainRelease(group?.releases);
      // The tracklist is a bonus: if that 2nd call fails (MusicBrainz allows about
      // 1 request per second), the page still shows everything else.
      const release = main
        ? ((await fetchJson(fetchFn, buildMusicBrainzReleaseUrl(main.id), { headers }, { label: "MusicBrainz" }).catch(
            () => null,
          )) as MusicBrainzRelease | null)
        : null;
      return convertMusicBrainzDetails(group, release);
    }
  }
}

/**
 * Everything about one title. Never throws: when the source can't be asked
 * (no key, offline, down), it answers from the samples, or null.
 */
export async function getMediaDetails(ref: MediaItemRef, env: SourceEnv, deps: DetailDeps = {}): Promise<MediaDetails | null> {
  if (samplesForced(env)) return sampleDetails(ref);
  try {
    const live = await fetchLive(ref, env, deps.fetchFn ?? fetch, deps);
    if (live && live !== "no-key") return live;
  } catch {
    // Fall through to the samples: a page with less info beats an error page.
  }
  return sampleDetails(ref);
}
