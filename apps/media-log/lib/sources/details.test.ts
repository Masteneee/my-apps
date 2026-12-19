// The answers below are small hand-made copies of each API's shape (from their
// docs), keeping only the fields we read. No live calls in tests.
import { describe, expect, it } from "vitest";
import {
  basicFacts,
  buildIgdbDetailQuery,
  buildTmdbDetailRequest,
  convertAniListDetails,
  convertIgdbDetails,
  convertOpenLibraryDetails,
  convertTmdbDetails,
  fuzzyDate,
  getMediaDetails,
  minutesLabel,
  niceWords,
  openLibraryAuthorKeys,
  sampleDetails,
} from "./details";

const factOf = (details: { facts: { label: string; value: string }[] } | null, label: string) =>
  details?.facts.find((f) => f.label === label)?.value;

describe("small helpers", () => {
  it("formats AniList dates with whatever parts are known", () => {
    expect(fuzzyDate({ year: 2023, month: 9, day: 29 })).toBe("Sep 29, 2023");
    expect(fuzzyDate({ year: 2023, month: 9, day: null })).toBe("Sep 2023");
    expect(fuzzyDate({ year: 2023, month: null })).toBe("2023");
    expect(fuzzyDate({ year: null })).toBeNull();
  });

  it("turns minutes and code words into words people read", () => {
    expect(minutesLabel(169)).toBe("2 h 49 min");
    expect(minutesLabel(24)).toBe("24 min");
    expect(minutesLabel(120)).toBe("2 h");
    expect(minutesLabel(0)).toBeNull();
    expect(niceWords("LIGHT_NOVEL")).toBe("Light novel");
  });
});

describe("AniList details", () => {
  const answer = {
    data: {
      Media: {
        id: 154587,
        type: "ANIME",
        format: "TV",
        title: { romaji: "Sousou no Frieren", english: "Frieren: Beyond Journey’s End", native: "葬送のフリーレン" },
        synonyms: [],
        startDate: { year: 2023, month: 9, day: 29 },
        endDate: { year: 2024, month: 3, day: 22 },
        coverImage: { large: "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx154587.jpg" },
        episodes: 28,
        chapters: null,
        volumes: null,
        description: "The adventure is over but life goes on.<br><br>An elf mage...",
        isAdult: false,
        studios: { nodes: [{ name: "MADHOUSE" }] },
        staff: { edges: [] },
        genres: ["Adventure", "Drama", "Fantasy"],
        tags: [],
        status: "FINISHED",
        season: "FALL",
        seasonYear: 2023,
        duration: 24,
        source: "MANGA",
        averageScore: 90,
        siteUrl: "https://anilist.co/anime/154587",
        relations: {
          edges: [
            { relationType: "SOURCE", node: { id: 118586, type: "MANGA", format: "MANGA", title: { romaji: "Sousou no Frieren", english: "Frieren: Beyond Journey’s End", native: null }, coverImage: { large: null }, startDate: { year: 2020 }, isAdult: false } },
            { relationType: "CHARACTER", node: { id: 1, type: "ANIME", format: "TV", title: { romaji: "X", english: null, native: null }, coverImage: null, startDate: { year: 2020 }, isAdult: false } },
            { relationType: "ADAPTATION", node: { id: 2, type: "MANGA", format: "NOVEL", title: { romaji: "Light novel", english: null, native: null }, coverImage: null, startDate: { year: 2021 }, isAdult: false } },
          ],
        },
      },
    },
  };

  it("keeps the whole synopsis, the facts, and the useful relations", () => {
    const details = convertAniListDetails(answer);
    expect(details?.media.title).toBe("Frieren: Beyond Journey’s End");
    expect(details?.media.overview).toContain("An elf mage");
    expect(factOf(details, "Studio")).toBe("MADHOUSE");
    expect(factOf(details, "Aired")).toBe("Sep 29, 2023 to Mar 22, 2024");
    expect(factOf(details, "Season")).toBe("Fall 2023");
    expect(factOf(details, "Episodes")).toBe("28");
    expect(factOf(details, "Episode length")).toBe("24 min");
    expect(factOf(details, "Based on")).toBe("Manga");
    expect(factOf(details, "AniList score")).toBe("90%");
    expect(factOf(details, "Volumes")).toBeUndefined(); // anime: not shown
    // CHARACTER relations and light novels (books) are left out.
    expect(details?.related).toEqual([
      { type: "manga", source: "anilist", sourceId: "118586", title: "Frieren: Beyond Journey’s End", coverUrl: null, year: 2020, relation: "Source" },
    ]);
    expect(details?.mode).toBe("live");
  });

  // Bug hunt 4 (fuzzing, Dec 2026): a null staff edge threw, and a staff member
  // with no name showed as "null (Story)".
  it("skips staff with no edge, node or name instead of crashing or writing 'null'", () => {
    const manga = {
      ...answer.data.Media,
      type: "MANGA",
      staff: { edges: [null, { role: "Art", node: null }, { role: "Story", node: { name: null } }, { role: "Story", node: { name: { full: "Kanehito Yamada" } } }] },
    };
    expect(factOf(convertAniListDetails({ data: { Media: manga } }), "Staff")).toBe("Kanehito Yamada (Story)");
  });

  it("refuses adult entries and broken answers", () => {
    expect(convertAniListDetails({ data: { Media: { ...answer.data.Media, isAdult: true } } })).toBeNull();
    expect(convertAniListDetails({ data: { Media: null } })).toBeNull();
    expect(convertAniListDetails("nope")).toBeNull();
  });
});

describe("TMDB details", () => {
  it("reads a movie with its director and cast", () => {
    const details = convertTmdbDetails("movie", {
      id: 157336,
      title: "Interstellar",
      original_title: "Interstellar",
      overview: "The adventures of a group of explorers...",
      release_date: "2014-11-05",
      runtime: 169,
      status: "Released",
      poster_path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
      genres: [{ name: "Adventure" }, { name: "Drama" }, { name: "Science Fiction" }],
      credits: {
        crew: [{ name: "Christopher Nolan", job: "Director" }, { name: "Hans Zimmer", job: "Original Music Composer" }],
        cast: [{ name: "Matthew McConaughey" }, { name: "Anne Hathaway" }],
      },
    });
    expect(details?.media.creators).toEqual(["Christopher Nolan"]);
    expect(details?.media.year).toBe(2014);
    expect(details?.media.originalTitle).toBeNull(); // same as the title
    expect(factOf(details, "Director")).toBe("Christopher Nolan");
    expect(factOf(details, "Starring")).toBe("Matthew McConaughey, Anne Hathaway");
    expect(factOf(details, "Released")).toBe("Nov 5, 2014");
    expect(factOf(details, "Runtime")).toBe("2 h 49 min");
    expect(details?.sourceUrl).toBe("https://www.themoviedb.org/movie/157336");
  });

  it("reads a series with seasons and episodes", () => {
    const details = convertTmdbDetails("series", {
      id: 95396,
      name: "Severance",
      original_name: "Severance",
      first_air_date: "2022-02-17",
      number_of_seasons: 2,
      number_of_episodes: 19,
      created_by: [{ name: "Dan Erickson" }],
      networks: [{ name: "Apple TV+" }],
    });
    expect(details?.media.totalUnits).toBe(19);
    expect(factOf(details, "Created by")).toBe("Dan Erickson");
    expect(factOf(details, "Seasons")).toBe("2");
    expect(factOf(details, "Network")).toBe("Apple TV+");
    expect(details?.sourceUrl).toBe("https://www.themoviedb.org/tv/95396");
  });

  it("puts the token in a header and asks for credits in the same call", () => {
    const { url, headers } = buildTmdbDetailRequest("series", "95396", { kind: "token", value: "abc" });
    expect(url).toContain("/tv/95396?");
    expect(url).toContain("append_to_response=credits");
    expect(url).not.toContain("abc");
    expect(headers.authorization).toBe("Bearer abc");
  });
});

describe("Open Library details", () => {
  const work = {
    key: "/works/OL893415W",
    title: "Dune",
    description: { type: "/type/text", value: "Set on the desert planet Arrakis...\n----------\n([source][1])" },
    subjects: ["Science fiction", "Arrakis (Imaginary place)"],
    first_publish_date: "1965",
    covers: [-1, 11481354],
    authors: [{ author: { key: "/authors/OL79034A" } }, { author: { key: "../../etc" } }],
  };

  it("reads the description (text or object), and only safe author keys", () => {
    expect(openLibraryAuthorKeys(work)).toEqual(["/authors/OL79034A"]);
    const details = convertOpenLibraryDetails(work, ["Frank Herbert"], null);
    expect(details?.media.overview).toBe("Set on the desert planet Arrakis...");
    expect(details?.media.creators).toEqual(["Frank Herbert"]);
    expect(details?.media.coverUrl).toBe("https://covers.openlibrary.org/b/id/11481354-M.jpg");
    expect(factOf(details, "First published")).toBe("1965");
    expect(factOf(details, "Subjects")).toBe("Science fiction, Arrakis (Imaginary place)");
  });
});

describe("IGDB details", () => {
  it("adds publisher, platforms and the storyline", () => {
    const details = convertIgdbDetails([
      {
        id: 11737,
        name: "Outer Wilds",
        summary: "A space exploration game.",
        storyline: "You are the newest recruit...",
        first_release_date: 1559001600,
        url: "https://www.igdb.com/games/outer-wilds",
        platforms: [{ name: "PC (Microsoft Windows)" }, { name: "Xbox One" }],
        involved_companies: [
          { id: 1, developer: true, publisher: false, company: { id: 1, name: "Mobius Digital" } },
          { id: 2, developer: false, publisher: true, company: { id: 2, name: "Annapurna Interactive" } },
        ],
      },
    ]);
    expect(details?.media.overview).toBe("A space exploration game.\n\nYou are the newest recruit...");
    expect(factOf(details, "Developer")).toBe("Mobius Digital");
    expect(factOf(details, "Publisher")).toBe("Annapurna Interactive");
    expect(factOf(details, "Released")).toBe("May 28, 2019");
    expect(factOf(details, "Platforms")).toBe("PC (Microsoft Windows), Xbox One");
    expect(details?.sourceUrl).toBe("https://www.igdb.com/games/outer-wilds");
  });

  it("only lets digits into the query", () => {
    expect(buildIgdbDetailQuery("11737")).toContain("where id = 11737;");
    expect(buildIgdbDetailQuery("1; fields *")).toContain("where id = 1;");
    expect(buildIgdbDetailQuery("abc")).toContain("where id = 0;");
  });
});

describe("samples and choosing", () => {
  const frieren = { type: "anime" as const, source: "anilist" as const, sourceId: "154587" };

  it("builds basic facts from a sample", () => {
    const details = sampleDetails(frieren);
    expect(details?.mode).toBe("sample");
    expect(details?.media.overview).toBeTruthy();
    expect(basicFacts(details!.media).map((f) => f.label)).toContain("Studio");
    expect(sampleDetails({ ...frieren, sourceId: "999999999" })).toBeNull();
  });

  it("falls back to the samples when the source can't be reached", async () => {
    const offline = (() => Promise.reject(new Error("offline"))) as unknown as typeof fetch;
    const details = await getMediaDetails(frieren, {}, { fetchFn: offline });
    expect(details?.mode).toBe("sample");
  });

  it("uses the samples for TMDB without a key, without calling anything", async () => {
    let calls = 0;
    const spy = (() => {
      calls += 1;
      return Promise.reject(new Error("should not be called"));
    }) as unknown as typeof fetch;
    const details = await getMediaDetails({ type: "movie", source: "tmdb", sourceId: "157336" }, {}, { fetchFn: spy });
    expect(details?.media.title).toBe("Interstellar");
    expect(calls).toBe(0);
  });

  it("uses the live answer when there is one", async () => {
    const fake = (() =>
      Promise.resolve(
        new Response(JSON.stringify({ data: { Media: { id: 154587, type: "ANIME", format: "TV", title: { romaji: "R", english: "Live title", native: null }, startDate: {}, isAdult: false } } }), { status: 200 }),
      )) as unknown as typeof fetch;
    const details = await getMediaDetails(frieren, {}, { fetchFn: fake });
    expect(details?.mode).toBe("live");
    expect(details?.media.title).toBe("Live title");
  });
});
