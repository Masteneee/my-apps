import { describe, expect, it } from "vitest";
import { cleanMatchRequest } from "./match";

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
