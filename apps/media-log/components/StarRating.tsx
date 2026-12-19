// A rating as a row of 5 stars: the stars you gave are gold (--warn), the
// rest are a soft grey (--faint), so 3 stars reads "3 out of 5" at a glance.
// The fills come from starFills() in lib/media/display.ts (tested there).
//
// Screen readers don't read the 5 star characters (aria-hidden): they hear
// the label instead, "3.5 out of 5 stars". role="img" makes the whole row
// count as one picture with that label.

import { ratingToStars, starFills } from "@/lib/media/display";
import { ratingWords } from "@/lib/ui/a11y";

export function StarRating({ rating, className = "" }: { rating: number | null; className?: string }) {
  // Not rated: draw nothing, like before (an empty row would read as "0 stars").
  if (rating === null) return null;
  return (
    <span role="img" aria-label={ratingWords(rating)} className={`star-row ${className}`}>
      {starFills(rating).map((fill, i) =>
        fill === 0.5 ? (
          // A half star: an empty star with a gold star on top, cut at half its
          // width (overflow hidden on a box half as wide). No gradient needed.
          <span key={i} aria-hidden="true" className="relative inline-block">
            <span className="text-faint">★</span>
            <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden text-warn">★</span>
          </span>
        ) : (
          <span key={i} aria-hidden="true" className={fill === 1 ? "text-warn" : "text-faint"}>
            ★
          </span>
        ),
      )}
    </span>
  );
}

/**
 * The plain-text stars ("★★★½") used inside sentences, in the colour of the
 * text around them. A screen reader hears "3.5 out of 5 stars" instead of
 * "black star, black star, black star, vulgar fraction one half".
 */
export function StarsText({ rating, className }: { rating: number | null; className?: string }) {
  if (rating === null) return null;
  return (
    <span className={className}>
      <span aria-hidden="true">{ratingToStars(rating)}</span>
      <span className="sr-only">{ratingWords(rating)}</span>
    </span>
  );
}
