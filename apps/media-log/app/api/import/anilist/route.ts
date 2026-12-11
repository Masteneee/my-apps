// GET /api/import/anilist?user=NAME: that AniList user's anime and manga lists,
// already converted to our words (lib/import/anilist.ts). AniList needs no key;
// we still go through our server so the browser only ever talks to one place.
// ?demo=1 answers a made-up list from the saved samples (works offline).

import { cleanAniListUsername, demoAniListImport, fetchAniListImport } from "@/lib/import/anilist";
import { SourceError } from "@/lib/sources/shared";
import aniListSample from "@/lib/sources/samples/anilist-search.json";
import { rateLimitOrNull } from "@/lib/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" }; // someone's list changes all the time

export async function GET(request: Request) {
  // Too many calls from this visitor in the last minute? Answer 429 (see lib/rate-limit.ts).
  const blocked = rateLimitOrNull(request, "import");
  if (blocked) return blocked;

  const params = new URL(request.url).searchParams;
  if (params.get("demo") === "1") return Response.json({ entries: demoAniListImport(aniListSample), demo: true }, { headers: NO_STORE });

  const user = cleanAniListUsername(params.get("user") ?? "");
  if (!user) return Response.json({ error: "Type your AniList username (letters, digits and _)." }, { status: 400, headers: NO_STORE });
  try {
    return Response.json({ entries: await fetchAniListImport(user), demo: false }, { headers: NO_STORE });
  } catch (err) {
    const message = err instanceof SourceError ? err.message : "Something went wrong while reading your AniList lists.";
    return Response.json({ error: message }, { status: 502, headers: NO_STORE });
  }
}
