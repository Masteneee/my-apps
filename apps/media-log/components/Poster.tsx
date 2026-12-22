"use client";
// A cover (movie poster, book cover...), with a fallback box showing the title
// when there is no cover or the image fails to load (bad link, offline...).
//
// Uses <Image> from next/image instead of a plain <img>. For covers from
// our 4 sources (lib/media/covers.ts), Next.js then:
// - sends a version sized for THIS spot on the page (the `sizes` prop below), in
//   WebP/AVIF when the browser supports it: smaller downloads;
// - caches that version on our server (next.config.ts, minimumCacheTTL);
// - lazy-loads it (only downloads when it scrolls into view).

import Image from "next/image";
import { useState } from "react";
import { isOptimizableCover } from "@/lib/media/covers";
import { posterColor, rgbToCss } from "@/lib/media/tint";

type Props = {
  src: string | null;
  title: string;
  className?: string;
  /**
   * How wide the cover shows on screen, so the browser picks the right file.
   * "64px" = always 64 pixels wide. The default fits the poster grids:
   * 6 per row on wide screens (about 160px), 3 per row on phones (a third of the screen).
   */
  sizes?: string;
  /** True for the one big cover at the top of a page: load it right away, not lazily. */
  eager?: boolean;
  /** Called with the cover's main colour ("rgb(r g b)") once it has loaded. */
  onColor?: (color: string) => void;
};

/**
 * Reads the main colour of a loaded cover. It draws the picture 16 pixels wide
 * on a canvas nobody sees and asks posterColor() (lib/media/tint.ts) about it.
 * Only works for covers served by our own site (/_next/image): the browser
 * refuses to let a page read the pixels of a picture from another site, and
 * then getImageData throws. In that case we simply skip the tint.
 */
function readColor(img: HTMLImageElement): string | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 16;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(img, 0, 0, 16, 16);
    const color = posterColor(context.getImageData(0, 0, 16, 16).data);
    return color ? rgbToCss(color) : null;
  } catch {
    return null;
  }
}

export const GRID_SIZES = "(min-width: 768px) 160px, 33vw";

export function Poster({ src, title, className = "", sizes = GRID_SIZES, eager = false, onColor }: Props) {
  // We remember WHICH address failed, so if `src` changes to a new address
  // we try again instead of showing the fallback forever.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showFallback = !src || failedSrc === src;

  // aspect-2/3 = posters are 2 wide for 3 tall, so the grid stays even.
  // `relative` because <Image fill> stretches to fill the nearest positioned box.
  const box = `relative aspect-2/3 w-full overflow-hidden rounded-md bg-raised ${className}`;

  // No picture: show the title instead. wrap-anywhere lets a long word break
  // so it stays inside the smallest thumbnails. @container + @min-[80px] =
  // "when THIS box is at least 80px wide" (not the screen): tiny posters get
  // smaller letters, so fewer words have to break.
  if (showFallback) {
    return (
      <div className={`${box} @container flex items-center justify-center text-center leading-tight text-muted`}>
        <span className="p-0.5 text-[10px] wrap-anywhere hyphens-auto @min-[80px]:p-1 @min-[80px]:text-xs">{title}</span>
      </div>
    );
  }

  return (
    <div className={box}>
      <Image
        src={src}
        alt={`Poster of ${title}`}
        // `fill` = take the size of the box above. We don't know each cover's
        // real width/height, and the box already fixes the 2:3 shape, so the
        // page doesn't jump when the image arrives.
        fill
        sizes={sizes}
        // A cover from another host (anyone can save any https address) is shown
        // as-is: Next.js would refuse to optimize it (see next.config.ts).
        unoptimized={!isOptimizableCover(src)}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        onError={() => setFailedSrc(src)}
        onLoad={(event) => {
          if (!onColor || !isOptimizableCover(src)) return;
          const color = readColor(event.currentTarget);
          if (color) onColor(color);
        }}
        className="object-cover"
      />
    </div>
  );
}
