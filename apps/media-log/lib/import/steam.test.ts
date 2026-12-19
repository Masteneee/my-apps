import { describe, expect, it } from "vitest";
import { sampleCatalog } from "../sources/catalog";
import { validateLogInput } from "../media/validation";
import { toLogInput } from "./plan";
import {
  buildExternalGamesQuery,
  demoSteamImport,
  fetchSteamImport,
  igdbBySteamApp,
  parseSteamProfile,
  steamEntries,
  steamGamesOf,
  steamStatus,
} from "./steam";

const NOW = 1_764_547_200; // a fixed "now" (Dec 1, 2025), in seconds
const DAY = 86_400;

describe("parseSteamProfile", () => {
  it("understands links, SteamIDs and custom names", () => {
    expect(parseSteamProfile("https://steamcommunity.com/profiles/76561197960287930/")).toEqual({ kind: "id", steamId: "76561197960287930" });
    expect(parseSteamProfile("steamcommunity.com/id/mastene")).toEqual({ kind: "vanity", name: "mastene" });
    expect(parseSteamProfile("76561197960287930")).toEqual({ kind: "id", steamId: "76561197960287930" });
    expect(parseSteamProfile("mastene")).toEqual({ kind: "vanity", name: "mastene" });
    expect(parseSteamProfile("not a profile!")).toBeNull();
  });
});

describe("steamStatus", () => {
  it("never played = want to play, recent = playing, older = paused", () => {
    expect(steamStatus({ appid: 1, playtime_forever: 0 }, NOW)).toBe("planned");
    expect(steamStatus({ appid: 1, playtime_forever: 60, rtime_last_played: NOW - 3 * DAY }, NOW)).toBe("in_progress");
    expect(steamStatus({ appid: 1, playtime_forever: 60, rtime_last_played: NOW - 90 * DAY }, NOW)).toBe("paused");
  });
});

describe("steamGamesOf / igdbBySteamApp", () => {
  it("spots a private profile (no games list)", () => {
    expect(steamGamesOf({ response: {} })).toBe("private");
    expect(steamGamesOf({ response: { game_count: 1, games: [{ appid: 620, playtime_forever: 5 }] } })).toEqual([{ appid: 620, playtime_forever: 5 }]);
  });

  it("maps Steam app ids to IGDB games, first match wins", () => {
    const map = igdbBySteamApp([
      { uid: "620", game: { id: 72, name: "Portal 2" } },
      { uid: "620", game: { id: 999, name: "Duplicate" } },
      { uid: "1", game: null },
    ]);
    expect(map.get("620")?.name).toBe("Portal 2");
    expect(map.size).toBe(1);
  });
});

describe("steamEntries", () => {
  const games = [
    { appid: 1, name: "Short", playtime_forever: 30, rtime_last_played: NOW - DAY },
    { appid: 2, name: "Long", playtime_forever: 600, rtime_last_played: NOW - 100 * DAY },
    { appid: 3, name: "Never", playtime_forever: 0 },
    { appid: 4, name: "Unknown", playtime_forever: 90, rtime_last_played: NOW - DAY },
  ];
  const matches = new Map([
    ["1", { id: 11, name: "Short" }],
    ["2", { id: 22, name: "Long" }],
    ["3", { id: 33, name: "Never" }],
  ]);

  it("most played first, hours as progress, unmatched listed, unplayed only when asked", () => {
    const result = steamEntries(games, matches, { includeUnplayed: false, nowSeconds: NOW });
    expect(result.entries.map((e) => [e.media.title, e.status, e.progress])).toEqual([
      ["Long", "paused", 10],
      ["Short", "in_progress", 0.5],
    ]);
    expect(result.unmatched).toEqual(["Unknown"]);
    const all = steamEntries(games, matches, { includeUnplayed: true, nowSeconds: NOW });
    expect(all.entries.map((e) => e.media.title)).toContain("Never");
  });
});

describe("buildExternalGamesQuery", () => {
  it("asks for Steam (1) and only number ids", () => {
    const query = buildExternalGamesQuery([620, 1.5, -3, 570], "external_game_source");
    expect(query).toContain('where external_game_source = 1 & uid = ("620","570");');
    expect(query).toContain("limit 2;");
  });
});

describe("demoSteamImport", () => {
  it("gives entries the Log form accepts, and one unmatched game", () => {
    const demo = demoSteamImport(sampleCatalog(), NOW);
    expect(demo.entries.length).toBeGreaterThanOrEqual(5);
    expect(demo.unmatched).toEqual(["A game IGDB doesn't know"]);
    for (const entry of demo.entries) expect(validateLogInput(toLogInput(entry), "2026-12-01").ok).toBe(true);
  });
});

describe("fetchSteamImport", () => {
  const tokens = { get: async () => "token", forget: () => {} };
  const igdb = { clientId: "id", clientSecret: "secret" };
  const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

  it("resolves a custom name, gets the games, matches them on IGDB", async () => {
    const calls: string[] = [];
    const fake = ((url: string, init?: RequestInit) => {
      calls.push(url.split("?")[0]);
      if (url.includes("ResolveVanityURL")) return json({ response: { success: 1, steamid: "76561197960287930" } });
      if (url.includes("GetOwnedGames")) return json({ response: { games: [{ appid: 620, name: "Portal 2", playtime_forever: 600, rtime_last_played: NOW - DAY }] } });
      expect(String(init?.body)).toContain('uid = ("620")');
      return json([{ uid: "620", game: { id: 72, name: "Portal 2" } }]);
    }) as unknown as typeof fetch;
    const result = await fetchSteamImport("mastene", false, { steamKey: "k", igdb, igdbTokens: tokens, fetchFn: fake, nowSeconds: NOW });
    expect(result.entries.map((e) => [e.media.title, e.status, e.progress])).toEqual([["Portal 2", "in_progress", 10]]);
    expect(calls.length).toBe(3);
  });

  it("explains how to fix a private profile", async () => {
    const fake = (() => json({ response: {} })) as unknown as typeof fetch;
    await expect(
      fetchSteamImport("76561197960287930", false, { steamKey: "k", igdb, igdbTokens: tokens, fetchFn: fake }),
    ).rejects.toThrow("Privacy Settings");
  });

  it("tries IGDB's old field name when the new one is refused", async () => {
    let igdbCalls = 0;
    const fake = ((url: string, init?: RequestInit) => {
      if (url.includes("GetOwnedGames")) return json({ response: { games: [{ appid: 620, playtime_forever: 5 }] } });
      igdbCalls += 1;
      if (String(init?.body).includes("external_game_source")) return json({ error: "bad field" }, 400);
      return json([{ uid: "620", game: { id: 72, name: "Portal 2" } }]);
    }) as unknown as typeof fetch;
    const result = await fetchSteamImport("76561197960287930", false, { steamKey: "k", igdb, igdbTokens: tokens, fetchFn: fake });
    expect(igdbCalls).toBe(2);
    expect(result.entries).toHaveLength(1);
  });
});

// Edge cases found in the Dec 2026 bug hunt.
describe("Steam edge cases", () => {
  it("parseSteamProfile: trailing slashes, spaces and things that aren't profiles", () => {
    expect(parseSteamProfile("  https://steamcommunity.com/profiles/76561198000000001///  ")).toEqual({ kind: "id", steamId: "76561198000000001" });
    expect(parseSteamProfile("")).toBeNull();
    expect(parseSteamProfile("a")).toBeNull(); // custom names are 2 to 32 long
    expect(parseSteamProfile("https://example.com/profiles/76561198000000001")).toBeNull();
    expect(parseSteamProfile("12345678901234567")).toEqual({ kind: "vanity", name: "12345678901234567" }); // not 7656...: a name
  });

  it("steamStatus: exactly 30 days ago still counts as playing, 30 days and 1 second is paused", () => {
    expect(steamStatus({ appid: 1, playtime_forever: 10, rtime_last_played: NOW - 30 * DAY }, NOW)).toBe("in_progress");
    expect(steamStatus({ appid: 1, playtime_forever: 10, rtime_last_played: NOW - 30 * DAY - 1 }, NOW)).toBe("paused");
    // Played but Steam lost the date: we can't say it's recent.
    expect(steamStatus({ appid: 1, playtime_forever: 10 }, NOW)).toBe("paused");
  });

  it("steamGamesOf: skips rows without a number appid, and an empty library is not private", () => {
    expect(steamGamesOf({ response: { games: [{ appid: "1" }, null, { appid: 2 }] } })).toEqual([{ appid: 2 }]);
    expect(steamGamesOf({ response: { game_count: 0, games: [] } })).toEqual([]);
    expect(steamGamesOf(null)).toBe("private");
  });

  it("igdbBySteamApp: ignores rows without a usable game, and non-list answers", () => {
    expect(igdbBySteamApp({ message: "error" }).size).toBe(0);
    expect(igdbBySteamApp([{ uid: "1", game: 42 }, { uid: 2, game: { id: 1, name: "X" } }, { uid: "3", game: { id: 3 } }]).size).toBe(0);
  });

  it("steamEntries: an empty library gives nothing, and a game without a name is listed by its app id", () => {
    expect(steamEntries([], new Map(), { includeUnplayed: true, nowSeconds: NOW })).toEqual({ entries: [], unmatched: [] });
    const result = steamEntries([{ appid: 77, playtime_forever: 5 }], new Map(), { includeUnplayed: false, nowSeconds: NOW });
    expect(result.unmatched).toEqual(["Steam app 77"]);
  });

  it("a game played 2 minutes is imported without progress (0.0 hours is no progress)", () => {
    const { entries } = steamEntries([{ appid: 1, name: "Short", playtime_forever: 2, rtime_last_played: NOW - DAY }], new Map([["1", { id: 11, name: "Short" }]]), {
      includeUnplayed: false,
      nowSeconds: NOW,
    });
    const input = toLogInput(entries[0]);
    expect(input.progress).toBeNull();
    expect(validateLogInput(input, "2025-12-01").ok).toBe(true);
  });

  it("buildExternalGamesQuery: drops ids that aren't whole numbers above 0", () => {
    const query = buildExternalGamesQuery([10, -1, 0, 2.5, Number.NaN, 20], "category");
    expect(query).toContain('uid = ("10","20");');
    expect(query).toContain("limit 2;");
  });
});
