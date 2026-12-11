// Saving a title into the shared `media_items` table, the SAFE way.
//
// The problem it fixes: media_items is shared by everyone. Before, any
// logged-in user could insert a row with whatever title and cover they
// wanted. The first person to "log" Dune could have saved it as "Buy my
// stuff" with a rude picture, and everyone after them would see that copy
// (this is called "cache poisoning").
//
// The fix: the browser only sends WHICH title it means (type, source, id).
// The server asks the source itself (TMDB, AniList...) for the real title,
// year and cover, and saves THAT. Users never send the text that gets saved.
//
// This file is the logic only, with the database and the source passed in
// ("dependencies"), so the tests can use fakes. The route that uses it is
// app/api/media/cache/route.ts.

import { MEDIA_SOURCES, MEDIA_TYPES, type MediaItem, type MediaItemRef, type MediaResult } from "./types";
import { mediaItemFields } from "./validation";

export type CacheDeps = {
  /** The row already saved for this title, or null. */
  findExisting(ref: MediaItemRef): Promise<MediaItem | null>;
  /** The title as its source describes it, or null if the source doesn't know it. */
  fetchFromSource(ref: MediaItemRef): Promise<MediaResult | null>;
  /** Saves a new row. `duplicate` = someone saved the same title a moment ago. */
  insert(fields: ReturnType<typeof mediaItemFields>): Promise<{ item: MediaItem | null; duplicate: boolean }>;
};

export type CacheOutcome = { ok: true; item: MediaItem } | { ok: false; status: number; error: string };

/** The longest source id we accept (real ones are short: "550", "OL45883W"). */
export const SOURCE_ID_MAX = 100;

/** Checks what the browser sent: a known type, a known source, a short id. */
export function parseCacheRequest(body: unknown): MediaItemRef | null {
  if (typeof body !== "object" || body === null) return null;
  const { type, source, sourceId } = body as Record<string, unknown>;
  if (typeof type !== "string" || !(MEDIA_TYPES as readonly string[]).includes(type)) return null;
  if (typeof source !== "string" || !(MEDIA_SOURCES as readonly string[]).includes(source)) return null;
  if (typeof sourceId !== "string" || sourceId.trim() === "" || sourceId.length > SOURCE_ID_MAX) return null;
  return { type: type as MediaItemRef["type"], source: source as MediaItemRef["source"], sourceId: sourceId.trim() };
}

export async function cacheMediaItem(ref: MediaItemRef, deps: CacheDeps): Promise<CacheOutcome> {
  // 1. Already saved? Then there's nothing to write.
  const existing = await deps.findExisting(ref);
  if (existing) return { ok: true, item: existing };

  // 2. Ask the source. Only what IT says gets saved.
  const media = await deps.fetchFromSource(ref);
  if (!media) return { ok: false, status: 404, error: "We couldn't find this title at its source. Try again later." };
  // The source must answer about the SAME title we asked for.
  if (media.type !== ref.type || media.source !== ref.source || media.sourceId !== ref.sourceId) {
    return { ok: false, status: 502, error: "The source answered about a different title. Try again later." };
  }

  // 3. Save it. If someone saved it a split second before us, read their copy.
  const { item, duplicate } = await deps.insert(mediaItemFields(media));
  if (item) return { ok: true, item };
  if (duplicate) {
    const again = await deps.findExisting(ref);
    if (again) return { ok: true, item: again };
  }
  return { ok: false, status: 500, error: "Couldn't save this title. Try again." };
}
