import { describe, expect, it } from "vitest";
import { sampleCatalog } from "../sources/catalog";
import {
  EXPLORE_MIN_ITEMS,
  exploreRows,
  FRIEND_WEIGHT,
  HOME_TYPES,
  STARTER_REASON,
  bestTasteMatch,
  friendActivity,
  friendFans,
  friendScore,
  friendsReason,
  homeRows,
  keepGoing,
  scoreHomePick,
  shortName,
  tasteReason,
} from "./home";
import { buildCandidatePool, favoritesFrom } from "./recommend";
import type { LogStatus, LogWithMedia, MediaItem, MediaResult, MediaType, SocialLog } from "./types";

// ---- small builders, so each test only says what matters ----

const SOURCE_OF: Record<MediaType, MediaItem["source"]> = {
  movie: "tmdb",
  series: "tmdb",
  anime: "anilist",
  manga: "anilist",
  book: "openlibrary",
  game: "igdb",
  album: "musicbrainz",
};

function item(title: string, type: MediaType, genres: string[]): MediaItem {
  return {
    id: `db-${type}-${title}`,
    type,
    source: SOURCE_OF[type],
    source_id: title,
    title,
    year: 2020,
    cover_url: null,
    creators: [],
    total_units: null,
    genres,
    cached_at: "2026-11-01T12:00:00.000Z",
  };
}

function result(media: MediaItem): MediaResult {
  return {
    type: media.type,
    source: media.source,
    sourceId: media.source_id,
    title: media.title,
    originalTitle: null,
    year: media.year,
    coverUrl: null,
    creators: [],
    totalUnits: null,
    overview: null,
    genres: media.genres,
  };
}

let count = 0;
function myLog(media: MediaItem, rating: number | null, status: LogStatus = "completed"): LogWithMedia {
  count += 1;
  return {
    id: `log-${count}`,
    user_id: "me",
    media_item_id: media.id,
    status,
    rating,
    progress: null,
    progress_unit: null,
    review_text: null,
    started_at: null,
    finished_at: null,
    rewatch: false,
    created_at: `2026-11-${String(30 - (count % 28)).padStart(2, "0")}T12:00:00.000Z`,
    media,
  };
}

function friendLog(who: string, media: MediaItem, rating: number | null, status: LogStatus = "completed"): SocialLog {
  return {
    ...myLog(media, rating, status),
    user_id: who,
    author: { id: who, username: who, display_name: `${who[0].toUpperCase()}${who.slice(1)} (demo)`, avatar_url: null },
    likeCount: 0,
    likedByMe: false,
  };
}

const interstellar = item("Interstellar", "movie", ["Adventure", "Drama", "Science Fiction"]);
const arrival = item("Arrival", "movie", ["Drama", "Science Fiction", "Mystery"]);
const comedy = item("Some Comedy", "movie", ["Comedy"]);
const bebop = item("Cowboy Bebop", "anime", ["Action", "Sci-Fi", "Space"]);
const frieren = item("Frieren", "anime", ["Fantasy", "Iyashikei"]);
const hades = item("Hades", "game", ["Action", "Fantasy"]);

describe("friendActivity", () => {
  it("skips 'want to watch', keeps the newest log per person and item, and stops at the limit", () => {
    const feed = [
      friendLog("aiko", frieren, 5),
      friendLog("leo", bebop, null, "planned"),
      friendLog("aiko", frieren, 4), // older log of the same thing by aiko
      friendLog("leo", frieren, 4), // same item, other person: kept
      friendLog("leo", hades, 3, "in_progress"),
    ];
    const strip = friendActivity(feed);
    expect(strip.map((l) => `${l.user_id}:${l.media.title}:${l.rating}`)).toEqual([
      "aiko:Frieren:5",
      "leo:Frieren:4",
      "leo:Hades:3",
    ]);
    expect(friendActivity(feed, 2)).toHaveLength(2);
  });
});

describe("keepGoing", () => {
  it("shows what you're in the middle of, judged by your newest log of each title", () => {
    const logs = [
      myLog(frieren, 5), // finished now...
      myLog(hades, null, "in_progress"),
      myLog(frieren, null, "in_progress"), // ...so this older log doesn't count
      myLog(arrival, null, "paused"),
      myLog(bebop, null, "in_progress"),
    ];
    expect(keepGoing(logs).map((l) => l.media.title)).toEqual(["Hades", "Cowboy Bebop"]);
    expect(keepGoing(logs, 1)).toHaveLength(1);
  });
});

describe("shortName", () => {
  it("keeps the first word of the display name", () => {
    expect(shortName({ username: "demo_aiko", display_name: "Aiko (demo)" })).toBe("Aiko");
    expect(shortName({ username: "leo", display_name: null })).toBe("@leo");
  });
});

describe("friendFans / friendScore / friendsReason", () => {
  it("counts each friend's NEWEST rating only, 4★ or more, best first", () => {
    const feed = [
      friendLog("leo", bebop, 3), // Leo's newest: 3★, so he no longer counts
      friendLog("aiko", bebop, 4.5),
      friendLog("sam", bebop, 5),
      friendLog("leo", bebop, 5), // older
    ];
    const fans = friendFans(feed).get("anime:anilist:Cowboy Bebop");
    expect(fans).toEqual([
      { name: "Sam", rating: 5 },
      { name: "Aiko", rating: 4.5 },
    ]);
  });

  it("scores (rating − 3) × 2 per friend", () => {
    expect(friendScore([{ name: "A", rating: 5 }])).toBe(2 * FRIEND_WEIGHT);
    expect(friendScore([{ name: "A", rating: 4 }, { name: "B", rating: 4.5 }])).toBe(2.5 * FRIEND_WEIGHT);
    expect(friendScore([])).toBe(0);
  });

  it("names one, two, or many friends", () => {
    expect(friendsReason([{ name: "Aiko", rating: 5 }])).toBe("Aiko rated it 5★");
    expect(friendsReason([{ name: "Aiko", rating: 5 }, { name: "Leo", rating: 4.5 }])).toBe("Aiko 5★ · Leo 4.5★");
    expect(friendsReason([{ name: "A", rating: 5 }, { name: "B", rating: 4 }, { name: "C", rating: 4 }])).toBe(
      "A and 2 friends loved it",
    );
  });
});

describe("bestTasteMatch", () => {
  const favorites = favoritesFrom([myLog(interstellar, 5)]);
  const [arrivalCandidate] = buildCandidatePool([], [result(arrival)]);

  it("works within the SAME type too (a movie can recommend a movie here)", () => {
    const match = bestTasteMatch(arrivalCandidate, favorites);
    // Shares Drama (0.5, broad) + Sci-Fi (1) = 1.5 points, × (5 − 3) = 3
    expect(match?.because.title).toBe("Interstellar");
    expect(match?.score).toBe(3);
    expect(tasteReason(match!.because, match!.sharedTags)).toBe("Like Interstellar: Sci-Fi, Drama");
  });

  it("never matches an item with itself", () => {
    const [self] = buildCandidatePool([], [result(interstellar)]);
    expect(bestTasteMatch(self, favorites)).toBeNull();
  });
});

describe("scoreHomePick", () => {
  const favorites = favoritesFrom([myLog(interstellar, 5)]);
  const [bebopCandidate] = buildCandidatePool([], [result(bebop)]);
  const [comedyCandidate] = buildCandidatePool([], [result(comedy)]);

  it("adds taste and friends, and explains with the bigger part", () => {
    // Taste: Sci-Fi (1) × 2 = 2. Friends: one 5★ = 4. Friends win the reason.
    const pick = scoreHomePick(bebopCandidate, favorites, [{ name: "Aiko", rating: 5 }]);
    expect(pick?.score).toBe(6);
    expect(pick?.kind).toBe("friends");
    expect(pick?.reason).toBe("Aiko rated it 5★");
  });

  it("uses your taste when no friend loved it", () => {
    const pick = scoreHomePick(bebopCandidate, favorites, []);
    expect(pick?.kind).toBe("taste");
    expect(pick?.reason).toBe("Like Interstellar: Sci-Fi");
  });

  it("returns null when nothing gives a point", () => {
    expect(scoreHomePick(comedyCandidate, favorites, [])).toBeNull();
  });
});

describe("homeRows", () => {
  it("gives one row per type in order, leaves out what you logged, ranks, then fills with starters", () => {
    const rows = homeRows(
      {
        myLogs: [myLog(interstellar, 5)],
        feed: [friendLog("aiko", frieren, 5)],
        dbItems: [],
        catalog: [result(interstellar), result(arrival), result(comedy), result(bebop), result(hades)],
      },
      8,
    );
    expect(rows.map((row) => row.type)).toEqual(HOME_TYPES);

    const movies = rows.find((row) => row.type === "movie")!.picks;
    // Interstellar is logged, so it's gone. Arrival scored, Some Comedy is a starter.
    expect(movies.map((p) => [p.candidate.media.title, p.kind])).toEqual([
      ["Arrival", "taste"],
      ["Some Comedy", "starter"],
    ]);
    expect(movies[1].reason).toBe(STARTER_REASON);

    // Frieren is only in Aiko's log (not in the catalog) and still shows up, first.
    const anime = rows.find((row) => row.type === "anime")!.picks;
    expect(anime.map((p) => p.candidate.media.title)).toEqual(["Frieren", "Cowboy Bebop"]);
    expect(anime[0].reason).toBe("Aiko rated it 5★");
  });

  it("is never empty for a brand new account with the saved samples", () => {
    const rows = homeRows({ myLogs: [], feed: [], dbItems: [], catalog: sampleCatalog() }, 4);
    for (const row of rows) {
      expect(row.picks.length).toBe(4);
      expect(row.picks.every((p) => p.kind === "starter")).toBe(true);
    }
  });
});

describe("exploreRows", () => {
  it("puts the genres of your favorites first, mixes types, and skips thin genres", () => {
    // The same Interstellar as in the samples (TMDB id 157336), so "you logged it" applies.
    const logged = { ...interstellar, source_id: "157336" };
    const rows = exploreRows({ myLogs: [myLog(logged, 5)], feed: [], dbItems: [], catalog: sampleCatalog() });
    // Interstellar's genres: Sci-Fi (and Adventure, Drama). Sci-Fi is specific, so it comes before the broad ones.
    expect(rows[0].tag).toBe("sci-fi");
    expect(rows[0].liked).toBe(true);
    expect(new Set(rows[0].picks.map((p) => p.candidate.media.type)).size).toBeGreaterThan(2);
    expect(rows[0].picks.some((p) => p.candidate.media.title === "Interstellar" && p.candidate.media.type === "movie")).toBe(false);
    expect(rows.every((row) => row.picks.length >= EXPLORE_MIN_ITEMS)).toBe(true);
    // Every genre once.
    expect(new Set(rows.map((r) => r.tag)).size).toBe(rows.length);
  });

  it("moves items already shown above to the end of a row", () => {
    const input = { myLogs: [], feed: [], dbItems: [], catalog: sampleCatalog() };
    const first = exploreRows(input)[0];
    const shown = new Set([`${first.picks[0].candidate.media.type}:${first.picks[0].candidate.media.source}:${first.picks[0].candidate.media.sourceId}`]);
    const again = exploreRows(input, shown).find((row) => row.tag === first.tag)!;
    expect(again.picks[0].candidate).not.toBe(first.picks[0].candidate);
  });
});
