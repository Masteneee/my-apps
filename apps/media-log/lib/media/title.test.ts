import { describe, expect, it } from "vitest";
import { sampleCatalog } from "../sources/catalog";
import { buildCandidatePool } from "./recommend";
import { friendsOnItem, otherFormats, similarTitles, synopsisStart } from "./title";
import type { LogWithMedia } from "./types";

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
