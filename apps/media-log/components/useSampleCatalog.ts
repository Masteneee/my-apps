"use client";
// Speed pass (Dec 2026): the sample catalog for pages that use it while
// drawing (stats, year in review). It starts downloading as soon as the page
// runs, at the same time as the profile's logs, and the page keeps its
// skeleton until both are here. See lib/sources/load-catalog.ts.

import { useSyncExternalStore } from "react";
import { loadSampleCatalog } from "@/lib/sources/load-catalog";
import type { MediaResult } from "@/lib/media/types";

let catalog: MediaResult[] | null = null; // the real list, once it has arrived
// Bug hunt (Dec 2026): we used to store [] in `catalog` after a failed
// download, which pinned "no samples" for the whole visit. Now a failure only
// sets this flag, so the next page that subscribes downloads again and can
// still fill in `catalog` with the real list.
let lastDownloadFailed = false;
const NO_SAMPLES: MediaResult[] = []; // one shared [], so React sees the same value each time
const listeners = new Set<() => void>();

function subscribe(wake: () => void) {
  listeners.add(wake);
  loadSampleCatalog()
    .then((list) => {
      catalog = list;
      lastDownloadFailed = false;
    })
    // The samples only fill in missing genres: if the download fails, carry on without them.
    .catch(() => {
      lastDownloadFailed = true;
    })
    .then(() => listeners.forEach((w) => w())); // redraw every component that's waiting
  return () => {
    listeners.delete(wake);
  };
}

function getSnapshot(): MediaResult[] | null {
  if (catalog) return catalog;
  return lastDownloadFailed ? NO_SAMPLES : null;
}

/** The catalog, or null while it loads (and always null on the server). */
export function useSampleCatalog(): MediaResult[] | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
