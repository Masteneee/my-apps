// POST /api/import/match with { type: "movie" | "book", items: [{ name, year, author }] }
// (at most 20): answers { matches: [title or null, ...] } in the same order.
// Used by the FILE imports (Letterboxd, Goodreads): the browser reads the file
// itself and only sends names here, so the catalog keys stay on the server.
// Each name is one search, so this route has its own rate limit ("match").

import { pickGoodreadsMatch } from "@/lib/import/goodreads";
import { pickLetterboxdMatch } from "@/lib/import/letterboxd";
import { cleanMatchRequest, type MatchQuery } from "@/lib/import/match";
import type { MediaResult } from "@/lib/media/types";
import { rateLimitOrNull } from "@/lib/rate-limit";
import { getSourceEntries } from "@/lib/sources/server";

const NO_STORE = { "Cache-Control": "no-store" };

// Which catalog to search, and how to pick the right result, for each type.
const CATALOGS = {
  movie: { source: "tmdb", pick: pickLetterboxdMatch, query: (q: MatchQuery) => q.name },
  // The regex cuts a series note in brackets at the end: "The Way of Kings (The Stormlight
  // Archive, #1)" -> "The Way of Kings". Open Library's search doesn't know Goodreads'
  // series notes, so leaving them in would find nothing.
  book: { source: "openlibrary", pick: pickGoodreadsMatch, query: (q: MatchQuery) => q.name.replace(/\s*\([^)]*#[^)]*\)\s*$/, "") },
} as const;

export async function POST(request: Request) {
  const blocked = rateLimitOrNull(request, "match");
  if (blocked) return blocked;

  // A body that isn't JSON at all would make request.json() throw and crash the
  // route (a 500). .catch(() => null) turns it into null, which cleanMatchRequest
  // refuses like any other bad body, so the caller gets a clear 400 instead.
  const body = cleanMatchRequest(await request.json().catch(() => null));
  if (!body) return Response.json({ error: "Send a type and up to 20 titles." }, { status: 400, headers: NO_STORE });

  const catalog = CATALOGS[body.type];
  const entry = getSourceEntries().find((e) => e.adapter.source === catalog.source);
  if (!entry) return Response.json({ error: "That search isn't set up on the server." }, { status: 500, headers: NO_STORE });

  // One search per title, all at the same time (20 at most, and cached for an hour).
  // A search that fails just counts as "no match" for that title.
  const options = { types: [body.type], limit: 10 };
  const matches = await Promise.all(
    body.items.map(async (item): Promise<MediaResult | null> => {
      const query = catalog.query(item);
      try {
        return catalog.pick(item, await entry.adapter.search(query, options));
      } catch {
        // The live search failed (down, timeout). Try the saved sample instead, if
        // this source has one; if that fails too, .catch(() => []) means "no results",
        // so one bad title never makes the whole batch fail.
        if (!entry.fallback) return null;
        return catalog.pick(item, await entry.fallback.search(query, options).catch(() => []));
      }
    }),
  );
  return Response.json({ matches }, { headers: NO_STORE });
}
