import { describe, expect, it } from "vitest";
import { cleanMatchRequest, readMatchAnswer } from "./match";

describe("cleanMatchRequest", () => {
  it("only accepts a type and a short list of names", () => {
    expect(cleanMatchRequest({ type: "movie", items: [{ name: "Heat", year: 1995, author: null }, { name: "Up", year: null, author: null }] })?.items).toHaveLength(2);
    expect(cleanMatchRequest({ type: "book", items: [{ name: "Dune", year: 1965, author: "Frank Herbert" }] })?.type).toBe("book");
    expect(cleanMatchRequest({ type: "game", items: [{ name: "Heat", year: null, author: null }] })).toBeNull();
    expect(cleanMatchRequest({ type: "movie", items: [] })).toBeNull();
    expect(cleanMatchRequest({ type: "movie", items: Array.from({ length: 21 }, () => ({ name: "A", year: null, author: null })) })).toBeNull();
    expect(cleanMatchRequest({ type: "movie", items: [{ name: "Heat", year: "1995", author: null }] })).toBeNull();
    expect(cleanMatchRequest("nope")).toBeNull();
  });
});

// Bug hunt 2 (Dec 2026): ImportView read the answer with response.json()
// straight away. When the server (or Vercel) answered an HTML error page, the
// import stopped with "Unexpected token '<', "<!DOCTYPE "... is not valid JSON".
describe("readMatchAnswer", () => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  it("gives back the matches of a good answer", async () => {
    expect(await readMatchAnswer(json({ matches: [null, null] }))).toEqual([null, null]);
  });

  it("uses the route's own error message", async () => {
    await expect(readMatchAnswer(json({ error: "Send a type and up to 20 titles." }, 400))).rejects.toThrow(
      "Send a type and up to 20 titles.",
    );
  });

  it("an HTML error page gives a sentence for people, not a JSON error", async () => {
    const page = new Response("<!DOCTYPE html><h1>Gateway Timeout</h1>", { status: 504 });
    await expect(readMatchAnswer(page)).rejects.toThrow("Couldn't match the titles (error 504). Try again in a minute.");
  });

  it("a 200 answer without a list of matches is an error too", async () => {
    await expect(readMatchAnswer(json({}))).rejects.toThrow("Couldn't match the titles.");
    await expect(readMatchAnswer(json({ matches: "nope" }))).rejects.toThrow("Couldn't match the titles.");
  });
});
