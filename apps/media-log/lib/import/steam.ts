// Steam import: the games you OWN and how many hours you played each.
//
// How it works, in 3 calls (all on the server, because the key is secret):
// 1. Your profile -> your SteamID (a 17-digit number). A custom profile name
//    ("steamcommunity.com/id/mastene") needs Steam's ResolveVanityURL first.
// 2. Steam's GetOwnedGames: every game, with minutes played. Only works when
//    your profile AND "Game details" are public (Steam privacy settings).
// 3. Steam's game ids aren't IGDB's, and our games come from IGDB. IGDB keeps
//    a table of "this IGDB game = that Steam app" (external_games), so we ask
//    it which IGDB game each Steam app is. Games IGDB doesn't know are listed
//    as "couldn't match" instead of guessed.
//
// What Steam can't tell us: ratings (Steam has none) or whether you FINISHED a
// game. So: played in the last 30 days = "Playing"; played before that =
// "Paused" (we can't know you finished it; change it on the game's page);
// never played = "Want to play" (only if you tick that box). Hours become progress.
//
// Tested in steam.test.ts with saved answers (no live calls).

import { igdbGameToMediaResult, IGDB_KEY_HINT, type IgdbCredentials, type IgdbGame, type TokenProvider } from "../sources/igdb";
import { fetchJson, SourceError } from "../sources/shared";
import type { LogStatus, MediaResult } from "../media/types";
import type { ImportEntry } from "./plan";

export const STEAM_API = "https://api.steampowered.com";
export const IGDB_EXTERNAL_GAMES_URL = "https://api.igdb.com/v4/external_games";
const DAY_SECONDS = 24 * 60 * 60;

/** One game from GetOwnedGames. Times are in MINUTES; dates in Unix SECONDS. */
export type SteamGame = {
  appid: number;
  name?: string;
  playtime_forever?: number;
  rtime_last_played?: number;
};

/** What the person typed -> a SteamID64, a custom name to look up, or nothing usable. */
export type SteamProfileInput = { kind: "id"; steamId: string } | { kind: "vanity"; name: string } | null;

export function parseSteamProfile(text: string): SteamProfileInput {
  const value = text.trim().replace(/\/+$/, "");
  const profiles = /steamcommunity\.com\/profiles\/(\d{17})$/i.exec(value);
  if (profiles) return { kind: "id", steamId: profiles[1] };
  const custom = /steamcommunity\.com\/id\/([A-Za-z0-9_-]{2,32})$/i.exec(value);
  if (custom) return { kind: "vanity", name: custom[1] };
  if (/^7656\d{13}$/.test(value)) return { kind: "id", steamId: value }; // every SteamID64 starts with 7656
  if (/^[A-Za-z0-9_-]{2,32}$/.test(value)) return { kind: "vanity", name: value };
  return null;
}

/** GetOwnedGames' answer -> the games list. `{response: {}}` (no list) = the games are private. */
export function steamGamesOf(json: unknown): SteamGame[] | "private" {
  const response = (json as { response?: { games?: unknown } } | null)?.response;
  if (!response || !Array.isArray(response.games)) return "private";
  return response.games.filter((g): g is SteamGame => typeof (g as SteamGame)?.appid === "number");
}

/** The status rule from the top of this file. `now` in seconds, so tests can fix it. */
export function steamStatus(game: SteamGame, nowSeconds: number): LogStatus {
  const minutes = game.playtime_forever ?? 0;
  if (minutes <= 0) return "planned";
  const last = game.rtime_last_played ?? 0;
  return last > 0 && nowSeconds - last <= 30 * DAY_SECONDS ? "in_progress" : "paused";
}

/** IGDB's external_games answer -> "Steam app id" => the IGDB game. */
export function igdbBySteamApp(json: unknown): Map<string, IgdbGame> {
  const map = new Map<string, IgdbGame>();
  if (!Array.isArray(json)) return map;
  for (const row of json as { uid?: string; game?: IgdbGame }[]) {
    if (typeof row?.uid === "string" && row.game && typeof row.game.id === "number" && typeof row.game.name === "string") {
      if (!map.has(row.uid)) map.set(row.uid, row.game);
    }
  }
  return map;
}

export type SteamImport = {
  entries: ImportEntry[];
  /** Steam games IGDB didn't know (shown by name, never guessed). */
  unmatched: string[];
};

/** Puts the pieces together: Steam's list + IGDB's matches -> import entries. */
export function steamEntries(
  games: readonly SteamGame[],
  matches: ReadonlyMap<string, IgdbGame | MediaResult>,
  { includeUnplayed, nowSeconds }: { includeUnplayed: boolean; nowSeconds: number },
): SteamImport {
  const entries: ImportEntry[] = [];
  const unmatched: string[] = [];
  // Most played first, so the preview starts with the games you care about.
  const sorted = [...games].sort((a, b) => (b.playtime_forever ?? 0) - (a.playtime_forever ?? 0));
  for (const game of sorted) {
    const status = steamStatus(game, nowSeconds);
    if (status === "planned" && !includeUnplayed) continue;
    const match = matches.get(String(game.appid));
    if (!match) {
      unmatched.push(game.name ?? `Steam app ${game.appid}`);
      continue;
    }
    const media = "sourceId" in match ? match : igdbGameToMediaResult(match);
    entries.push({
      media,
      status,
      rating: null, // Steam has no ratings
      progress: (game.playtime_forever ?? 0) / 60, // minutes -> hours (cleanEntry rounds to 0.1)
      finishedAt: null,
      rewatch: false,
    });
  }
  return { entries, unmatched };
}

/** The IGDB query for up to 500 Steam app ids at once. Ids are numbers, so nothing can be injected. */
export function buildExternalGamesQuery(appIds: readonly number[], sourceField: "category" | "external_game_source"): string {
  const uids = appIds.filter((id) => Number.isInteger(id) && id > 0).map((id) => `"${id}"`);
  return [
    "fields uid,game.id,game.name,game.first_release_date,game.summary,game.cover.image_id,game.genres.name,game.themes.name,game.involved_companies.developer,game.involved_companies.company.name;",
    // 1 = Steam in IGDB's list of stores. IGDB renamed this field in 2025
    // ("category" -> "external_game_source"), so we try both (see below).
    `where ${sourceField} = 1 & uid = (${uids.join(",")});`,
    `limit ${uids.length};`,
  ].join("\n");
}

export type SteamDeps = {
  steamKey: string;
  igdb: IgdbCredentials;
  igdbTokens: TokenProvider;
  fetchFn?: typeof fetch;
  nowSeconds?: number;
};

const STEAM_HINT = "STEAM_API_KEY";

async function steamCall(fetchFn: typeof fetch, path: string, params: Record<string, string>, key: string): Promise<unknown> {
  const query = new URLSearchParams({ ...params, key, format: "json" });
  // Steam answers 403 for a wrong key.
  return fetchJson(fetchFn, `${STEAM_API}${path}?${query.toString()}`, { headers: { accept: "application/json" } }, {
    label: "Steam",
    refusedStatuses: [401, 403],
    keyHint: STEAM_HINT,
  });
}

/** Steps 1 to 3 from the top of the file. Throws a SourceError written for people. */
export async function fetchSteamImport(profile: string, includeUnplayed: boolean, deps: SteamDeps): Promise<SteamImport> {
  const fetchFn = deps.fetchFn ?? fetch;
  const parsed = parseSteamProfile(profile);
  if (!parsed) throw new SourceError("Paste your Steam profile link, or your SteamID (17 digits).", "bad-answer");

  // 1. A custom name -> the SteamID.
  let steamId = parsed.kind === "id" ? parsed.steamId : "";
  if (parsed.kind === "vanity") {
    const json = (await steamCall(fetchFn, "/ISteamUser/ResolveVanityURL/v1/", { vanityurl: parsed.name }, deps.steamKey)) as {
      response?: { success?: number; steamid?: string };
    };
    if (json.response?.success !== 1 || !json.response.steamid) {
      throw new SourceError(`Steam has no profile called "${parsed.name}". Paste the link from your profile page instead.`, "server");
    }
    steamId = json.response.steamid;
  }

  // 2. The games.
  const owned = steamGamesOf(
    await steamCall(fetchFn, "/IPlayerService/GetOwnedGames/v1/", { steamid: steamId, include_appinfo: "1", include_played_free_games: "1" }, deps.steamKey),
  );
  if (owned === "private") {
    throw new SourceError(
      "Steam won't show this profile's games. On Steam: Profile > Edit Profile > Privacy Settings, set My profile and Game details to Public, then try again.",
      "refused",
    );
  }
  const wanted = owned.filter((g) => includeUnplayed || (g.playtime_forever ?? 0) > 0);

  // 3. Which IGDB game is each Steam app? 500 at a time (IGDB's maximum).
  const token = await deps.igdbTokens.get();
  const askIgdb = (body: string) =>
    fetchJson(
      fetchFn,
      IGDB_EXTERNAL_GAMES_URL,
      {
        method: "POST",
        headers: { "client-id": deps.igdb.clientId, authorization: `Bearer ${token}`, accept: "application/json", "content-type": "text/plain" },
        body,
      },
      { label: "IGDB", keyHint: IGDB_KEY_HINT },
    );
  const matches = new Map<string, IgdbGame>();
  for (let i = 0; i < wanted.length; i += 500) {
    const ids = wanted.slice(i, i + 500).map((g) => g.appid);
    let json: unknown;
    try {
      json = await askIgdb(buildExternalGamesQuery(ids, "external_game_source"));
    } catch (err) {
      // An older IGDB answers 400 to the new field name: try the old one.
      if (!(err instanceof SourceError && err.kind === "server")) throw err;
      json = await askIgdb(buildExternalGamesQuery(ids, "category"));
    }
    for (const [uid, game] of igdbBySteamApp(json)) matches.set(uid, game);
  }

  return steamEntries(wanted, matches, { includeUnplayed, nowSeconds: deps.nowSeconds ?? Math.floor(Date.now() / 1000) });
}

/**
 * DEMO: a made-up Steam library using the saved IGDB sample games, so the page
 * can be tried with no keys. Steam app ids are the real ones for these games.
 */
export function demoSteamImport(catalog: readonly MediaResult[], nowSeconds: number): SteamImport {
  const byTitle = (title: string) => catalog.find((m) => m.type === "game" && m.title === title);
  const library: [appid: number, title: string, minutes: number, daysAgo: number][] = [
    [367520, "Hollow Knight", 1890, 3],
    [753640, "Outer Wilds", 1320, 200],
    [1145360, "Hades", 2650, 90],
    [413150, "Stardew Valley", 5400, 12],
    [292030, "The Witcher 3: Wild Hunt", 0, 0],
    [1245620, "Elden Ring", 640, 400],
    [99999999, "A game IGDB doesn't know", 75, 50],
  ];
  const games: SteamGame[] = library.map(([appid, name, minutes, daysAgo]) => ({
    appid,
    name,
    playtime_forever: minutes,
    rtime_last_played: minutes > 0 ? nowSeconds - daysAgo * DAY_SECONDS : 0,
  }));
  const matches = new Map<string, MediaResult>();
  for (const [appid, title] of library) {
    const media = byTitle(title);
    if (media) matches.set(String(appid), media);
  }
  return steamEntries(games, matches, { includeUnplayed: true, nowSeconds });
}
