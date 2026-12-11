// GET /api/details?type=anime&id=anilist-154587: everything about one title,
// as JSON, for its page. Runs on the server so the TMDB/IGDB keys stay secret
// (same reason as /api/search). The work is in lib/sources/details.ts.

import { parseMediaItemParams } from "@/lib/media/links";
import { getTitleDetails } from "@/lib/sources/server";
import { rateLimitOrNull } from "@/lib/rate-limit";

export async function GET(request: Request) {
  // Too many calls from this visitor in the last minute? Answer 429 (see lib/rate-limit.ts).
  const blocked = rateLimitOrNull(request, "details");
  if (blocked) return blocked;

  const params = new URL(request.url).searchParams;
  // Same "<source>-<id>" format as the page address, so the page can pass its own params.
  const ref = parseMediaItemParams(params.get("type") ?? "", params.get("id") ?? "");
  if (!ref) return Response.json({ details: null, error: "Wrong address." }, { status: 400 });
  const details = await getTitleDetails(ref);
  return Response.json(
    { details },
    // Live answers: browser 5 minutes, Vercel's CDN 1 day (a synopsis rarely changes).
    // Samples or nothing: no-store, so adding a key shows the real page at once.
    { headers: { "Cache-Control": details?.mode === "live" ? "public, max-age=300, s-maxage=86400" : "no-store" } },
  );
}
