// Draws the "year in review" share picture on a canvas (1080 x 1350, the size
// Instagram and most apps like for a tall post) and hands it back as a PNG file.
//
// Why no posters on it: a page may only read back a canvas that holds pictures
// from its own site. Posters come from other sites (TMDB, Open Library...), and
// drawing one would make toBlob() throw. So the card is words and shapes only,
// which also keeps it light. The words come from shareLines() (lib/media/year-review.ts).

import type { ShareLine } from "@/lib/media/year-review";

const W = 1080;
const H = 1350;

// The credits colours (the same as .credits in globals.css).
const BG = "#140a0c";
const INK = "#f6ede8";
const MUTED = "#c3aca7";
const FAINT = "#7d6266";
const ACCENT = "#f2536a";

/** The display font's real name. next/font gives it a made-up name, kept in --font-marquee. */
function displayFont(): string {
  const name = getComputedStyle(document.documentElement).getPropertyValue("--font-marquee").trim();
  return name ? `${name}, system-ui, sans-serif` : "system-ui, sans-serif";
}

/** Shrinks the text size until it fits in maxWidth (long titles). */
function fitSize(ctx: CanvasRenderingContext2D, text: string, font: string, start: number, maxWidth: number, weight = 700) {
  let size = start;
  ctx.font = `${weight} ${size}px ${font}`;
  while (size > 28 && ctx.measureText(text).width > maxWidth) {
    size -= 4;
    ctx.font = `${weight} ${size}px ${font}`;
  }
  return size;
}

/** Builds the picture. Returns null if the browser can't make one (very old browsers). */
export async function makeYearImage(opts: { name: string; year: number; lines: ShareLine[] }): Promise<File | null> {
  await document.fonts.ready; // wait for Big Shoulders, or the first draw uses a stand-in font
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const font = displayFont();

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // Film-strip holes down both sides: what makes it ours at a glance.
  ctx.fillStyle = "#2a171b";
  for (let y = 40; y < H - 40; y += 70) {
    ctx.fillRect(28, y, 34, 40);
    ctx.fillRect(W - 62, y, 34, 40);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = ACCENT;
  ctx.font = `700 44px ${font}`;
  ctx.fillText("MEDIA LOG PRESENTS", W / 2, 150);

  ctx.fillStyle = INK;
  fitSize(ctx, opts.name.toUpperCase(), font, 96, W - 220, 800);
  ctx.fillText(opts.name.toUpperCase(), W / 2, 260);
  ctx.fillStyle = MUTED;
  ctx.font = `600 64px ${font}`;
  ctx.fillText(`IN ${opts.year}`, W / 2, 340);

  // One "credit" per line: the big part, then its small label.
  const top = 450;
  const step = opts.lines.length > 0 ? Math.min(160, 680 / opts.lines.length) : 0;
  opts.lines.forEach((line, i) => {
    const y = top + i * step;
    ctx.fillStyle = INK;
    fitSize(ctx, line.big, font, 84, W - 220);
    ctx.fillText(line.big, W / 2, y + 70);
    ctx.fillStyle = FAINT;
    ctx.font = `600 34px system-ui, sans-serif`;
    ctx.fillText(line.small.toUpperCase(), W / 2, y + 116);
  });

  ctx.fillStyle = ACCENT;
  ctx.fillRect(W / 2 - 60, H - 190, 120, 4);
  ctx.fillStyle = INK;
  ctx.font = `700 56px ${font}`;
  ctx.fillText("THE END", W / 2, H - 110);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  return blob ? new File([blob], `media-log-${opts.year}.png`, { type: "image/png" }) : null;
}

/**
 * Shares the picture with the phone's share sheet when it can take files,
 * otherwise downloads it. Returns what happened, for the button's message.
 */
export async function shareOrDownload(file: File): Promise<"shared" | "downloaded" | "cancelled"> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return "shared";
    } catch (error) {
      // Closing the share sheet is not an error worth showing.
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000); // give the download a moment to start
  return "downloaded";
}
