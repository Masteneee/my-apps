import { describe, expect, it } from "vitest";
import { sampleCatalog } from "../sources/catalog";
import { buildCandidatePool, mediaResultKey, type Candidate } from "./recommend";
import { genresToTags } from "./tags";
import { crossMediaPicks, friendsOnItem, otherFormats, similarTitles, synopsisStart } from "./title";
import type { LogWithMedia, MediaResult, MediaType } from "./types";

const pool = buildCandidatePool([], sampleCatalog());
const find = (type: string, title: string) => pool.find((c) => c.media.type === type && c.media.title === title)!.media;

describe("otherFormats", () => {
  it("finds the same title in other media types, one per type", () => {
    const dune = find("movie", "Dune");
    const others = otherFormats(dune, pool).map((c) => `${c.media.type}:${c.media.title}`);
    expect(others).toContain("book:Dune");
    expect(others.every((o) => !o.startsWith("movie:"))).toBe(true);
    expect(others).not.toContain("book:Dune Messiah"); // a different title
  });

  it("links an anime and its manga", () => {
    const planetes = find("anime", "Planetes");
    expect(otherFormats(planetes, pool).map((c) => c.media.type)).toEqual(["manga"]);
  });
});

describe("similarTitles", () => {
  it("only gives the same type, never the item itself, best match first", () => {
    const interstellar = find("movie", "Interstellar");
    const similar = similarTitles(interstellar, pool, 5);
    expect(similar.length).toBeGreaterThan(0);
    expect(similar.every((c) => c.media.type === "movie" && c.media.title !== "Interstellar")).toBe(true);
  });
});

describe("crossMediaPicks", () => {
  // A tiny hand-made pool, so we know exactly what should come out.
  const item = (type: MediaType, title: string, genres: string[]): MediaResult => ({
    type, source: "tmdb", sourceId: `${type}-${title}`, title, originalTitle: null,
    year: null, coverUrl: null, creators: [], totalUnits: null, overview: null, genres,
  });
  const cand = (media: MediaResult): Candidate => ({ media, mediaItemId: null, tags: genresToTags(media.genres) });
  const movie = item("movie", "Arrival", ["Science Fiction", "Mystery", "Drama"]);
  const mini = [
    cand(movie),
    cand(item("movie", "Contact", ["Science Fiction", "Mystery"])), // same type: never
    cand(item("manga", "Manga Best", ["Sci-Fi", "Mystery"])),
    cand(item("manga", "Manga Two", ["Sci-Fi", "Mystery"])),
    cand(item("manga", "Manga Three", ["Sci-Fi"])),
    cand(item("game", "Game One", ["Sci-Fi"])),
    cand(item("anime", "Anime One", ["Mystery", "Drama"])),
    cand(item("book", "Only Drama", ["Drama"])), // half a point: too weak
    cand(item("book", "Romance Book", ["Romance"])), // shares nothing
  ];
  const titles = (picks: { candidate: Candidate }[]) => picks.map((p) => p.candidate.media.title);

  it("ranks by shared genres, other types only, spread over the types first", () => {
    // Round 1: the best of each type (manga 2 pts, anime 1.5, game 1). Round 2: the next manga...
    expect(titles(crossMediaPicks(movie, mini))).toEqual(["Manga Best", "Anime One", "Game One", "Manga Two", "Manga Three"]);
  });

  it("gives a short reason from the shared genres", () => {
    expect(crossMediaPicks(movie, mini)[0].reason).toBe("Also Sci-Fi, Mystery");
  });

  it("names specific genres before broad ones like drama in the reason", () => {
    const anime = crossMediaPicks(movie, mini).find((p) => p.candidate.media.title === "Anime One");
    expect(anime?.reason).toBe("Also Mystery, Drama");
    const dramaFirst = [cand(item("game", "Drama Mystery", ["Drama", "Mystery"]))];
    expect(crossMediaPicks(movie, dramaFirst)[0].sharedTags[0]).toBe("mystery");
  });

  it("skips excluded items and the title itself", () => {
    const picks = crossMediaPicks(movie, mini, [mediaResultKey(mini[2].media)]);
    expect(titles(picks)).not.toContain("Manga Best");
    expect(titles(picks)).not.toContain("Arrival");
  });

  it("stops at the limit", () => {
    expect(titles(crossMediaPicks(movie, mini, [], 2))).toEqual(["Manga Best", "Anime One"]);
  });

  it("gives nothing for a title without genres", () => {
    expect(crossMediaPicks(item("movie", "Unknown", []), mini)).toEqual([]);
  });

  it("finds picks for a sample title, apart from the other strips (demo mode)", () => {
    const interstellar = find("movie", "Interstellar");
    const shown = [...otherFormats(interstellar, pool), ...similarTitles(interstellar, pool)].map((c) => mediaResultKey(c.media));
    const picks = crossMediaPicks(interstellar, pool, shown);
    expect(picks.length).toBeGreaterThan(0);
    expect(picks.every((p) => p.candidate.media.type !== "movie" && !shown.includes(mediaResultKey(p.candidate.media)))).toBe(true);
  });
});

describe("friendsOnItem", () => {
  const log = (id: string, user: string, rating: number | null) => ({ id, user_id: user, rating }) as unknown as LogWithMedia;

  it("keeps each friend's newest log, skips strangers, best rated first", () => {
    const logs = [log("1", "leo", null), log("2", "aiko", 4), log("3", "leo", 5), log("4", "stranger", 5), log("5", "sam", 4.5)];
    expect(friendsOnItem(logs, ["leo", "aiko", "sam"]).map((l) => l.id)).toEqual(["5", "2", "1"]);
  });
});

describe("synopsisStart", () => {
  it("cuts long text at a word and adds …", () => {
    expect(synopsisStart("A  short\n text")).toBe("A short text");
    const cut = synopsisStart("The adventure is over but life goes on for an elf mage just beginning to learn what living is all about.", 40);
    expect(cut).toBe("The adventure is over but life goes on…");
    expect(synopsisStart(null)).toBeNull();
    expect(synopsisStart("   ")).toBeNull();
  });
});
