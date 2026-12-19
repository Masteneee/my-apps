import { describe, expect, it } from "vitest";
import {
  focusAfterMove,
  focusAfterRemoval,
  focusStillIdle,
  heatmapSummary,
  importProgressAnnouncement,
  moveAnnouncement,
  ratingHistogramLabel,
  ratingWords,
} from "./a11y";

describe("ratingWords", () => {
  it("says the rating as words", () => {
    expect(ratingWords(3.5)).toBe("3.5 out of 5 stars");
  });
});

describe("focusAfterRemoval", () => {
  it("moves to the next item", () => {
    expect(focusAfterRemoval(["a", "b", "c"], 0)).toBe("b");
    expect(focusAfterRemoval(["a", "b", "c"], 1)).toBe("c");
  });
  it("moves to the one before when the last item goes", () => {
    expect(focusAfterRemoval(["a", "b", "c"], 2)).toBe("b");
  });
  it("gives null when the list is now empty", () => {
    expect(focusAfterRemoval(["a"], 0)).toBeNull();
  });
});

describe("focusAfterMove", () => {
  it("keeps the same button in the middle of the list", () => {
    expect(focusAfterMove(2, 5, "up")).toBe("up");
    expect(focusAfterMove(2, 5, "down")).toBe("down");
  });
  it("switches to the other button at the top and bottom (where the pressed one turns off)", () => {
    expect(focusAfterMove(0, 5, "up")).toBe("down");
    expect(focusAfterMove(4, 5, "down")).toBe("up");
  });
});

describe("moveAnnouncement", () => {
  it("counts from 1, like the numbers on screen", () => {
    expect(moveAnnouncement("Dune", 1, 5)).toBe("Dune is now number 2 of 5.");
  });
});

describe("importProgressAnnouncement", () => {
  it("only changes at each quarter, so it isn't read for every title", () => {
    const texts = new Set(Array.from({ length: 300 }, (_, done) => importProgressAnnouncement(done, 300)));
    expect([...texts]).toEqual([
      "Importing 300 titles: 0% done.",
      "Importing 300 titles: 25% done.",
      "Importing 300 titles: 50% done.",
      "Importing 300 titles: 75% done.",
    ]);
  });
  it("handles one title and an empty import", () => {
    expect(importProgressAnnouncement(0, 1)).toBe("Importing 1 title: 0% done.");
    expect(importProgressAnnouncement(0, 0)).toBe("Importing...");
  });
});

describe("ratingHistogramLabel", () => {
  it("lists the bars that have ratings, best first", () => {
    const buckets = [
      { rating: 1, count: 1 },
      { rating: 3.5, count: 0 },
      { rating: 5, count: 2 },
    ];
    expect(ratingHistogramLabel(buckets)).toBe("3 ratings: 2 at 5 stars, 1 at 1 star.");
  });
  it("works with no ratings", () => {
    expect(ratingHistogramLabel([{ rating: 4, count: 0 }])).toBe("0 ratings.");
  });
});

describe("heatmapSummary", () => {
  it("counts titles and days, skipping future days", () => {
    const days = [
      { count: 2, future: false },
      { count: 0, future: false },
      { count: 1, future: false },
      { count: 5, future: true },
    ];
    expect(heatmapSummary(days)).toBe("3 titles on 2 different days.");
  });
  it("says so when nothing was logged", () => {
    expect(heatmapSummary([{ count: 0, future: false }])).toBe("Nothing logged in these weeks.");
  });
});

describe("focusStillIdle", () => {
  const body = "body";
  it("is true when focus is still on the pressed button", () => {
    expect(focusStillIdle("remove-1", body, ["remove-1"])).toBe(true);
  });
  it("is true when focus fell to the page body or nowhere", () => {
    expect(focusStillIdle(body, body, ["remove-1"])).toBe(true);
    expect(focusStillIdle(null, body, [])).toBe(true);
  });
  it("is false when the user moved somewhere else meanwhile", () => {
    expect(focusStillIdle("search-box", body, ["remove-1"])).toBe(false);
  });
  it("ignores a missing (null) allowed element", () => {
    expect(focusStillIdle("search-box", body, [null])).toBe(false);
  });
});
