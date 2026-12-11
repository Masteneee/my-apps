import { describe, expect, it } from "vitest";
import { posterColor, rgbToCss } from "./tint";

/** Builds the pixel array canvas would give for a list of [r, g, b] pixels. */
function pixels(...colors: [number, number, number][]): number[] {
  return colors.flatMap(([r, g, b]) => [r, g, b, 255]);
}

describe("posterColor", () => {
  it("returns the colour of a one-colour poster", () => {
    expect(posterColor(pixels([200, 40, 30], [200, 40, 30]))).toEqual({ r: 200, g: 40, b: 30 });
  });

  it("skips black borders and white text", () => {
    expect(posterColor(pixels([0, 0, 0], [255, 255, 255], [30, 90, 200]))).toEqual({ r: 30, g: 90, b: 200 });
  });

  it("lets colourful pixels win over grey ones", () => {
    const color = posterColor(pixels([128, 128, 128], [128, 128, 128], [220, 30, 30]))!;
    // A plain average would give r = 159; the weighting pulls it toward the red.
    expect(color.r).toBeGreaterThan(190);
    expect(color.g).toBeLessThan(60);
  });

  it("ignores see-through pixels", () => {
    expect(posterColor([255, 0, 0, 0, 0, 120, 60, 255])).toEqual({ r: 0, g: 120, b: 60 });
  });

  it("gives null when nothing is usable", () => {
    expect(posterColor(pixels([0, 0, 0], [250, 250, 250]))).toBeNull();
    expect(posterColor([])).toBeNull();
  });
});

describe("rgbToCss", () => {
  it("writes the CSS form", () => {
    expect(rgbToCss({ r: 12, g: 34, b: 56 })).toBe("rgb(12 34 56)");
  });
});
