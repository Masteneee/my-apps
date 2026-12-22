import { describe, expect, it } from 'vitest';
import { DEMOS, NAME_TO_CSS, colourName, rayleighRelativeToRed, sliderValueText } from './demos';

describe('rayleighRelativeToRed', () => {
  it('is exactly 1 for red itself', () => {
    expect(rayleighRelativeToRed(700)).toBe(1);
  });

  it('matches (700 / 450)^4 ≈ 5.86 for blue, as in the sky question', () => {
    expect(rayleighRelativeToRed(450)).toBeCloseTo(5.855, 2);
  });

  it('halving the wavelength scatters 2^4 = 16 times more', () => {
    expect(rayleighRelativeToRed(350)).toBeCloseTo(16, 10);
  });
});

describe('colourName', () => {
  it('names the main bands of visible light', () => {
    expect(colourName(400)).toBe('violet');
    expect(colourName(470)).toBe('blue');
    expect(colourName(530)).toBe('green');
    expect(colourName(580)).toBe('yellow');
    expect(colourName(600)).toBe('orange');
    expect(colourName(680)).toBe('red');
  });
});

describe('DEMOS.rayleigh', () => {
  const demo = DEMOS.rayleigh;

  it('starts inside its own slider range', () => {
    expect(demo.start).toBeGreaterThanOrEqual(demo.min);
    expect(demo.start).toBeLessThanOrEqual(demo.max);
  });

  it('fills the bar at the shortest wavelength and keeps it between 0 and 1', () => {
    expect(demo.compute(demo.min).barFraction).toBeCloseTo(1, 10);
    const atRed = demo.compute(demo.max).barFraction;
    expect(atRed).toBeGreaterThan(0);
    expect(atRed).toBeLessThan(1);
  });

  it('describes the result in words', () => {
    expect(demo.compute(450).text).toBe('450 nm (blue) is scattered 5.9 times as much as red light at 700 nm.');
  });
});

describe('the bar colours (design pass 3)', () => {
  // How bright a colour looks, from 0 (black) to 1 (white): the WCAG formula,
  // the same one tools/design-check.js uses.
  function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  }
  function contrast(a: string, b: string): number {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }

  it('every colour shows on the pale track and on the dark track (2.5:1 or more)', () => {
    // The track is bg-line: --line in global.css, light then dark. If you
    // change --line there, change these two as well.
    const tracks = ['#d8cfbe', '#3d362d'];
    for (const [name, colour] of Object.entries(NAME_TO_CSS)) {
      for (const track of tracks) {
        expect(contrast(colour, track), `${name} on ${track}`).toBeGreaterThanOrEqual(2.5);
      }
    }
  });
});

describe('sliderValueText (accessibility pass 2)', () => {
  it('reads the number with its unit', () => {
    expect(sliderValueText(450, 'nm')).toBe('450 nm');
  });
  it('reads the bare number when there is no unit', () => {
    expect(sliderValueText(3, '')).toBe('3');
  });
});
