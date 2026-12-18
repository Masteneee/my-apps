// The poster grid on a profile: one poster per logged item, with the rating
// (or the status, if not rated) underneath, and the progress while you're in
// the middle of it. Each poster opens the item page. Pure layout, no state.
//
// "Posters are the interface": with a mouse (hover) or the keyboard (Tab), the
// poster lifts a little and a dark shade rises from its bottom edge with the
// full title and year. The look lives in app/globals.css (.poster-link,
// .poster-lift, .poster-reveal). On phones nothing is hidden: the title line
// under each poster stays, exactly as before.

import Link from "next/link";
import { logProgressLabel, statusLabel } from "@/lib/media/display";
import { mediaItemPath } from "@/lib/media/links";
import type { LogWithMedia } from "@/lib/media";
import { Poster } from "./Poster";
import { StarRating } from "./StarRating";

export function PosterGrid({ logs }: { logs: LogWithMedia[] }) {
  return (
    // 3 posters per row on phones, 4 on tablets, 6 on wide screens.
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
      {logs.map((log) => (
        <li key={log.id}>
          <Link href={mediaItemPath(log.media)} className="poster-link group block rounded-md">
            {/* poster-lift is the part that moves; the shade sits on top of the poster. */}
            <div className="poster-lift relative">
              <Poster src={log.media.cover_url} title={log.media.title} />
              {/* aria-hidden: the title below already names the link for screen readers. */}
              <div aria-hidden="true" className="poster-reveal">
                <span className="line-clamp-3 text-sm leading-tight font-semibold">{log.media.title}</span>
                {log.media.year && <span className="text-xs tabular-nums">{log.media.year}</span>}
              </div>
            </div>
            {/* truncate cuts long titles with "..."; the title attribute shows the full one on hover. */}
            <p className="mt-1.5 truncate text-sm font-medium group-hover:underline" title={log.media.title}>
              {log.media.title}
            </p>
          </Link>
          <p className="text-xs text-muted">
            {log.rating !== null ? (
              <StarRating rating={log.rating} />
            ) : (
              statusLabel(log.status, log.media.type)
            )}
            {log.media.year && <span className="text-muted tabular-nums"> · {log.media.year}</span>}
          </p>
          {/* Only while in the middle of it: "Episode 7/24", "45%"... */}
          {log.status !== "completed" && logProgressLabel(log) && (
            <p className="truncate text-xs text-accent">{logProgressLabel(log)}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
