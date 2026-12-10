import { describe, expect, it } from "vitest";
import aniListSample from "./samples/anilist-search.json";
import { aniListCanBrowse, browseAniList, buildAniListBrowseRequest, convertAniListBrowse } from "./anilist-browse";

describe("AniList browse", () => {
  it("splits our tags into AniList genres and tags, as variables", () => {
    const { init } = buildAniListBrowseRequest("anime", ["mecha", "space"]);
    const body = JSON.parse(init.body as string);
    expect(body.variables).toEqual({ genres: ["Mecha"], tags: ["Space"], perPage: 30 });
    expect(body.query).toContain("type: ANIME");
    expect(body.query).toContain("sort: POPULARITY_DESC");
    // No tag of one kind = null (no filter), never [] (which would match nothing).
    expect(JSON.parse(buildAniListBrowseRequest("manga", ["fantasy"]).init.body as string).variables.tags).toBeNull();
  });

  it("only browses when AniList understands every picked tag", () => {
    expect(aniListCanBrowse(["sci-fi", "school"])).toBe(true);
    expect(aniListCanBrowse(["rock"])).toBe(false);
    expect(aniListCanBrowse([])).toBe(false);
  });

  it("converts a Page answer like search does", () => {
    const media = (aniListSample as { data: { anime: { media: unknown[] } } }).data.anime.media;
    const results = convertAniListBrowse("anime", { data: { Page: { media } } });
    expect(results.length).toBe(media.length);
    expect(results.every((r) => r.type === "anime")).toBe(true);
  });

  it("answers [] instead of failing when AniList can't be reached", async () => {
    const offline = (() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    await expect(browseAniList("anime", ["mecha"], offline)).resolves.toEqual([]);
  });
});
