import { describe, expect, it } from "vitest";
import { convertMusicBrainzDetails, mainRelease, trackLength, tracklist, type MusicBrainzRelease } from "./details";
import {
  buildMusicBrainzRequest,
  convertMusicBrainzResponse,
  createMusicBrainzSampleSource,
  escapeLucene,
  musicBrainzGenres,
  musicBrainzHeaders,
} from "./musicbrainz";
import { genresToTags } from "../media/tags";
import { otherFormats, storyTitle } from "../media/title";
import { buildCandidatePool } from "../media/recommend";
import { sampleCatalog } from "./catalog";

// HAND-SHAPED answers in MusicBrainz's format (the build had no internet).
const ID = "b1392450-e666-3926-a536-22c65f834433";
const GROUP = {
  id: ID,
  title: "OK Computer",
  "primary-type": "Album",
  "secondary-types": [],
  "first-release-date": "1997-05-21",
  "artist-credit": [{ name: "Radiohead", artist: { id: "a74b1b7f-71a5-4011-9441-d0b5e4122711", name: "Radiohead" } }],
  tags: [
    { name: "art rock", count: 15 },
    { name: "alternative rock", count: 22 },
    { name: "british", count: 9 }, // not a genre we know: dropped
  ],
};

describe("convertMusicBrainzResponse", () => {
  it("turns release groups into albums with a Cover Art Archive cover", () => {
    const [album] = convertMusicBrainzResponse({ count: 1, offset: 0, "release-groups": [GROUP, { id: "nope", title: "Bad id" }] });
    expect(album).toEqual({
      type: "album",
      source: "musicbrainz",
      sourceId: ID,
      title: "OK Computer",
      originalTitle: null,
      year: 1997,
      coverUrl: `https://coverartarchive.org/release-group/${ID}/front-250`,
      creators: ["Radiohead"],
      totalUnits: null,
      overview: null,
      genres: ["alternative rock", "art rock"], // most voted first
    });
    expect(convertMusicBrainzResponse({ nothing: true })).toEqual([]);
  });

  it("counts a soundtrack's type as a genre, so it links to its movie", () => {
    const genres = musicBrainzGenres({ id: ID, title: "Interstellar", "secondary-types": ["Soundtrack", "Live"], tags: [] });
    expect(genres).toEqual(["Soundtrack"]);
    expect(genresToTags(genres)).toContain("soundtrack");
  });
});

describe("buildMusicBrainzRequest", () => {
  it("asks for albums and EPs, with a safe query and a User-Agent", () => {
    const { url, headers } = buildMusicBrainzRequest('AC/DC: "Live"', 5);
    const query = new URL(url).searchParams.get("query");
    expect(query).toBe('(AC\\/DC\\: \\"Live\\") AND (primarytype:album OR primarytype:ep)');
    expect(new URL(url).searchParams.get("fmt")).toBe("json");
    expect(headers["user-agent"]).toBe("MediaLog/0.1 (hobby project)");
    expect(musicBrainzHeaders("me@example.com")["user-agent"]).toBe("MediaLog/0.1 ( me@example.com )");
  });

  it("escapes every Lucene special character", () => {
    expect(escapeLucene("a+b-c!(d)")).toBe("a\\+b\\-c\\!\\(d\\)");
  });
});

describe("the sample source", () => {
  it("finds albums by title or artist", async () => {
    const source = createMusicBrainzSampleSource();
    const byArtist = await source.search("radiohead", { types: ["album"], limit: 5 });
    expect(byArtist.map((a) => a.title)).toEqual(["OK Computer"]);
    expect(await source.search("radiohead", { types: ["movie"], limit: 5 })).toEqual([]);
  });
});

describe("album details", () => {
  const releases: MusicBrainzRelease[] = [
    { id: "r-reissue", status: "Official", date: "2017-06-23" },
    { id: "r-bootleg", status: "Bootleg", date: "1997-01-01" },
    { id: "r-original", status: "Official", date: "1997-05-21", media: [{ "track-count": 12 }] },
  ];

  it("picks the earliest official edition", () => {
    expect(mainRelease(releases)?.id).toBe("r-original");
    expect(mainRelease([{ id: "x", status: "Bootleg" }])?.id).toBe("x");
    expect(mainRelease(undefined)).toBeNull();
  });

  it("formats track lengths and numbers tracks across discs", () => {
    expect(trackLength(283000)).toBe("4:43");
    expect(trackLength(59500)).toBe("1:00");
    expect(trackLength(null)).toBeNull();
    const { tracks, totalMs } = tracklist({
      id: "r",
      media: [
        { tracks: [{ title: "Airbag", length: 284000 }, { title: "Paranoid Android", length: 383000 }] },
        { tracks: [{ title: "Bonus", length: null }] },
      ],
    });
    expect(tracks).toEqual([
      { position: 1, title: "Airbag", length: "4:44" },
      { position: 2, title: "Paranoid Android", length: "6:23" },
      { position: 3, title: "Bonus", length: null },
    ]);
    expect(totalMs).toBe(667000);
  });

  it("builds the page: facts, tracks, and the MusicBrainz link", () => {
    const release: MusicBrainzRelease = {
      id: "r-original",
      media: [{ tracks: [{ title: "Airbag", length: 284000 }, { title: "Lucky", length: 259000 }] }],
      "label-info": [{ label: { name: "Parlophone" } }],
    };
    const details = convertMusicBrainzDetails({ ...GROUP, releases }, release)!;
    expect(details.media.totalUnits).toBe(2);
    expect(details.tracks).toHaveLength(2);
    expect(details.facts).toEqual([
      { label: "Artist", value: "Radiohead" },
      { label: "Released", value: "May 21, 1997" },
      { label: "Type", value: "Album" },
      { label: "Tracks", value: "2" },
      { label: "Length", value: "9 min" },
      { label: "Label", value: "Parlophone" },
      { label: "Editions", value: "3" },
    ]);
    expect(details.sourceUrl).toBe(`https://musicbrainz.org/release-group/${ID}`);
  });

  it("still works when the tracklist call failed (count from the editions)", () => {
    const details = convertMusicBrainzDetails({ ...GROUP, releases }, null)!;
    expect(details.tracks).toEqual([]);
    expect(details.media.totalUnits).toBe(12);
    expect(convertMusicBrainzDetails({ id: "bad", title: "x" }, null)).toBeNull();
  });
});

describe("soundtracks in other formats", () => {
  it("strips 'Original Soundtrack' words, but not a real title", () => {
    expect(storyTitle("Interstellar: Original Motion Picture Soundtrack")).toBe("Interstellar");
    expect(storyTitle("Hollow Knight (Original Soundtrack)")).toBe("Hollow Knight");
    expect(storyTitle("Cowboy Bebop OST")).toBe("Cowboy Bebop");
    expect(storyTitle("The Score")).toBe("The Score");
  });

  it("links the Interstellar movie and its soundtrack album", () => {
    const pool = buildCandidatePool([], sampleCatalog());
    const movie = sampleCatalog().find((m) => m.type === "movie" && m.title === "Interstellar")!;
    expect(otherFormats(movie, pool).map((c) => `${c.media.type}:${c.media.title}`)).toContain(
      "album:Interstellar: Original Motion Picture Soundtrack",
    );
  });
});
