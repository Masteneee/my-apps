// GET /api/browse?tags=mecha,space&types=anime,manga: popular AniList titles
// with ALL those tags (no search text needed). Other sources are browsed in the
// browser from what we already have (the samples + logged items), see lib/media/browse.ts.

import { browseAniList } from "@/lib/sources/anilist-browse";
import { TAGS, type Tag } from "@/lib/media/tags";
import { samplesForced } from "@/lib/sources/setup";
import { rateLimitOrNull } from "@/lib/rate-limit";

export async function GET(request: Request) {
  // Too many calls from this visitor in the last minute? Answer 429 (see lib/rate-limit.ts).
  const blocked = rateLimitOrNull(request, "browse");
  if (blocked) return blocked;

  const params = new URL(request.url).searchParams;
  // Only real tag names get through (anything else is dropped).
  const tags = (params.get("tags") ?? "").split(",").filter((t): t is Tag => (TAGS as readonly string[]).includes(t));
  const types = (params.get("types") ?? "anime,manga").split(",");
  if (samplesForced({ MEDIA_LOG_USE_SAMPLES: process.env.MEDIA_LOG_USE_SAMPLES })) return Response.json({ results: [] });
  const [anime, manga] = await Promise.all([
    types.includes("anime") ? browseAniList("anime", tags) : [],
    types.includes("manga") ? browseAniList("manga", tags) : [],
  ]);
  return Response.json(
    { results: [...anime, ...manga] },
    // Popular lists change slowly: browser 10 minutes, Vercel's CDN 1 day.
    { headers: { "Cache-Control": anime.length + manga.length > 0 ? "public, max-age=600, s-maxage=86400" : "no-store" } },
  );
}
