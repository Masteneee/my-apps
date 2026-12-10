// GET /api/import/steam?profile=...&unplayed=1: your Steam games + hours,
// matched to IGDB games (lib/import/steam.ts). Needs STEAM_API_KEY and the
// IGDB keys in .env.local; without them it answers which ones are missing.
// ?demo=1 answers a made-up library from the saved samples (no keys needed).

import { demoSteamImport } from "@/lib/import/steam";
import { sampleCatalog } from "@/lib/sources/catalog";
import { getSteamImport, steamMissingKeys } from "@/lib/sources/server";
import { SourceError } from "@/lib/sources/shared";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("demo") === "1") {
    return Response.json({ ...demoSteamImport(sampleCatalog(), Math.floor(Date.now() / 1000)), demo: true }, { headers: NO_STORE });
  }
  const missing = steamMissingKeys();
  if (missing.length > 0) return Response.json({ missingKeys: missing }, { status: 503, headers: NO_STORE });
  try {
    const result = await getSteamImport(params.get("profile") ?? "", params.get("unplayed") === "1");
    return Response.json({ ...result, demo: false }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof SourceError ? err.message : "Something went wrong while reading your Steam library.";
    return Response.json({ error: message }, { status: 502, headers: NO_STORE });
  }
}
