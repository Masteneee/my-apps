// POST /api/import/letterboxd with { films: [{ name, year }] } (at most 20):
// answers { matches: [film or null, ...] } in the same order.
// The browser reads your Letterboxd CSV itself; only names and years come here,
// so the TMDB key stays on the server. Each name is one TMDB search, so this
// route has its own rate limit (lib/rate-limit.ts, "letterboxd").

import { cleanMatchRequest, pickLetterboxdMatch } from "@/lib/import/letterboxd";
import type { MediaResult } from "@/lib/media/types";
import { rateLimitOrNull } from "@/lib/rate-limit";
import { getSourceEntries } from "@/lib/sources/server";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const blocked = rateLimitOrNull(request, "letterboxd");
  if (blocked) return blocked;

  const films = cleanMatchRequest(await request.json().catch(() => null));
  if (!films) return Response.json({ error: "Send up to 20 films as { name, year }." }, { status: 400, headers: NO_STORE });

  const tmdb = getSourceEntries().find((entry) => entry.adapter.source === "tmdb");
  if (!tmdb) return Response.json({ error: "Movie search isn't set up on the server." }, { status: 500, headers: NO_STORE });

  // One search per film, all at the same time (20 at most, and cached for an hour).
  // A search that fails just counts as "no match" for that film.
  const options = { types: ["movie" as const], limit: 10 };
  const matches = await Promise.all(
    films.map(async (film): Promise<MediaResult | null> => {
      try {
        return pickLetterboxdMatch(film, await tmdb.adapter.search(film.name, options));
      } catch {
        if (!tmdb.fallback) return null;
        return pickLetterboxdMatch(film, await tmdb.fallback.search(film.name, options).catch(() => []));
      }
    }),
  );
  return Response.json({ matches }, { headers: NO_STORE });
}
