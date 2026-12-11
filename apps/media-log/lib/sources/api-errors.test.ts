import { describe, expect, it } from "vitest";
import { searchErrorMessage } from "./api-errors";

describe("searchErrorMessage", () => {
  it("uses the route's own message when there is one", async () => {
    const response = Response.json({ error: "Too many requests. Wait 12 seconds and try again." }, { status: 429 });
    expect(await searchErrorMessage(response)).toBe("Too many requests. Wait 12 seconds and try again.");
  });

  it("falls back to the status code for anything else", async () => {
    expect(await searchErrorMessage(new Response("<html>oops</html>", { status: 500 }))).toBe("Search failed (error 500).");
    expect(await searchErrorMessage(Response.json({}, { status: 502 }))).toBe("Search failed (error 502).");
  });
});
