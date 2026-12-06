import { describe, expect, it } from "vitest";
import { homeRows, scoreHomePick, starterPicks, STARTER_REASON } from "./home";
import { buildCandidatePool, mediaItemKey, type Candidate } from "./recommend";
import {
  bayesAverage,
  buildExtraSignals,
  communityPoints,
  communityStats,
  creatorMatch,
  dislikePenalty,
  dislikedItems,
  fansAlsoLoved,
  lovedItems,
  type RatingRow,
} from "./signals";
import { genresToTags } from "./tags";
import type { LogWithMedia, MediaItem, MediaType } from "./types";
import { mediaItemToResult } from "./validation";

const SOURCE: Record<MediaType, MediaItem["source"]> = {
  movie: "tmdb",
  series: "tmdb",
  anime: "anilist",
  manga: "anilist",
  book: "openlibrary",
  game: "igdb",
  album: "musicbrainz",
};

function item(title: string, type: MediaType, genres: string[], creators: string[] = []): MediaItem {
  return {
    id: `id-${title}`,
    type,
    source: SOURCE[type],
    source_id: title,
    title,
    year: 2020,
    cover_url: null,
    creators,
    total_units: null,
    genres,
    cached_at: "2026-11-01T12:00:00.000Z",
  };
}

const candidate = (media: MediaItem): Candidate => ({
  media: mediaItemToResult(media),
  mediaItemId: media.id,
  tags: genresToTags(media.genres),
});

let n = 0;
function log(media: MediaItem, rating: number | null): LogWithMedia {
  n += 1;
  return {
    id: `log-${n}`,
    user_id: "me",
    media_item_id: media.id,
    status: "completed",
    rating,
    progress: null,
    progress_unit: null,
    review_text: null,
    started_at: null,
    finished_at: null,
    rewatch: false,
    created_at: "2026-11-20T12:00:00.000Z",
    updated_at: "2026-11-20T12:00:00.000Z",
    media,
  } as LogWithMedia;
}

const rate = (user: string, media: MediaItem, rating: number): RatingRow => ({
  user_id: user,
  media_item_id: media.id,
  rating,
});

const martianBook = item("The Martian", "book", ["Science Fiction"], ["andy weir "]);
const hailMary = item("Project Hail Mary", "book", ["Science Fiction", "Space"], ["Andy Weir"]);
const arrival = item("Arrival", "movie", ["Science Fiction", "Mystery"]);
const bebop = item("Cowboy Bebop", "anime", ["Sci-Fi", "Action"]);
const frieren = item("Frieren", "anime", ["Fantasy", "Adventure"]);
const horror = item("Hated Horror", "movie", ["Horror", "Drama"], ["Scary Studio"]);
const horror2 = item("Another Horror", "movie", ["Horror", "Drama"]);
const sameStudio = item("Studio Comedy", "movie", ["Comedy"], ["Scary Studio"]);
const ALL = [martianBook, hailMary, arrival, bebop, frieren, horror, horror2, sameStudio];

describe("communityStats / bayesAverage", () => {
  it("keeps each person's NEWEST rating and counts who loved it", () => {
    const stats = communityStats(
      [rate("a", arrival, 5), rate("b", arrival, 3), rate("a", arrival, 1) /* older: ignored */],
      ALL,
    );
    const stat = stats.get(mediaItemKey(arrival))!;
    expect(stat.count).toBe(2);
    expect(stat.average).toBe(4);
    expect([...stat.lovers]).toEqual(["a"]);
  });

  it("pulls small samples toward 3 stars", () => {
    expect(bayesAverage({ count: 1, average: 5 })).toBe(3.5);
    expect(bayesAverage({ count: 10, average: 4.6 })).toBeCloseTo(4.23, 2);
    // Many good ratings beat one perfect rating.
    expect(bayesAverage({ count: 10, average: 4.6 })).toBeGreaterThan(bayesAverage({ count: 1, average: 5 }));
  });

  it("needs at least 2 ratings, and never goes below 0", () => {
    const one = communityStats([rate("a", arrival, 5)], ALL).get(mediaItemKey(arrival));
    expect(communityPoints(one)).toBe(0);
    const bad = communityStats([rate("a", arrival, 1), rate("b", arrival, 2)], ALL).get(mediaItemKey(arrival));
    expect(communityPoints(bad)).toBe(0);
    expect(communityPoints(undefined)).toBe(0);
  });
});

describe("creatorMatch", () => {
  it("finds a favorite with the same creator, ignoring case and spaces", () => {
    const loved = lovedItems([log(martianBook, 5)]);
    const match = creatorMatch(candidate(hailMary), loved);
    expect(match?.because.title).toBe("The Martian");
    expect(match?.score).toBe(4); // 2 × (5 − 3)
    expect(creatorMatch(candidate(arrival), loved)).toBeNull();
  });

  it("never matches an item with itself", () => {
    expect(creatorMatch(candidate(martianBook), lovedItems([log(martianBook, 5)]))).toBeNull();
  });
});

describe("fansAlsoLoved", () => {
  it("counts people who loved one of your favorites AND this item, never you", () => {
    const stats = communityStats(
      [
        rate("aiko", arrival, 5),
        rate("aiko", bebop, 4.5),
        rate("leo", arrival, 4),
        rate("leo", bebop, 5),
        rate("sam", bebop, 5), // didn't rate Arrival: not a "fan like you"
        rate("me", arrival, 5),
        rate("me", bebop, 5),
      ],
      ALL,
    );
    const loved = lovedItems([log(arrival, 5)]);
    const match = fansAlsoLoved(mediaItemKey(bebop), loved, stats, "me");
    expect(match?.people).toBe(2);
    expect(match?.because.title).toBe("Arrival");
    expect(match?.score).toBe(3); // 1.5 × 2 people
    expect(fansAlsoLoved(mediaItemKey(frieren), loved, stats, "me")).toBeNull();
  });
});

describe("dislikePenalty", () => {
  const disliked = dislikedItems([log(horror, 1), log(arrival, 4)]);

  it("only uses things you rated 2 stars or less", () => {
    expect(disliked.map((d) => d.title)).toEqual(["Hated Horror"]);
  });

  it("counts specific genres and the creator, not broad genres", () => {
    // Shares Horror (specific) and Drama (broad, ignored): 1 × (3 − 1) × 0.5.
    expect(dislikePenalty(candidate(horror2), disliked)).toBe(1);
    // Same studio: 2 × (3 − 1).
    expect(dislikePenalty(candidate(sameStudio), disliked)).toBe(4);
    expect(dislikePenalty(candidate(frieren), disliked)).toBe(0);
  });
});

describe("scoreHomePick with every signal", () => {
  const myLogs = [log(martianBook, 5), log(arrival, 5), log(horror, 1)];

  it("explains a pick with its biggest part", () => {
    const extra = buildExtraSignals("me", myLogs, [], ALL);
    // Hail Mary: same author (4 points) beats sharing Sci-Fi with a 5★ (2 points).
    const pick = scoreHomePick(candidate(hailMary), [], [], extra);
    expect(pick?.kind).toBe("creator");
    expect(pick?.reason).toBe("By Andy Weir, like The Martian");
  });

  it("explains with 'everyone' when only the community knows it", () => {
    const ratings = ["a", "b", "c", "d", "e"].map((user) => rate(user, frieren, 5));
    const pick = scoreHomePick(candidate(frieren), [], [], buildExtraSignals("me", myLogs, ratings, ALL));
    expect(pick?.kind).toBe("popular");
    expect(pick?.reason).toBe("Rated 5★ by 5 people");
  });

  it("drops a pick that looks like something you hated", () => {
    const extra = buildExtraSignals("me", myLogs, [], ALL);
    expect(scoreHomePick(candidate(sameStudio), [], [], extra)).toBeNull();
  });

  it("puts filler that looks like a dislike last", () => {
    const extra = buildExtraSignals("me", myLogs, [], ALL);
    const picks = starterPicks([candidate(horror2), candidate(frieren)], extra);
    expect(picks.map((p) => p.candidate.media.title)).toEqual(["Frieren", "Another Horror"]);
    expect(picks[0].reason).toBe(STARTER_REASON);
  });
});

describe("homeRows with ratings", () => {
  it("lets fans of your favorites push a title up its row", () => {
    const ratings = [rate("aiko", arrival, 5), rate("aiko", frieren, 5), rate("leo", arrival, 4), rate("leo", frieren, 4)];
    const rows = homeRows({
      myLogs: [log(arrival, 5)],
      feed: [],
      dbItems: [bebop, frieren],
      catalog: [],
      me: "me",
      ratings,
    });
    // Frieren shares no genre with Arrival, Bebop does (Sci-Fi: 2 points), but 2 fans (3 points) win.
    const anime = rows.find((row) => row.type === "anime")!;
    expect(anime.picks.map((p) => [p.candidate.media.title, p.kind])).toEqual([
      ["Frieren", "fans"],
      ["Cowboy Bebop", "taste"],
    ]);
    expect(anime.picks[0].reason).toBe("2 fans of Arrival loved it too");
  });

  it("works the same as before without ratings", () => {
    const pool = buildCandidatePool([bebop, frieren], []);
    expect(pool).toHaveLength(2);
    const rows = homeRows({ myLogs: [log(arrival, 5)], feed: [], dbItems: [bebop, frieren], catalog: [] });
    expect(rows.find((row) => row.type === "anime")!.picks.map((p) => p.kind)).toEqual(["taste", "starter"]);
  });
});
