"use client";
// The "window" at the top of the home screen: a strip of sky whose colours
// follow the time of day, with a sun (or moon) moving across it, seen through
// a window frame. Purely decorative (aria-hidden): the greeting under it says
// the same thing in words. The maths is in lib/home/sky.ts.

import { skyFor } from "@/lib/home/sky";

export function SkyWindow({ now }: { now: Date }) {
  const sky = skyFor(now.getHours(), now.getMinutes());
  return (
    <div
      aria-hidden="true"
      data-phase={sky.phase}
      className="sky-window"
      style={{ "--sky-top": sky.top, "--sky-bottom": sky.bottom } as React.CSSProperties}
    >
      <span className={sky.moon ? "sky-moon" : "sky-sun"} style={{ left: `${sky.x}%`, top: `${sky.y}%` }} />
      {/* The window frame: one bar down the middle, and the sill under it. */}
      <span className="sky-mullion" />
    </div>
  );
}
