// Poster tint: the title page takes on the main colour of its poster, like the
// room glowing with the colour of the film on screen.
//
// How: the Poster component draws the loaded cover very small (16 x 16 pixels)
// on an invisible <canvas>, reads those 256 pixels, and hands them to
// posterColor() below. That's pure maths on numbers, so it's easy to test.

export type Rgb = { r: number; g: number; b: number };

/**
 * The main colour of a picture, from its pixels as [r, g, b, a, r, g, b, a, ...]
 * (the format canvas getImageData() gives). Returns null if there's nothing
 * usable (an all-black, all-white or see-through picture).
 *
 * A plain average of a colourful poster comes out muddy brown, so:
 * - nearly black, nearly white and see-through pixels are skipped (borders, text);
 * - colourful pixels count more than grey ones (their "saturation" is the weight).
 */
export function posterColor(pixels: ArrayLike<number>): Rgb | null {
  let r = 0;
  let g = 0;
  let b = 0;
  let total = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [pr, pg, pb, alpha] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
    if (alpha < 128) continue;
    const max = Math.max(pr, pg, pb);
    const min = Math.min(pr, pg, pb);
    if (max < 28 || min > 235) continue; // nearly black or nearly white
    // Saturation from 0 (grey) to 1 (pure colour). +0.1 so grey still counts a little.
    const weight = (max - min) / max + 0.1;
    r += pr * weight;
    g += pg * weight;
    b += pb * weight;
    total += weight;
  }
  if (total === 0) return null;
  return { r: Math.round(r / total), g: Math.round(g / total), b: Math.round(b / total) };
}

/** "rgb(12 34 56)": the form CSS expects in a custom property. */
export function rgbToCss({ r, g, b }: Rgb): string {
  return `rgb(${r} ${g} ${b})`;
}
