// "Recent news" on a title's page. Pure parsing + one fetch, tested in news.test.ts.
//
// Where the news comes from: Google News' public RSS search
// (https://news.google.com/rss/search?q=...). No key and no account. RSS is a
// plain XML list of articles that news readers have used for 20+ years.
//
// We search for the title in quotes plus its type ("Frieren" anime), then keep
// only headlines that really name the title (a search for "Arrival" movie also
// finds airport news), newest first, from the last year.

import type { MediaType } from "../media/types";

export type NewsArticle = {
  title: string;
  url: string;
  /** The site that wrote it: "Crunchyroll News", "IGN"... */
  source: string | null;
  /** ISO date-time, or null if the feed had none. */
  publishedAt: string | null;
};

/** "live" = we asked Google News; "offline" = we couldn't reach it; "off" = samples forced (MEDIA_LOG_USE_SAMPLES). */
export type NewsResult = { articles: NewsArticle[]; mode: "live" | "offline" | "off" };

export const NEWS_LIMIT = 6;
/** Older than this isn't "recent". */
export const NEWS_MAX_AGE_DAYS = 365;

/** The word added to the search so "Dune" the book doesn't bring up beach news. */
const TYPE_WORD: Record<MediaType, string> = {
  movie: "movie",
  series: "series",
  anime: "anime",
  manga: "manga",
  book: "book",
  game: "game",
  album: "album",
};

/** The search text: the title in quotes (an exact phrase), then its type. */
export function newsQuery(title: string, type: MediaType): string {
  return `"${mainTitle(title)}" ${TYPE_WORD[type]}`;
}

export function buildNewsUrl(title: string, type: MediaType): string {
  const params = new URLSearchParams({ q: newsQuery(title, type), hl: "en-US", gl: "US", ceid: "US:en" });
  return `https://news.google.com/rss/search?${params}`;
}

/** "Dune: Part Two" -> "Dune". Headlines often shorten titles ("Dune 2"), so we search the part before ":". */
export function mainTitle(title: string): string {
  const main = title.split(":")[0].trim();
  // Keep the full title when the part before ":" is too short to mean anything ("Re: Zero").
  return main.length >= 3 ? main : title.trim();
}

/**
 * The letter with this Unicode number. String.fromCodePoint THROWS for a number
 * past 0x10FFFF (the last Unicode letter), and one "&#99999999;" in a headline then
 * lost the whole news list. Like browsers, we show "\uFFFD" (a "?" in a box) instead.
 */
function letterFromCode(code: number): string {
  return code <= 0x10ffff ? String.fromCodePoint(code) : "\uFFFD";
}

/** XML escapes letters like & as "&amp;". This turns them back. */
export function decodeEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1") // CDATA = "raw text, don't decode"
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => letterFromCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => letterFromCode(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&") // last, or "&amp;lt;" would wrongly become "<"
    .trim();
}

/** The text inside the first <tag>...</tag> of `xml`, decoded, or null. */
function tagText(xml: string, tag: string): string | null {
  // The regex, piece by piece: `<title` then optional attributes (`(?:\s[^>]*)?`, e.g.
  // `<source url="...">`), then `>`, then the text we keep. `[\s\S]` means "any
  // character, line breaks included" (a plain `.` skips line breaks), and `*?` stops
  // at the FIRST closing tag instead of the last one in the whole feed.
  const match = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return match ? decodeEntities(match[1]) : null;
}

/**
 * Reads an RSS feed into articles. A regular expression is enough here: RSS
 * items are flat (<item><title>..</title><link>..</link>...</item>), so we
 * don't need a full XML library. Items without a title or an http link are skipped.
 */
export function parseRss(xml: string): NewsArticle[] {
  const articles: NewsArticle[] = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const rawTitle = tagText(item, "title");
    const url = tagText(item, "link");
    if (!rawTitle || !url || !/^https?:\/\//.test(url)) continue;
    const source = tagText(item, "source");
    const date = tagText(item, "pubDate");
    const time = date ? Date.parse(date) : NaN;
    // Google adds " - Source name" at the end of every headline; we show the source separately.
    const title = source && rawTitle.endsWith(` - ${source}`) ? rawTitle.slice(0, -` - ${source}`.length) : rawTitle;
    articles.push({ title, url, source, publishedAt: Number.isNaN(time) ? null : new Date(time).toISOString() });
  }
  return articles;
}

/** Lowercase, accents off, only letters and digits: "Pokémon: Red" -> "pokemon red". */
function normalize(text: string): string {
  return ` ${text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;
}

/** Does the headline name this title as whole words? ("Dune" yes in "Dune 3 cast", no in "Dunes of Mars".) */
export function mentionsTitle(headline: string, title: string): boolean {
  return normalize(headline).includes(normalize(mainTitle(title)));
}

/**
 * Keeps the headlines that name the title, from the last NEWS_MAX_AGE_DAYS,
 * newest first, each headline once, at most `limit`.
 */
export function pickRecentNews(articles: readonly NewsArticle[], title: string, now: Date, limit = NEWS_LIMIT): NewsArticle[] {
  const oldest = now.getTime() - NEWS_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
  const seen = new Set<string>();
  return articles
    .filter((article) => mentionsTitle(article.title, title))
    .filter((article) => article.publishedAt !== null && Date.parse(article.publishedAt) >= oldest)
    .filter((article) => {
      // The same story syndicated on 3 sites has the same headline: show it once.
      const key = normalize(article.title);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => Date.parse(b.publishedAt!) - Date.parse(a.publishedAt!))
    .slice(0, limit);
}

/** "today", "yesterday", "5 days ago", "3 weeks ago", "4 months ago". */
export function newsAge(publishedAt: string, now: Date): string {
  const days = Math.floor((now.getTime() - Date.parse(publishedAt)) / (24 * 60 * 60 * 1000));
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

export type NewsDeps = { fetchFn?: typeof fetch; now?: Date; forceOff?: boolean };

/** Asks Google News. Never throws: no internet = an empty list with mode "offline". */
export async function fetchNews(title: string, type: MediaType, deps: NewsDeps = {}): Promise<NewsResult> {
  if (deps.forceOff) return { articles: [], mode: "off" };
  try {
    const response = await (deps.fetchFn ?? fetch)(buildNewsUrl(title, type), {
      // Some sites refuse requests with no User-Agent at all.
      headers: { "User-Agent": "MediaLog/0.1 (hobby project)" },
    });
    if (!response.ok) return { articles: [], mode: "offline" };
    return { articles: pickRecentNews(parseRss(await response.text()), title, deps.now ?? new Date()), mode: "live" };
  } catch {
    return { articles: [], mode: "offline" };
  }
}
