import { describe, expect, it } from "vitest";
import { cacheMediaItem, parseCacheRequest, type CacheDeps } from "./cache-item";
import type { MediaItem, MediaItemRef, MediaResult } from "./types";

const ref: MediaItemRef = { type: "movie", source: "tmdb", sourceId: "438631" };
const dune: MediaResult = {
  type: "movie",
  source: "tmdb",
  sourceId: "438631",
  title: "Dune",
  originalTitle: null,
  year: 2021,
  coverUrl: "https://image.tmdb.org/t/p/w342/dune.jpg",
  creators: ["Denis Villeneuve"],
  totalUnits: null,
  overview: "Not saved.",
  genres: ["Science Fiction"],
};
const saved = (r: MediaResult): MediaItem => ({
  id: "item-1",
  type: r.type,
  source: r.source,
  source_id: r.sourceId,
  title: r.title,
  year: r.year,
  cover_url: r.coverUrl,
  creators: r.creators,
  total_units: r.totalUnits,
  genres: r.genres,
  cached_at: "2026-12-11T00:00:00Z",
});

function fakeDeps(over: Partial<CacheDeps> = {}) {
  const inserted: unknown[] = [];
  const deps: CacheDeps = {
    findExisting: async () => null,
    fetchFromSource: async () => dune,
    insert: async (fields) => {
      inserted.push(fields);
      return { item: saved(dune), duplicate: false };
    },
    ...over,
  };
  return { deps, inserted };
}

describe("parseCacheRequest", () => {
  it("accepts a known type, source and short id", () => {
    expect(parseCacheRequest({ type: "movie", source: "tmdb", sourceId: " 438631 " })).toEqual(ref);
  });
  it("refuses anything else, including a title sent by the browser being ignored", () => {
    expect(parseCacheRequest(null)).toBeNull();
    expect(parseCacheRequest({ type: "podcast", source: "tmdb", sourceId: "1" })).toBeNull();
    expect(parseCacheRequest({ type: "movie", source: "evil", sourceId: "1" })).toBeNull();
    expect(parseCacheRequest({ type: "movie", source: "tmdb", sourceId: "" })).toBeNull();
    expect(parseCacheRequest({ type: "movie", source: "tmdb", sourceId: "x".repeat(101) })).toBeNull();
    // Extra fields like a title are simply not read.
    expect(parseCacheRequest({ ...ref, title: "Buy my stuff" })).toEqual(ref);
  });
});

describe("cacheMediaItem", () => {
  it("saves what the SOURCE says, not what the browser sent", async () => {
    const { deps, inserted } = fakeDeps();
    const out = await cacheMediaItem(ref, deps);
    expect(out).toEqual({ ok: true, item: saved(dune) });
    expect(inserted).toEqual([expect.objectContaining({ title: "Dune", year: 2021, source_id: "438631" })]);
  });

  it("writes nothing when the title is already saved", async () => {
    const { deps, inserted } = fakeDeps({ findExisting: async () => saved(dune) });
    expect((await cacheMediaItem(ref, deps)).ok).toBe(true);
    expect(inserted).toEqual([]);
  });

  it("answers 404 when the source doesn't know the title", async () => {
    const { deps, inserted } = fakeDeps({ fetchFromSource: async () => null });
    expect(await cacheMediaItem(ref, deps)).toMatchObject({ ok: false, status: 404 });
    expect(inserted).toEqual([]);
  });

  it("refuses an answer about a different title", async () => {
    const { deps } = fakeDeps({ fetchFromSource: async () => ({ ...dune, sourceId: "1" }) });
    expect(await cacheMediaItem(ref, deps)).toMatchObject({ ok: false, status: 502 });
  });

  it("reads the other copy when someone saved it a moment before", async () => {
    let calls = 0;
    const { deps } = fakeDeps({
      findExisting: async () => (++calls === 1 ? null : saved(dune)),
      insert: async () => ({ item: null, duplicate: true }),
    });
    expect(await cacheMediaItem(ref, deps)).toEqual({ ok: true, item: saved(dune) });
  });

  it("fails cleanly when the save fails for another reason", async () => {
    const { deps } = fakeDeps({ insert: async () => ({ item: null, duplicate: false }) });
    expect(await cacheMediaItem(ref, deps)).toMatchObject({ ok: false, status: 500 });
  });
});
