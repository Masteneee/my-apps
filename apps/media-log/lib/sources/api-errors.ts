// Turns a failed answer from our own /api routes into a sentence for people.
//
// Our routes answer errors as JSON like { "error": "Too many requests. Wait 20
// seconds and try again." } (see lib/rate-limit.ts). If the answer has such a
// message we show it; otherwise we fall back to the status code.

export async function searchErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown };
    if (typeof body.error === "string" && body.error.trim()) return body.error;
  } catch {
    // Not JSON (for example an HTML error page): use the fallback below.
  }
  return `Search failed (error ${response.status}).`;
}
