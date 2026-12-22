import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryStorage, type KeyValueStorage } from "../auth/mock";
import { createMockMediaStore, MOCK_MEDIA_STORAGE_KEY } from "./mock";
import { averageRating } from "./display";
import { changedParts } from "./validation";
import { yearlyRecap } from "./stats";
import { tasteMatch } from "./taste";
import { buildTierList } from "./tiers";
import type { MediaResult, MediaStore, NewLogInput } from "./types";

function result(sourceId: string, title: string): MediaResult {
  return {
    type: "movie",
    source: "tmdb",
    sourceId,
    title,
    originalTitle: null,
    year: 2014,
    coverUrl: null,
    creators: [],
    totalUnits: null,
    overview: null,
    genres: [],
  };
}
const interstellar = result("157336", "Interstellar");
const parasite = result("496243", "Parasite");

function logOf(media: MediaResult, extra: Partial<NewLogInput> = {}): NewLogInput {
  return { media, status: "completed", rating: 4, reviewText: "", finishedAt: null, rewatch: false, ...extra };
}

let storage: KeyValueStorage;
let currentUser: string | null;
let clock: number;
let store: MediaStore;

// Predictable ids ("id-1", "id-2"...) and a clock that moves 1 minute per call.
function makeStore() {
  let n = 0;
  return createMockMediaStore({
    storage,
    getCurrentUserId: async () => currentUser,
    makeId: () => `id-${++n}`,
    now: () => new Date(Date.UTC(2026, 10, 5, 12, clock++)),
  });
}

beforeEach(() => {
  storage = createMemoryStorage();
  currentUser = "user-1";
  clock = 0;
  store = makeStore();
});

describe("demo media store: adding logs", () => {
  it("needs you to be logged in", async () => {
    currentUser = null;
    await expect(store.addLog(logOf(interstellar))).rejects.toThrow("logged in");
    expect(storage.getItem(MOCK_MEDIA_STORAGE_KEY)).toBeNull();
  });

  it("saves a log with its cached media item", async () => {
    const log = await store.addLog(logOf(interstellar, { rating: 4.5, reviewText: " Wow " }));
    expect(log).toMatchObject({
      user_id: "user-1",
      status: "completed",
      rating: 4.5,
      review_text: "Wow",
      progress: null,
      media: { type: "movie", source: "tmdb", source_id: "157336", title: "Interstellar" },
    });
    expect(log.media_item_id).toBe(log.media.id);
  });

  it("refuses invalid input and saves nothing", async () => {
    await expect(store.addLog(logOf(interstellar, { rating: 6 }))).rejects.toThrow("between 0.5 and 5");
    expect(await store.getLogsForUser("user-1")).toEqual([]);
  });

  it("caches each movie only once, even across users and rewatches", async () => {
    const first = await store.addLog(logOf(interstellar));
    const rewatch = await store.addLog(logOf(interstellar, { rewatch: true }));
    currentUser = "user-2";
    const someoneElse = await store.addLog(logOf(interstellar));

    expect(rewatch.media.id).toBe(first.media.id);
    expect(someoneElse.media.id).toBe(first.media.id);
    const saved = JSON.parse(storage.getItem(MOCK_MEDIA_STORAGE_KEY)!);
    expect(saved.mediaItems).toHaveLength(1);
    expect(saved.logs).toHaveLength(3);
  });

  it("logs every media type from the unified search (anime, manga, book, game...)", async () => {
    const make = (type: MediaResult["type"], source: MediaResult["source"], sourceId: string): MediaResult => ({
      ...result(sourceId, `${type} ${sourceId}`),
      type,
      source,
      totalUnits: type === "book" ? 604 : null,
    });
    await store.addLog(logOf(make("anime", "anilist", "16498")));
    await store.addLog(logOf(make("manga", "anilist", "53390"), { status: "in_progress", rating: null }));
    const book = await store.addLog(logOf(make("book", "openlibrary", "OL893415W")));
    await store.addLog(logOf(make("game", "igdb", "1942"), { status: "planned", rating: null }));
    // TMDB numbers movies and series separately: movie 550 and series 550 are two items.
    await store.addLog(logOf(make("movie", "tmdb", "550")));
    await store.addLog(logOf(make("series", "tmdb", "550")));

    expect(book.media).toMatchObject({ type: "book", source: "openlibrary", source_id: "OL893415W", total_units: 604 });
    const logs = await store.getLogsForUser("user-1");
    expect(logs.map((l) => l.media.type).sort()).toEqual(["anime", "book", "game", "manga", "movie", "series"]);
    expect(new Set(logs.map((l) => l.media.id)).size).toBe(6);
  });
});

describe("demo media store: reading logs", () => {
  it("returns only that user's logs, newest first", async () => {
    await store.addLog(logOf(interstellar));
    await store.addLog(logOf(parasite));
    currentUser = "user-2";
    await store.addLog(logOf(parasite, { rating: 2 }));

    const mine = await store.getLogsForUser("user-1");
    expect(mine.map((l) => l.media.title)).toEqual(["Parasite", "Interstellar"]);
    expect((await store.getLogsForUser("user-2")).map((l) => l.rating)).toEqual([2]);
    expect(await store.getLogsForUser("nobody")).toEqual([]);
  });

  it("keeps the newest first even when two logs have the same time", async () => {
    clock = 0;
    const sameTime = createMockMediaStore({
      storage,
      getCurrentUserId: async () => "user-1",
      now: () => new Date(Date.UTC(2026, 10, 5)), // frozen clock
    });
    await sameTime.addLog(logOf(interstellar));
    await sameTime.addLog(logOf(parasite));
    expect((await sameTime.getLogsForUser("user-1")).map((l) => l.media.title)).toEqual(["Parasite", "Interstellar"]);
  });

  it("keeps logs after a page reload (a new store on the same storage)", async () => {
    await store.addLog(logOf(interstellar));
    const afterReload = makeStore();
    expect((await afterReload.getLogsForUser("user-1")).map((l) => l.media.title)).toEqual(["Interstellar"]);
  });

  it("starts fresh instead of crashing if the saved data is broken", async () => {
    storage.setItem(MOCK_MEDIA_STORAGE_KEY, "{not json");
    expect(await store.getLogsForUser("user-1")).toEqual([]);
    await store.addLog(logOf(interstellar));
    expect(await store.getLogsForUser("user-1")).toHaveLength(1);
  });

  it("doesn't touch the demo accounts' storage key", async () => {
    await store.addLog(logOf(interstellar));
    expect(storage.getItem("media-log:mock-db")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Item page + progress tracker
// ---------------------------------------------------------------------------
const frieren: MediaResult = {
  ...result("154587", "Frieren"),
  type: "anime",
  source: "anilist",
  year: 2023,
  totalUnits: 28,
};

describe("demo media store: item page", () => {
  it("finds the cached item by type, source and source id", async () => {
    const log = await store.addLog(logOf(frieren, { status: "in_progress", rating: null, progress: 3 }));
    expect(await store.getMediaItem({ type: "anime", source: "anilist", sourceId: "154587" })).toEqual(log.media);
    // Same id but another type or source: a different item, never logged.
    expect(await store.getMediaItem({ type: "manga", source: "anilist", sourceId: "154587" })).toBeNull();
    expect(await store.getMediaItem({ type: "anime", source: "tmdb", sourceId: "154587" })).toBeNull();
  });

  it("returns everyone's logs of an item, newest first, and nothing else", async () => {
    const mine = await store.addLog(logOf(interstellar, { rating: 4 }));
    await store.addLog(logOf(parasite));
    currentUser = "user-2";
    await store.addLog(logOf(interstellar, { rating: 5 }));

    const logs = await store.getLogsForItem(mine.media.id);
    expect(logs.map((l) => [l.user_id, l.rating])).toEqual([
      ["user-2", 5],
      ["user-1", 4],
    ]);
    expect(await store.getLogsForItem("no-such-item")).toEqual([]);
  });

  it("saves progress from the log form", async () => {
    const log = await store.addLog(logOf(frieren, { status: "in_progress", rating: null, progress: 7 }));
    expect(log).toMatchObject({ progress: 7, progress_unit: "episode" });
  });

  it("reads older logs with no progress_unit as 'no unit'", async () => {
    await store.addLog(logOf(interstellar));
    const saved = JSON.parse(storage.getItem(MOCK_MEDIA_STORAGE_KEY)!);
    delete saved.logs[0].progress_unit; // what an older save looks like
    storage.setItem(MOCK_MEDIA_STORAGE_KEY, JSON.stringify(saved));
    const [log] = await store.getLogsForUser("user-1");
    expect(log.progress_unit).toBeNull();
  });
});

describe("demo media store: updating progress", () => {
  it("updates your own log and keeps it after a reload", async () => {
    const log = await store.addLog(logOf(frieren, { status: "in_progress", rating: null, progress: 7 }));
    const updated = await store.updateLog(log.id, { status: "in_progress", progress: 8, progressUnit: "episode" });
    expect(updated).toMatchObject({ id: log.id, progress: 8, media: { title: "Frieren" } });

    const [afterReload] = await makeStore().getLogsForUser("user-1");
    expect(afterReload.progress).toBe(8);
  });

  it("finishes the log (today, local time) at the last episode", async () => {
    const log = await store.addLog(logOf(frieren, { status: "in_progress", rating: null, progress: 27 }));
    const updated = await store.updateLog(log.id, { status: "in_progress", progress: 28, progressUnit: "episode" });
    expect(updated.status).toBe("completed");
    // The test clock says Nov 5 2026 at 12:0x UTC, the same day in every time zone near Quebec.
    expect(updated.finished_at).toBe("2026-11-05");
  });

  it("refuses to change someone else's log, or when logged out", async () => {
    const log = await store.addLog(logOf(frieren, { status: "in_progress", rating: null, progress: 1 }));
    currentUser = "user-2";
    await expect(store.updateLog(log.id, { status: "in_progress", progress: 2, progressUnit: null })).rejects.toThrow(
      "your own logs",
    );
    currentUser = null;
    await expect(store.updateLog(log.id, { status: "in_progress", progress: 2, progressUnit: null })).rejects.toThrow(
      "logged in",
    );
    currentUser = "user-1";
    expect((await store.getLogsForUser("user-1"))[0].progress).toBe(1);
  });

  it("refuses bad values and a missing log, and saves nothing", async () => {
    const log = await store.addLog(logOf(frieren, { status: "in_progress", rating: null, progress: 1 }));
    await expect(store.updateLog(log.id, { status: "in_progress", progress: 29, progressUnit: "episode" })).rejects.toThrow(
      "only has 28 episodes",
    );
    await expect(store.updateLog("nope", { status: "in_progress", progress: 2, progressUnit: null })).rejects.toThrow(
      "doesn't exist",
    );
    expect((await store.getLogsForUser("user-1"))[0].progress).toBe(1);
  });
});

// Editing a saved log (Dec 2026). Every page works its numbers out from the
// logs, so after an edit they must all agree, and the older logs must not move.
describe("demo media store: editing the rating, review and date", () => {
  const same = { status: "completed", progress: null, progressUnit: null } as const;

  it("saves the new values, keeps them after a reload, and really clears them", async () => {
    const log = await store.addLog(logOf(interstellar, { rating: 2, reviewText: "Meh", finishedAt: "2026-11-01" }));
    await store.updateLog(log.id, { ...same, rating: 4.5, reviewText: "Wow", finishedAt: "2026-10-30" });
    expect((await makeStore().getLogsForUser("user-1"))[0]).toMatchObject({ rating: 4.5, review_text: "Wow", finished_at: "2026-10-30" });

    await store.updateLog(log.id, { ...same, rating: null, reviewText: "", finishedAt: null });
    expect((await makeStore().getLogsForUser("user-1"))[0]).toMatchObject({ rating: null, review_text: null, finished_at: null });
  });

  it("moves the year recap, tier list, taste match and average along with the edit", async () => {
    const log = await store.addLog(logOf(interstellar, { rating: 5, finishedAt: "2026-01-01" }));
    await store.updateLog(log.id, { ...same, rating: 1, finishedAt: "2025-12-31" }); // it was New Year's Eve

    const logs = await store.getLogsForUser("user-1");
    expect(yearlyRecap(logs, 2026)).toMatchObject({ entries: 0, rated: 0 });
    expect(yearlyRecap(logs, 2025)).toMatchObject({ entries: 1, finished: 1, averageRating: 1 });
    expect(buildTierList(logs, "all").find((row) => row.tier === "D")?.items).toHaveLength(1);

    await store.updateLog(log.id, { ...same, rating: null });
    const cleared = await store.getLogsForUser("user-1");
    expect(averageRating(cleared)).toEqual({ average: null, count: 0 });
    expect(yearlyRecap(cleared, 2025)).toMatchObject({ entries: 1, rated: 0, averageRating: null });
    expect(buildTierList(cleared, "all").every((row) => row.items.length === 0)).toBe(true);
    expect(tasteMatch(cleared, cleared)).toEqual({ status: "not-enough", shared: 0 });
    expect(await store.listRatings()).toEqual([]);
  });

  it("changes only that log, not the earlier one of the same title", async () => {
    const earlier = await store.addLog(logOf(interstellar, { rating: 3, reviewText: "First time", finishedAt: "2026-02-01" }));
    const newest = await store.addLog(logOf(interstellar, { rating: 4, rewatch: true }));
    await store.updateLog(newest.id, { ...same, rating: 5, reviewText: "Second time", finishedAt: "2026-11-04" });
    const [first, second] = await store.getLogsForItem(newest.media_item_id);
    expect(first).toMatchObject({ id: newest.id, rating: 5, rewatch: true });
    expect(second).toEqual(earlier);
  });

  it("an old tab doesn't undo a rating, review and date saved in a newer one", async () => {
    const old = await store.addLog(logOf(interstellar, { rating: 2, reviewText: "Meh", finishedAt: "2026-11-01" }));
    await store.updateLog(old.id, { ...same, rating: 5, reviewText: "Wow", finishedAt: "2026-10-30" });
    // The old tab still shows the first version. You press Save there without touching these boxes.
    const untouched = { status: old.status, progress: null, unit: null, rating: old.rating, review: "Meh", finishedAt: "2026-11-01" };
    const saved = await store.updateLog(old.id, changedParts(old, untouched));
    expect(saved).toMatchObject({ rating: 5, review_text: "Wow", finished_at: "2026-10-30" });
  });

  it("a review written in an old tab doesn't undo a finish saved in a newer one", async () => {
    const book: MediaResult = { ...interstellar, type: "book", totalUnits: 300 };
    const old = await store.addLog(logOf(book, { status: "in_progress", rating: null, finishedAt: null, progress: 100, progressUnit: "page" }));
    const finished = await store.updateLog(old.id, { progress: 300, progressUnit: "page" });
    expect(finished).toMatchObject({ status: "completed", progress: 300 });
    expect(finished.finished_at).not.toBeNull();

    // The old tab still shows page 100, "Reading", no date. You only write a review there.
    const onlyReview = { status: old.status, progress: 100, unit: "page", rating: null, review: "Loved it", finishedAt: "" } as const;
    const saved = await store.updateLog(old.id, changedParts(old, onlyReview));
    expect(saved).toEqual({ ...finished, review_text: "Loved it" });

    // null still clears the progress; it's not the same as leaving it out.
    expect(await store.updateLog(old.id, { progress: null })).toMatchObject({ status: "completed", progress: null, progress_unit: null });
  });

  it("refuses to edit someone else's log", async () => {
    const log = await store.addLog(logOf(interstellar, { rating: 4 }));
    currentUser = "user-2";
    await expect(store.updateLog(log.id, { ...same, rating: 1 })).rejects.toThrow("your own logs");
    expect((await store.getLogsForUser("user-1"))[0].rating).toBe(4);
  });
});

describe("demo media store: deleting a log", () => {
  it("deletes your own log, keeps the others, and stays deleted after a reload", async () => {
    const first = await store.addLog(logOf(interstellar));
    await store.addLog(logOf(parasite));
    await store.deleteLog(first.id);
    const left = await makeStore().getLogsForUser("user-1");
    expect(left.map((log) => log.media.title)).toEqual(["Parasite"]);
  });

  it("removes the review's likes with it", async () => {
    const review = await store.addLog(logOf(interstellar, { reviewText: "Wow" }));
    currentUser = "user-2";
    await store.likeReview(review.id);
    currentUser = "user-1";
    await store.deleteLog(review.id);
    const saved = JSON.parse(storage.getItem(MOCK_MEDIA_STORAGE_KEY) ?? "{}");
    expect(saved.likes).toEqual([]);
  });

  it("refuses someone else's log, or when logged out, and is fine with a log that's gone", async () => {
    const log = await store.addLog(logOf(interstellar));
    currentUser = "user-2";
    await expect(store.deleteLog(log.id)).rejects.toThrow("your own logs");
    currentUser = null;
    await expect(store.deleteLog(log.id)).rejects.toThrow("logged in");
    currentUser = "user-1";
    await expect(store.deleteLog("nope")).resolves.toBeUndefined();
    expect(await store.getLogsForUser("user-1")).toHaveLength(1);
  });

  // Bug hunt 3 (Dec 2026): "deleting removes it everywhere". No bug found; this pins the rules.
  it("leaves your lists alone, drops out of the ratings, and keeps the item for others", async () => {
    const mine = await store.addLog(logOf(interstellar, { rating: 5 }));
    const list = await store.createList({ title: "Space", description: "", isPublic: true });
    await store.addToList(list.id, interstellar);
    currentUser = "user-2";
    await store.addLog(logOf(interstellar, { rating: 3 }));
    currentUser = "user-1";

    await store.deleteLog(mine.id);

    // A list is its own thing (like a playlist): the title stays in it.
    expect((await store.getList(list.id))?.items.map((i) => i.media.title)).toEqual(["Interstellar"]);
    // Your rating no longer counts anywhere (averages, "people who loved this").
    expect((await store.listRatings()).map((r) => r.user_id)).toEqual(["user-2"]);
    expect((await store.getLogsForItem(mine.media_item_id)).map((l) => l.user_id)).toEqual(["user-2"]);
  });
});

// ---------------------------------------------------------------------------
// Genres and the recommendation pool
// ---------------------------------------------------------------------------

describe("demo media store: genres and listMediaItems", () => {
  it("caches an item's genres with it", async () => {
    const log = await store.addLog(logOf({ ...interstellar, genres: ["Science Fiction", "Drama"] }));
    expect(log.media.genres).toEqual(["Science Fiction", "Drama"]);
    expect((await makeStore().getLogsForUser("user-1"))[0].media.genres).toEqual(["Science Fiction", "Drama"]);
  });

  it("gives older items an empty genre list", async () => {
    await store.addLog(logOf(interstellar));
    const saved = JSON.parse(storage.getItem(MOCK_MEDIA_STORAGE_KEY)!);
    delete saved.mediaItems[0].genres; // what an old save looks like
    storage.setItem(MOCK_MEDIA_STORAGE_KEY, JSON.stringify(saved));
    expect((await store.getLogsForUser("user-1"))[0].media.genres).toEqual([]);
  });

  it("lists every cached item, newest first, even signed out", async () => {
    await store.addLog(logOf(interstellar));
    await store.addLog(logOf(parasite));
    await store.addLog(logOf(interstellar)); // same item again: still one
    currentUser = null;
    expect((await store.listMediaItems()).map((item) => item.title)).toEqual(["Parasite", "Interstellar"]);
  });

  it("lists everyone's ratings, newest first, skipping logs without one", async () => {
    await store.addLog({ ...logOf(interstellar), rating: 4.5 });
    await store.addLog({ ...logOf(parasite), rating: null });
    await store.addLog({ ...logOf(parasite), rating: 5 });
    const ratings = await store.listRatings();
    expect(ratings.map((row) => row.rating)).toEqual([5, 4.5]);
    expect(ratings[0].user_id).toBe("user-1");
  });
});

// Bug hunt 3 (Dec 2026): demo mode keeps everything in localStorage, which
// browsers cap at about 5 MB per site. A year of heavy use (about 7,000 logs,
// measured at ~700 characters each) fills it. The browser then throws
// "QuotaExceededError: Failed to execute 'setItem' on 'Storage'...", a message
// for programmers, and the log form showed it as is.
describe("demo media store: when the browser's storage is full", () => {
  function fullStorage(name: string): KeyValueStorage {
    const inner = createMemoryStorage();
    return {
      getItem: (key) => inner.getItem(key),
      setItem: () => {
        throw new DOMException("Failed to execute 'setItem' on 'Storage': exceeded the quota.", name);
      },
    };
  }

  it("says the storage is full in plain words, and saves nothing", async () => {
    storage = fullStorage("QuotaExceededError");
    store = makeStore();
    await expect(store.addLog(logOf(interstellar))).rejects.toThrow("This browser's storage is full");
    expect(await store.getLogsForUser("user-1")).toEqual([]);
  });

  it("knows Firefox's older name for the same error", async () => {
    storage = fullStorage("NS_ERROR_DOM_QUOTA_REACHED");
    store = makeStore();
    await expect(store.addLog(logOf(interstellar))).rejects.toThrow("This browser's storage is full");
  });

  it("lets any other storage error through unchanged", async () => {
    storage = fullStorage("SecurityError");
    store = makeStore();
    await expect(store.addLog(logOf(interstellar))).rejects.toThrow("exceeded the quota");
  });
});

// Bug hunt 4 (fuzzing, Dec 2026): the demo save is read back from localStorage,
// so any part can have the wrong shape (an older version, a hand edit).
// Before: "follows": {} made every follow/feed call throw, and ONE part with the
// wrong shape ("logs": {}) threw inside load(), which then returned an EMPTY
// database: the next save wiped your lists and everything else.
describe("demo media store: saved parts with the wrong shape", () => {
  it("a broken part counts as empty, and the other parts are kept", async () => {
    await store.createList({ title: "Favorites", description: "", isPublic: true });
    const saved = JSON.parse(storage.getItem(MOCK_MEDIA_STORAGE_KEY)!);
    storage.setItem(MOCK_MEDIA_STORAGE_KEY, JSON.stringify({ ...saved, logs: {}, follows: {}, likes: 5 }));
    expect((await store.getListsForUser("user-1")).map((l) => l.title)).toEqual(["Favorites"]);
    expect(await store.getFollowing("user-1")).toEqual([]);
    expect(await store.getFeed()).toEqual([]);
    await store.addLog(logOf(interstellar));
    expect(await store.getLogsForUser("user-1")).toHaveLength(1);
  });

  it("skips entries that aren't objects (null, a number) inside a part", async () => {
    await store.addLog(logOf(interstellar));
    const saved = JSON.parse(storage.getItem(MOCK_MEDIA_STORAGE_KEY)!);
    storage.setItem(
      MOCK_MEDIA_STORAGE_KEY,
      JSON.stringify({ ...saved, logs: [null, ...saved.logs, 3], mediaItems: [null, ...saved.mediaItems], follows: [null] }),
    );
    expect((await store.getLogsForUser("user-1")).map((l) => l.media.title)).toEqual(["Interstellar"]);
    await store.follow("user-2");
    expect(await store.getFollowing("user-1")).toEqual(["user-2"]);
  });
});
