import { describe, expect, it } from "vitest";
import { skyFor, skyPhase } from "./sky";

describe("sky band", () => {
  it("names the part of the day", () => {
    expect(skyPhase(3)).toBe("night");
    expect(skyPhase(6)).toBe("dawn");
    expect(skyPhase(12)).toBe("day");
    expect(skyPhase(18)).toBe("dusk");
    expect(skyPhase(21)).toBe("evening");
    expect(skyPhase(23)).toBe("night");
  });

  it("puts the sun low at both ends of the day and highest in the middle", () => {
    const morning = skyFor(6, 30);
    const noon = skyFor(13, 30);
    const late = skyFor(20, 30);
    expect(noon.y).toBeLessThan(morning.y); // smaller y = higher up
    expect(noon.y).toBeLessThan(late.y);
    expect(morning.x).toBeLessThan(noon.x);
    expect(noon.x).toBeLessThan(late.x);
  });

  it("shows the moon at night and the sun by day", () => {
    expect(skyFor(2).moon).toBe(true);
    expect(skyFor(21, 30).moon).toBe(true);
    expect(skyFor(10).moon).toBe(false);
  });

  it("keeps the sun inside the band", () => {
    for (let hour = 0; hour < 24; hour++) {
      const { x, y } = skyFor(hour, 59);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
  });
});
