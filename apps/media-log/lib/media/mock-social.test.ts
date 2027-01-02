// Tests for the social methods of the demo store: follows, feed, review
// likes and lists. (mock.test.ts covers the logs.)
import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryStorage, type KeyValueStorage } from "../auth/mock";
import { createMockMediaStore, MOCK_MEDIA_STORAGE_KEY } from "./mock";
import type { MediaResult, MediaStore, NewLogInput, PublicProfile } from "./types";

function movie(sourceId: string, title: string): MediaResult {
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
const interstellar = movie("157336", "Interstellar");
const parasite = movie("496243", "Parasite");
const arrival = movie("329865", "Arrival");

function logOf(media: MediaResult, extra: Partial<NewLogInput> = {}): NewLogInput {
  return { media, status: "completed", rating: 4, reviewText: "", finishedAt: null, rewatch: false, ...extra };
}

// Three known people. "ghost" has no profile.
const PROFILES: Record<string, PublicProfile & { is_private?: boolean }> = {
  ana: { id: "ana", username: "ana", display_name: "Ana", avatar_url: null },
  ben: { id: "ben", username: "ben", display_name: null, avatar_url: null },
  me: { id: "me", username: "me", display_name: null, avatar_url: null },
};

let storage: KeyValueStorage;
let currentUser: string | null;
let clock: number;
let store: MediaStore;

beforeEach(() => {
  storage = createMemoryStorage();
  currentUser = "me";
  clock = 0;
  let n = 0;
  store = createMockMediaStore({
    storage,
    getCurrentUserId: async () => currentUser,
    makeId: () => `id-${++n}`,
    now: () => new Date(Date.UTC(2026, 10, 5, 12, clock++)),
    getProfile: async (id) => PROFILES[id] ?? null,
  });
});

/** Log something as `user`, then switch back to "me". */
async function logAs(user: string, input: NewLogInput) {
  currentUser = user;
  const log = await store.addLog(input);
  currentUser = "me";
  return log;
}

describe("demo store: editing a review", () => {
  it("shows the new text to everyone, and a cleared review is gone from the page", async () => {
    const same = { status: "completed", progress: null, progressUnit: null } as const;
    const log = await store.addLog(logOf(interstellar, { reviewText: "Meh" }));
    await store.updateLog(log.id, { ...same, rating: 5, reviewText: "Wow" });
    currentUser = "ben";
    expect(await store.getReviewsForItem(log.media_item_id)).toMatchObject([{ review_text: "Wow", rating: 5 }]);

    currentUser = "me";
    await store.updateLog(log.id, { ...same, reviewText: "" });
    expect(await store.getReviewsForItem(log.media_item_id)).toEqual([]);
  });
});

describe("demo store: follows", () => {
  it("follows and unfollows", async () => {
    await store.follow("ana");
    await store.follow("ana"); // twice changes nothing
    expect(await store.getFollowing("me")).toEqual(["ana"]);
    expect(await store.getFollowers("ana")).toEqual(["me"]);

    await store.unfollow("ana");
    expect(await store.getFollowing("me")).toEqual([]);
    expect(await store.getFollowers("ana")).toEqual([]);
  });

  it("refuses to follow yourself, someone who doesn't exist, or when signed out", async () => {
    await expect(store.follow("me")).rejects.toThrow("yourself");
    await expect(store.follow("ghost")).rejects.toThrow("doesn't exist");
    currentUser = null;
    await expect(store.follow("ana")).rejects.toThrow("logged in");
  });
});

describe("demo store: feed", () => {
  it("shows what the people I follow logged, newest first, with authors", async () => {
    await logAs("ana", logOf(interstellar));
    await logAs("ben", logOf(parasite));
    await store.addLog(logOf(arrival)); // my own: not in my feed
    await logAs("ana", logOf(arrival, { reviewText: "Wow" }));

    expect(await store.getFeed()).toEqual([]); // following nobody yet

    await store.follow("ana");
    const feed = await store.getFeed();
    expect(feed.map((entry) => [entry.author.username, entry.media.title])).toEqual([
      ["ana", "Arrival"],
      ["ana", "Interstellar"],
    ]);

    await store.follow("ben");
    expect((await store.getFeed()).map((entry) => entry.media.title)).toEqual(["Arrival", "Parasite", "Interstellar"]);
  });

  it("is empty when signed out", async () => {
    currentUser = null;
    expect(await store.getFeed()).toEqual([]);
  });
});

describe("demo store: review likes", () => {
  it("likes and unlikes someone's review, and the counts follow", async () => {
    const review = await logAs("ana", logOf(interstellar, { reviewText: "Great" }));
    await store.likeReview(review.id);
    await store.likeReview(review.id); // twice = still one like
    currentUser = "ben";
    await store.likeReview(review.id);
    currentUser = "me";

    let [shown] = await store.getReviewsForItem(review.media_item_id);
    expect(shown).toMatchObject({ id: review.id, likeCount: 2, likedByMe: true, author: { username: "ana" } });

    await store.unlikeReview(review.id);
    [shown] = await store.getReviewsForItem(review.media_item_id);
    expect(shown).toMatchObject({ likeCount: 1, likedByMe: false });
  });

  it("refuses your own review and logs without a review", async () => {
    const mine = await store.addLog(logOf(interstellar, { reviewText: "Mine" }));
    await expect(store.likeReview(mine.id)).rejects.toThrow("your own");
    const noReview = await logAs("ana", logOf(parasite));
    await expect(store.likeReview(noReview.id)).rejects.toThrow("no review");
    await expect(store.likeReview("nope")).rejects.toThrow("doesn't exist");
  });

  it("only lists logs with a review on the item page", async () => {
    const withReview = await logAs("ana", logOf(interstellar, { reviewText: "Great" }));
    await logAs("ben", logOf(interstellar)); // stars only
    const reviews = await store.getReviewsForItem(withReview.media_item_id);
    expect(reviews.map((r) => r.id)).toEqual([withReview.id]);
  });

  it("shows likes in the feed too", async () => {
    const review = await logAs("ana", logOf(interstellar, { reviewText: "Great" }));
    await store.follow("ana");
    await store.likeReview(review.id);
    expect((await store.getFeed())[0]).toMatchObject({ likeCount: 1, likedByMe: true });
  });
});

describe("demo store: lists", () => {
  it("creates a list and adds items at the end", async () => {
    const list = await store.createList({ title: " Best sci-fi ", description: "", isPublic: true });
    expect(list).toMatchObject({ user_id: "me", title: "Best sci-fi", description: null, is_public: true });

    await store.addToList(list.id, interstellar);
    const full = await store.addToList(list.id, arrival);
    expect(full.items.map((i) => [i.media.title, i.position])).toEqual([
      ["Interstellar", 0],
      ["Arrival", 1],
    ]);
    expect(full.author.username).toBe("me");
    await expect(store.addToList(list.id, arrival)).rejects.toThrow("already in this list");
  });

  it("reuses the cached item when it was already logged", async () => {
    const logged = await store.addLog(logOf(interstellar));
    const list = await store.createList({ title: "Faves", description: "", isPublic: true });
    const full = await store.addToList(list.id, interstellar);
    expect(full.items[0].media_item_id).toBe(logged.media_item_id);
  });

  it("refuses a list without a title", async () => {
    await expect(store.createList({ title: "  ", description: "", isPublic: true })).rejects.toThrow("title");
  });

  it("reorders, removes and deletes", async () => {
    const list = await store.createList({ title: "Order", description: "", isPublic: true });
    await store.addToList(list.id, interstellar);
    await store.addToList(list.id, parasite);
    const three = await store.addToList(list.id, arrival);
    const [a, b, c] = three.items.map((i) => i.media_item_id);

    const reordered = await store.reorderList(list.id, [c, a, b]);
    expect(reordered.items.map((i) => i.media.title)).toEqual(["Arrival", "Interstellar", "Parasite"]);
    // Missing an item = refused, nothing changes.
    await expect(store.reorderList(list.id, [a, b])).rejects.toThrow("changed somewhere else");

    const removed = await store.removeFromList(list.id, a);
    expect(removed.items.map((i) => i.media.title)).toEqual(["Arrival", "Parasite"]);

    await store.deleteList(list.id);
    expect(await store.getList(list.id)).toBeNull();
    // Its items went too ("on delete cascade").
    const saved = JSON.parse(storage.getItem(MOCK_MEDIA_STORAGE_KEY)!);
    expect(saved.listItems).toEqual([]);
  });

  it("lets only the owner change a list", async () => {
    currentUser = "ana";
    const list = await store.createList({ title: "Ana's", description: "", isPublic: true });
    currentUser = "me";
    await expect(store.addToList(list.id, interstellar)).rejects.toThrow("your own lists");
    await expect(store.reorderList(list.id, [])).rejects.toThrow("your own lists");
    await expect(store.deleteList(list.id)).rejects.toThrow("your own lists");
    await expect(store.deleteList("nope")).rejects.toThrow("doesn't exist");
  });

  it("hides private lists from everyone but the owner", async () => {
    currentUser = "ana";
    const open = await store.createList({ title: "Open", description: "", isPublic: true });
    const secret = await store.createList({ title: "Secret", description: "", isPublic: false });

    expect((await store.getListsForUser("ana")).map((l) => l.title)).toEqual(["Secret", "Open"]); // owner: both, newest first
    currentUser = "me";
    expect((await store.getListsForUser("ana")).map((l) => l.title)).toEqual(["Open"]);
    expect(await store.getList(secret.id)).toBeNull();
    expect((await store.getList(open.id))?.title).toBe("Open");
    currentUser = null; // signed out visitors see public lists too
    expect((await store.getList(open.id))?.title).toBe("Open");
  });
});

describe("demo store: older saves", () => {
  it("loads an older save with no follows, likes or lists yet", async () => {
    storage.setItem(MOCK_MEDIA_STORAGE_KEY, JSON.stringify({ mediaItems: [], logs: [] }));
    expect(await store.getFollowing("me")).toEqual([]);
    expect(await store.getListsForUser("me")).toEqual([]);
    await store.follow("ana");
    expect(await store.getFollowing("me")).toEqual(["ana"]);
  });
});

describe("demo store: a private profile", () => {
  it("hides everything from others, and nothing from its owner", async () => {
    await logAs("ben", logOf(interstellar, { reviewText: "Mine" }));
    currentUser = "ben";
    const list = await store.createList({ title: "Mine too", description: "", isPublic: true });
    currentUser = "me";
    await store.follow("ben");
    const media = (await store.getMediaItem({ type: "movie", source: "tmdb", sourceId: interstellar.sourceId }))!;
    const everything = async () => [
      await store.getLogsForUser("ben"),
      await store.getLogsForItem(media.id),
      await store.getReviewsForItem(media.id),
      await store.getListsForUser("ben"),
      await store.listRatings(),
    ];
    for (const part of await everything()) expect(part).toHaveLength(1);
    expect(await store.getFeed()).toHaveLength(1);

    PROFILES.ben.is_private = true;
    try {
      for (const part of await everything()) expect(part).toEqual([]);
      expect(await store.getFeed()).toEqual([]);
      expect(await store.getList(list.id)).toBeNull();
      currentUser = "ben";
      for (const part of await everything()) expect(part).toHaveLength(1);
    } finally {
      PROFILES.ben.is_private = false;
    }
  });
});

describe("demo store: many logs at once", () => {
  it("saves the good ones, says why for the bad one, and keeps their own dates", async () => {
    const answers = await store.addLogs([
      logOf(interstellar, { loggedAt: "2024-01-05T12:00:00.000Z" }),
      logOf(parasite, { rating: 9 }),
      logOf(arrival, { loggedAt: "2999-01-01T00:00:00.000Z" }),
    ]);
    expect(answers).toEqual([null, expect.any(String), null]);
    const logs = await store.getLogsForUser("me");
    expect(logs.map((log) => [log.media.title, log.created_at.slice(0, 4)])).toEqual([
      ["Arrival", "2026"], // a date in the future isn't believed
      ["Interstellar", "2024"],
    ]);
  });

  it("gives the reason for each one when the browser is full", async () => {
    storage.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    const answers = await store.addLogs([logOf(interstellar), logOf(parasite)]);
    expect(answers).toEqual([expect.any(String), expect.any(String)]);
  });
});
