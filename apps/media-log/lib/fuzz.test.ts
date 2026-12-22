// Fuzz tests (Bug hunt 4, Dec 2026): throw thousands of random inputs at every
// function that reads OUTSIDE data (files, addresses, pasted text, saved data,
// answers from other websites) and check rules that must ALWAYS hold:
// it never crashes, never gives NaN where a number is promised, stays inside
// its limits, and stays fast (no regex that takes ages on a long text).
//
// "Random" here is SEEDED: mulberry32(1) gives the same numbers on every run,
// so a failure always happens again the same way (a flaky test helps nobody).
// The bugs these found each have a normal test next to their function too.

import { describe, expect, it } from "vitest";
import { createMemoryStorage, MOCK_STORAGE_KEY, createMockAuthService } from "./auth/mock";
import { csvCell } from "./export/log-csv";
import { cleanAniListUsername, convertAniListImport } from "./import/anilist";
import { parseCsv } from "./import/csv";
import { parseGoodreadsCsv } from "./import/goodreads";
import { parseLetterboxdCsv } from "./import/letterboxd";
import { cleanMatchRequest } from "./import/match";
import { parseSteamProfile } from "./import/steam";
import { parseCacheRequest } from "./media/cache-item";
import { cleanChallenges } from "./media/challenges";
import { parseMediaItemParams } from "./media/links";
import { loadMockMediaDatabase, MOCK_MEDIA_STORAGE_KEY } from "./media/mock";
import { parseProgressText, validateProgress } from "./media/progress";
import { cleanTierMoves } from "./media/tiers";
import { convertAniListResponse } from "./sources/anilist";
import aniListSample from "./sources/samples/anilist-search.json";
import { mergeResults } from "./sources/merge";
import { decodeEntities, parseRss } from "./sources/news";
import { cleanQuery, normalizeText, QUERY_MAX, stripHtml } from "./sources/shared";

/**
 * A tiny random number generator with a seed (mulberry32, a well-known 6-line one).
 * Math.random() can't be seeded, so its failures wouldn't repeat.
 */
function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // a number from 0 to 1
  };
}

const random = mulberry32(1);
const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];

// Pieces that often break parsers: separators, quotes, emoji, right-to-left marks,
// accents written as two characters, half an emoji (a "lone surrogate"), a null
// character, HTML/XML bits, and words every JavaScript object already has.
const PIECES = [
  ",", '"', '""', "\n", "\r\n", "\r", "\u0000", "😀", "\u202e", "e\u0301", "\ud800", "\udc00", "&amp;", "&#99999999;", "&#x110000;",
  "<", ">", "<item>", "</item>", "<title>", "</title>", "<![CDATA[", "%", "%E0%A4", "-", "/", "@", " ", "\t", "a", "Z", "7",
  "constructor", "__proto__", "toString", "to-read", "0x10", "1e3", "NaN", "Infinity", "2024-02-30", "https://anilist.co/user/",
  "steamcommunity.com/id/", "76561197960287930", ":", "(", "#1)", "é", "ß",
];
function randomText(maxPieces = 30): string {
  let text = "";
  const n = Math.floor(random() * maxPieces);
  for (let i = 0; i < n; i++) text += random() < 0.7 ? pick(PIECES) : String.fromCharCode(Math.floor(random() * 0xffff));
  return text;
}
const ODD_VALUES = [null, undefined, 0, -1, NaN, Infinity, -Infinity, 1e308, 2024, 1.5, true, "", "x", [], {}];
const KEYS = ["type", "items", "name", "year", "author", "source", "sourceId", "kind", "goal", "logs", "follows", "users", "title", "status"];
/** Random JSON-like data, a few levels deep. */
function randomValue(depth = 0): unknown {
  const r = random();
  if (depth > 3 || r < 0.2) return pick(ODD_VALUES);
  if (r < 0.45) return randomText();
  if (r < 0.65) return Array.from({ length: Math.floor(random() * 4) }, () => randomValue(depth + 1));
  const object: Record<string, unknown> = {};
  for (let i = 0; i < 3; i++) object[pick(KEYS)] = randomValue(depth + 1);
  return object;
}
/** A long text (about 10,000 characters) built from the tricky pieces. */
const longText = (pieces: readonly string[] = PIECES) => Array.from({ length: 2500 }, () => pick(pieces)).join("").slice(0, 10000);

/** Runs `fn` and says how many milliseconds it took. */
function timed(fn: () => unknown): number {
  const start = performance.now();
  fn();
  return performance.now() - start;
}

const RUNS = 400;

describe("fuzz: file imports", () => {
  it("parseCsv never throws, and reads back every cell our export writes", () => {
    for (let i = 0; i < RUNS; i++) {
      expect(() => parseCsv(randomText())).not.toThrow();
      // decode(encode(x)) === x: a cell written by csvCell comes back the same.
      // (Text starting with = + - @ gets a ' in front on purpose, against spreadsheet formulas.)
      const cell = "x" + randomText(10);
      expect(parseCsv(`a,${csvCell(cell)},b\n`)).toEqual([["a", cell, "b"]]);
    }
  });

  it("Letterboxd and Goodreads rows always stay inside their limits", () => {
    for (let i = 0; i < RUNS; i++) {
      const body = Array.from({ length: 5 }, () => randomText(8)).join(",");
      for (const row of parseLetterboxdCsv(`Name,Year,Rating,Watched Date,Rewatch\n${body}`, pick(["diary.csv", "watchlist.csv"])) ?? []) {
        expect(row.name.length).toBeGreaterThan(0);
        expect(row.name.length).toBeLessThanOrEqual(200);
        if (row.year !== null) expect(row.year > 1800 && row.year < 2200).toBe(true);
        if (row.rating !== null) expect(row.rating >= 0.5 && row.rating <= 5 && Number.isInteger(row.rating * 2)).toBe(true);
      }
      for (const row of parseGoodreadsCsv(`Title,Author,My Rating,Year Published,Date Read,Exclusive Shelf\n${body},${pick(PIECES)}`) ?? []) {
        // The last cell is the shelf: a random piece like "to-read" or "constructor".
        expect(["planned", "in_progress", "completed"]).toContain(row.status);
        if (row.rating !== null) expect(Number.isNaN(row.rating)).toBe(false);
      }
    }
  });

  it("a 10,000-character file is read in well under 50 ms", () => {
    expect(timed(() => parseCsv(longText()))).toBeLessThan(50);
    expect(timed(() => parseCsv(`"${"a".repeat(10000)}`))).toBeLessThan(50); // a quote that never closes
  });
});

describe("fuzz: pasted names and addresses", () => {
  it("AniList usernames and Steam profiles: never throw, and only clean values come out", () => {
    for (let i = 0; i < RUNS * 2; i++) {
      const text = randomText();
      const user = cleanAniListUsername(text);
      if (user !== null) expect(user).toMatch(/^[A-Za-z0-9_]{2,20}$/);
      const steam = parseSteamProfile(text);
      if (steam?.kind === "id") expect(steam.steamId).toMatch(/^\d{17}$/);
      if (steam?.kind === "vanity") expect(steam.name).toMatch(/^[A-Za-z0-9_-]{2,32}$/);
      expect(() => parseMediaItemParams(pick(["anime", text]), text)).not.toThrow();
    }
    expect(timed(() => parseSteamProfile(`steamcommunity.com/id/${"a".repeat(10000)}!`))).toBeLessThan(50);
    expect(timed(() => cleanAniListUsername("/".repeat(10000)))).toBeLessThan(50);
  });

  it("the progress box gives null, NaN or a real number, and the checks never throw", () => {
    for (let i = 0; i < RUNS * 2; i++) {
      const value = parseProgressText(randomText(6), pick(["hour", "page", null] as const));
      expect(value === null || Number.isNaN(value) || Number.isFinite(value)).toBe(true);
      expect(() => validateProgress(pick(["book", "game", "anime", "movie"] as const), value, null, pick([null, 12]))).not.toThrow();
    }
  });

  it("search text: at most QUERY_MAX long and never half an emoji", () => {
    for (let i = 0; i < RUNS; i++) {
      // Only well-formed text (no half emoji typed in) can promise a well-formed answer.
      const typed = Array.from({ length: 80 }, () => pick(["a", " ", "😀", "é", "\u202e"])).join("");
      const query = cleanQuery(typed);
      expect(query.length).toBeLessThanOrEqual(QUERY_MAX);
      expect(() => encodeURIComponent(query)).not.toThrow();
      expect(() => normalizeText(randomText())).not.toThrow();
    }
  });
});

describe("fuzz: answers from other websites", () => {
  it("news feeds and descriptions: never throw, even with broken entities, and stay fast", () => {
    for (let i = 0; i < RUNS; i++) {
      const text = randomText();
      expect(() => decodeEntities(text)).not.toThrow();
      expect(() => stripHtml(text)).not.toThrow();
      expect(() => parseRss(`<item><title>${text}</title><link>https://a.example/${i}</link><pubDate>${text}</pubDate></item>`)).not.toThrow();
    }
    const long = longText();
    for (const fn of [() => parseRss(long), () => parseRss("<item><title ".repeat(1000)), () => stripHtml("<".repeat(10000)), () => decodeEntities(long)]) {
      expect(timed(fn)).toBeLessThan(50);
    }
  });

  it("AniList answers with nulls in random places never crash the search or the import", () => {
    const media = (aniListSample as { data: { anime: { media: unknown[] } } }).data.anime.media;
    for (let i = 0; i < RUNS; i++) {
      // Copy one real entry, then put null in up to 3 random places inside it.
      const copy = JSON.parse(JSON.stringify(pick(media)));
      const spots: [Record<string, unknown>, string][] = [];
      (function walk(value: unknown) {
        if (value && typeof value === "object") {
          for (const key of Object.keys(value)) {
            spots.push([value as Record<string, unknown>, key]);
            walk((value as Record<string, unknown>)[key]);
          }
        }
      })(copy);
      for (let n = 0; n < 3; n++) {
        const [parent, key] = pick(spots);
        parent[key] = null;
      }
      expect(() => convertAniListResponse({ data: { anime: { media: [copy] } } })).not.toThrow();
      const entry = { status: "COMPLETED", score: 80, progress: 1, repeat: 0, completedAt: null, media: copy };
      expect(() => convertAniListImport({ data: { MediaListCollection: { lists: [{ entries: [entry] }] } } })).not.toThrow();
    }
  });

  it("merging search results never adds or repeats a result", () => {
    const all = convertAniListResponse(aniListSample);
    for (let i = 0; i < RUNS / 4; i++) {
      const some = all.filter(() => random() < 0.5).map((r) => ({ ...r, year: random() < 0.2 ? null : r.year }));
      const merged = mergeResults(some, pick(["", "attack", "😀", "a".repeat(100)]));
      expect(merged.length).toBeLessThanOrEqual(some.length);
      const ids = merged.map((r) => `${r.source}|${r.type}|${r.sourceId}`);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe("fuzz: requests sent to our server, and data saved in the browser", () => {
  it("the routes' body and address checks never throw and only let clean values through", () => {
    for (let i = 0; i < RUNS * 2; i++) {
      const body = randomValue();
      const match = cleanMatchRequest(pick([body, { type: "movie", items: [body] }]));
      if (match) for (const item of match.items) expect(item.name.trim().length).toBeGreaterThan(0);
      const ref = parseCacheRequest(body);
      if (ref) expect(ref.sourceId.length).toBeGreaterThan(0);
      expect(() => cleanTierMoves(body)).not.toThrow();
      for (const challenge of cleanChallenges(pick([body, [body, body]]))) expect(Number.isInteger(challenge.goal)).toBe(true);
    }
  });

  it("any saved demo data loads as lists of objects, and the demo login still answers", async () => {
    for (let i = 0; i < RUNS / 4; i++) {
      const storage = createMemoryStorage();
      storage.setItem(MOCK_MEDIA_STORAGE_KEY, JSON.stringify(randomValue()));
      storage.setItem(MOCK_STORAGE_KEY, JSON.stringify(pick([randomValue(), { users: [randomValue()], profiles: [randomValue()] }])));
      for (const part of Object.values(loadMockMediaDatabase(storage))) {
        expect(Array.isArray(part)).toBe(true);
        for (const entry of part) expect(typeof entry).toBe("object");
      }
      await createMockAuthService(storage).getCurrentUser(); // throwing here would fail the test
    }
  });
});
