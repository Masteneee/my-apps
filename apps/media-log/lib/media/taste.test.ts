import { describe, expect, it } from "vitest";
import type { LogWithMedia } from "./types";
import { tasteMatch, tasteSentence, tasteWord } from "./taste";

let count = 0;
function rated(user: string, item: string, rating: number | null, day = "2026-03-10"): LogWithMedia {
  count += 1;
  return {
    id: `log-${count}`,
    user_id: user,
    media_item_id: `item-${item}`,
    status: "completed",
    rating,
    progress: null,
    progress_unit: null,
    review_text: null,
    started_at: null,
    finished_at: day,
    rewatch: false,
    created_at: `${day}T12:00:00.000Z`,
    media: { id: `item-${item}`, type: "movie", source: "tmdb", source_id: item, title: item, year: null, cover_url: null, creators: [], total_units: null, genres: [], cached_at: `${day}T12:00:00.000Z` },
  };
}

describe("tasteMatch", () => {
  it("needs 5 titles you both rated", () => {
    const me = ["A", "B", "C", "D"].map((t) => rated("me", t, 4));
    const them = [...["A", "B", "C", "D"].map((t) => rated("them", t, 4)), rated("them", "E", 3)];
    const m = tasteMatch(me, them);
    expect(m).toEqual({ status: "not-enough", shared: 4 });
    expect(tasteSentence(m)).toBe("Rate 1 more title you both logged to see how your taste compares.");
  });

  it("turns the average gap into a percentage and lists the biggest disagreements", () => {
    const me = [rated("me", "A", 5), rated("me", "B", 4), rated("me", "C", 1), rated("me", "D", 3), rated("me", "E", 2)];
    const them = [rated("them", "A", 5), rated("them", "B", 4), rated("them", "C", 5), rated("them", "D", 1), rated("them", "E", 2.5)];
    // Gaps: 0, 0, 4, 2, 0.5 -> average 1.3 -> 100 × (1 - 1.3 / 4.5) = 71.1
    const m = tasteMatch(me, them);
    expect(m.status).toBe("ok");
    if (m.status !== "ok") return;
    expect(m.percent).toBe(71);
    expect(m.disagreements.map((d) => d.item.title)).toEqual(["C", "D"]);
    expect(m.agreements).toBe(2);
    expect(tasteWord(m.percent)).toBe("Close");
    expect(tasteSentence(m)).toBe("Based on 5 titles you both rated. You gave the same stars to 2 titles.");
  });

  it("uses each person's newest rating and skips unrated logs", () => {
    const me = [
      rated("me", "A", 1, "2026-01-01"),
      rated("me", "A", 5, "2026-06-01"), // changed my mind: 5 counts
      ...["B", "C", "D", "E"].map((t) => rated("me", t, 3)),
      rated("me", "F", null),
    ];
    const them = [...["A", "B", "C", "D", "E"].map((t) => rated("them", t, t === "A" ? 5 : 3)), rated("them", "F", 2)];
    const m = tasteMatch(me, them);
    expect(m).toMatchObject({ status: "ok", shared: 5, percent: 100, disagreements: [] });
  });

  it("has a word for each range", () => {
    expect([90, 75, 55, 20].map(tasteWord)).toEqual(["Taste twins", "Close", "Some overlap", "Opposites"]);
  });
});
