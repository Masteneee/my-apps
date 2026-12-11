// GET /api/news?title=Frieren&type=anime: recent headlines about a title, for
// its page. Runs on the server because browsers block reading another site's
// RSS directly (CORS), and so Vercel can cache the answer for everyone.
// The work is in lib/sources/news.ts.

import { fetchNews } from "@/lib/sources/news";
import { samplesForced } from "@/lib/sources/setup";
import { MEDIA_TYPES, type MediaType } from "@/lib/media/types";
import { rateLimitOrNull } from "@/lib/rate-limit";

export async function GET(request: Request) {
  // Too many calls from this visitor in the last minute? Answer 429 (see lib/rate-limit.ts).
  const blocked = rateLimitOrNull(request, "news");
  if (blocked) return blocked;

  const params = new URL(request.url).searchParams;
  const title = (params.get("title") ?? "").trim();
  const type = params.get("type") ?? "";
  if (!title || title.length > 200 || !(MEDIA_TYPES as readonly string[]).includes(type)) {
    return Response.json({ articles: [], mode: "offline", error: "Wrong address." }, { status: 400 });
  }
  const forceOff = samplesForced({ MEDIA_LOG_USE_SAMPLES: process.env.MEDIA_LOG_USE_SAMPLES });
  const news = await fetchNews(title, type as MediaType, { forceOff });
  return Response.json(news, {
    // News changes during the day: browser 10 minutes, Vercel's CDN 3 hours.
    // Offline: no-store, so it tries again next time.
    headers: { "Cache-Control": news.mode === "live" ? "public, max-age=600, s-maxage=10800" : "no-store" },
  });
}
