import { describe, expect, it } from "vitest";
import {
  buildNewsUrl,
  decodeEntities,
  fetchNews,
  mainTitle,
  mentionsTitle,
  newsAge,
  newsQuery,
  parseRss,
  pickRecentNews,
} from "./news";

// A HAND-SHAPED feed in Google News' format (the sandbox can't reach the internet).
// The headlines are made up for the test; only the shape matters.
const FEED = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>"Frieren" anime - Google News</title>
<item>
  <title>Frieren season 2 gets a new trailer &amp; date - Anime Site</title>
  <link>https://news.google.com/rss/articles/abc?oc=5</link>
  <pubDate>Fri, 20 Nov 2026 14:00:00 GMT</pubDate>
  <source url="https://anime.example">Anime Site</source>
</item>
<item>
  <title><![CDATA[Why &quot;Frieren&quot; works - Blog & Co]]></title>
  <link>https://news.google.com/rss/articles/def</link>
  <pubDate>Mon, 30 Nov 2026 09:00:00 GMT</pubDate>
  <source url="https://blog.example">Blog &amp; Co</source>
</item>
<item>
  <title>Top 10 anime of the fall - Other Site</title>
  <link>https://news.google.com/rss/articles/ghi</link>
  <pubDate>Sun, 29 Nov 2026 09:00:00 GMT</pubDate>
  <source url="https://other.example">Other Site</source>
</item>
<item>
  <title>Frieren manga hits 20 million copies</title>
  <link>https://news.google.com/rss/articles/old</link>
  <pubDate>Tue, 01 Jan 2024 09:00:00 GMT</pubDate>
</item>
<item><title>No link here</title></item>
</channel></rss>`;

const NOW = new Date("2026-12-01T12:00:00Z");

describe("newsQuery / buildNewsUrl", () => {
  it("searches the exact title plus its type", () => {
    expect(newsQuery("Frieren", "anime")).toBe('"Frieren" anime');
    expect(newsQuery("Dune: Part Two", "movie")).toBe('"Dune" movie');
    expect(mainTitle("Re: Zero")).toBe("Re: Zero"); // too short before ":", keep it whole
    const url = new URL(buildNewsUrl("Frieren", "anime"));
    expect(url.hostname).toBe("news.google.com");
    expect(url.searchParams.get("q")).toBe('"Frieren" anime');
  });
});

describe("decodeEntities / parseRss", () => {
  it("turns XML escapes back into letters, & last", () => {
    expect(decodeEntities("Tom &amp; Jerry &#39;s &#x2605; &amp;lt;")).toBe("Tom & Jerry 's ★ &lt;");
  });

  it("reads every item with a link, and drops the ' - Source' from headlines", () => {
    const articles = parseRss(FEED);
    expect(articles).toHaveLength(4);
    expect(articles[0]).toEqual({
      title: "Frieren season 2 gets a new trailer & date",
      url: "https://news.google.com/rss/articles/abc?oc=5",
      source: "Anime Site",
      publishedAt: "2026-11-20T14:00:00.000Z",
    });
    expect(articles[1].title).toBe('Why "Frieren" works'); // CDATA + source with an "&"
    expect(articles[3].source).toBeNull();
  });

  it("returns nothing for something that isn't RSS", () => {
    expect(parseRss("<html>blocked</html>")).toEqual([]);
  });
});

describe("mentionsTitle / pickRecentNews", () => {
  it("needs the title as whole words", () => {
    expect(mentionsTitle("Dune 3 cast announced", "Dune: Part Two")).toBe(true);
    expect(mentionsTitle("The dunes of Mars", "Dune")).toBe(false);
    expect(mentionsTitle("POKÉMON Legends sells well", "Pokémon")).toBe(true);
  });

  it("keeps recent headlines naming the title, newest first, each once", () => {
    const doubled = [...parseRss(FEED), ...parseRss(FEED)];
    const picked = pickRecentNews(doubled, "Frieren", NOW);
    expect(picked.map((a) => a.title)).toEqual(['Why "Frieren" works', "Frieren season 2 gets a new trailer & date"]);
  });
});

describe("newsAge", () => {
  it("says how old an article is in words", () => {
    expect(newsAge("2026-12-01T08:00:00Z", NOW)).toBe("today");
    expect(newsAge("2026-11-30T08:00:00Z", NOW)).toBe("yesterday");
    expect(newsAge("2026-11-20T08:00:00Z", NOW)).toBe("11 days ago");
    expect(newsAge("2026-10-20T08:00:00Z", NOW)).toBe("6 weeks ago");
    expect(newsAge("2026-05-01T08:00:00Z", NOW)).toBe("7 months ago");
  });
});

describe("fetchNews", () => {
  it("returns live news from the feed", async () => {
    const fetchFn = (async () => new Response(FEED, { status: 200 })) as typeof fetch;
    const result = await fetchNews("Frieren", "anime", { fetchFn, now: NOW });
    expect(result.mode).toBe("live");
    expect(result.articles).toHaveLength(2);
  });

  it("never throws: offline or an error page = empty", async () => {
    const offline = (async () => {
      throw new Error("ENOTFOUND");
    }) as typeof fetch;
    expect(await fetchNews("Frieren", "anime", { fetchFn: offline })).toEqual({ articles: [], mode: "offline" });
    const blocked = (async () => new Response("no", { status: 503 })) as typeof fetch;
    expect((await fetchNews("Frieren", "anime", { fetchFn: blocked })).mode).toBe("offline");
    expect((await fetchNews("Frieren", "anime", { forceOff: true })).mode).toBe("off");
  });
});

// Bug hunt 4 (fuzzing, Dec 2026): String.fromCodePoint throws for a number
// above 0x10FFFF (the biggest Unicode letter). One headline with "&#99999999;"
// made parseRss throw, fetchNews caught it and showed NO news at all.
describe("decodeEntities: numbers that aren't letters", () => {
  it("turns an impossible &#...; into the replacement mark instead of throwing", () => {
    expect(decodeEntities("A&#99999999;B")).toBe("A\uFFFDB");
    expect(decodeEntities("A&#x110000;B")).toBe("A\uFFFDB");
    expect(decodeEntities("&#x10FFFF;")).toBe("\u{10FFFF}"); // the biggest real one still works
  });

  it("one broken headline no longer hides the other articles", () => {
    const feed = `<item><title>Bad &#x110000; one</title><link>https://a.example/1</link></item>
<item><title>Good one</title><link>https://a.example/2</link></item>`;
    expect(parseRss(feed).map((a) => a.title)).toEqual(["Bad \uFFFD one", "Good one"]);
  });
});
