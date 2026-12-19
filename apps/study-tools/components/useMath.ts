"use client";
// Speed pass (Dec 2026): loads KaTeX (about 75 KB gzipped) in the background
// instead of inside the page's first download.
//
// How: `import("@/lib/study/math")` is a dynamic import, so the bundler puts
// KaTeX in its own file. We start fetching it as soon as this file runs in the
// browser, so it's almost always ready before the cards (which load from the
// store) appear.

import { useSyncExternalStore } from "react";
import { once } from "@/lib/lazy";

type RenderMath = (tex: string, display: boolean) => string;

let renderMath: RenderMath | null = null; // filled in once KaTeX has arrived
// Bug hunt (Dec 2026): true once a download has FAILED (offline). Pages that
// wait for KaTeX (the exercise page) stop waiting then, and RichText shows
// the raw LaTeX instead. A later successful try still draws the math.
let failed = false;
const listeners = new Set<() => void>(); // components waiting for it
const wakeAll = () => listeners.forEach((wake) => wake()); // tell every waiting component to draw again

const loadMath = once(() =>
  import("@/lib/study/math").then((math) => {
    renderMath = math.renderMath;
    wakeAll();
  }),
);

function tryLoad() {
  loadMath().catch(() => {
    failed = true;
    wakeAll();
  });
}

// `typeof window` is "undefined" on the server: only start the download in the browser.
if (typeof window !== "undefined") tryLoad(); // a failed download is retried by the next subscribe

function subscribe(wake: () => void) {
  listeners.add(wake);
  tryLoad(); // try again if the first download failed
  return () => listeners.delete(wake);
}

/**
 * KaTeX's renderMath once it has loaded, null before that.
 * useSyncExternalStore re-renders the component when it arrives. The third
 * argument says "null on the server": the server never has it, and the first
 * browser render must match the server's HTML (or React complains).
 */
export function useMath(): RenderMath | null {
  return useSyncExternalStore(subscribe, () => renderMath, () => null);
}

/**
 * True once KaTeX has either arrived or failed to download: "stop waiting".
 * False on the server and while the download is still going.
 */
export function useMathSettled(): boolean {
  return useSyncExternalStore(subscribe, () => renderMath !== null || failed, () => false);
}
