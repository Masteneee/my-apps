// POST /api/media/cache  {"type":"movie","source":"tmdb","sourceId":"438631"}
// Saves a title into the shared media_items table, with the title, year and
// cover that the SOURCE gives, never ones sent by the browser.
// Why: see lib/media/cache-item.ts ("cache poisoning").
//
// Answers:
// 200 {item}  saved (or already there)
// 400 wrong body, 401 not logged in, 404 the source doesn't know the title,
// 429 too many calls, 501 the server has no secret key yet (the browser then
// falls back to the old way; see docs/SETUP-NEEDED.md).

import { cacheMediaItem, parseCacheRequest } from "@/lib/media/cache-item";
import type { MediaItem } from "@/lib/media/types";
import { rateLimitOrNull } from "@/lib/rate-limit";
import { getTitleDetails } from "@/lib/sources/server";
import { getAdminClient } from "@/lib/supabase/admin";

const MEDIA_COLUMNS = "id, type, source, source_id, title, year, cover_url, creators, total_units, genres, cached_at";
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const blocked = rateLimitOrNull(request, "cache");
  if (blocked) return blocked;

  const admin = getAdminClient();
  if (!admin) return Response.json({ error: "Not set up on this server." }, { status: 501, headers: noStore });

  // Who is asking? The browser sends its login token; Supabase checks it.
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const user = token ? (await admin.auth.getUser(token)).data.user : null;
  if (!user) return Response.json({ error: "Log in to save a title." }, { status: 401, headers: noStore });

  const ref = parseCacheRequest(await request.json().catch(() => null));
  if (!ref) return Response.json({ error: "Wrong title." }, { status: 400, headers: noStore });

  const outcome = await cacheMediaItem(ref, {
    async findExisting(r) {
      const { data } = await admin
        .from("media_items")
        .select(MEDIA_COLUMNS)
        .eq("source", r.source)
        .eq("type", r.type)
        .eq("source_id", r.sourceId)
        .maybeSingle();
      return (data as MediaItem | null) ?? null;
    },
    async fetchFromSource(r) {
      return (await getTitleDetails(r))?.media ?? null;
    },
    async insert(fields) {
      const { data, error } = await admin.from("media_items").insert(fields).select(MEDIA_COLUMNS).single();
      // 23505 = the unique rule: someone saved the same title just now.
      return { item: (data as MediaItem | null) ?? null, duplicate: error?.code === "23505" };
    },
  });

  if (!outcome.ok) return Response.json({ error: outcome.error }, { status: outcome.status, headers: noStore });
  return Response.json({ item: outcome.item }, { headers: noStore });
}
