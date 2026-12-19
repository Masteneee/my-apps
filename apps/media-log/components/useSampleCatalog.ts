"use client";
// Speed pass (Dec 2026): the sample catalog for pages that use it while
// drawing (stats, year in review). It starts downloading as soon as the page
// runs, at the same time as the profile's logs, and the page keeps its
// skeleton until both are here. See lib/sources/load-catalog.ts.

import { useSyncExternalStore } from "react";
import { loadSampleCatalog } from "@/lib/sources/load-catalog";
import type { MediaResult } from "@/lib/media/types";

let catalog: MediaResult[] | null = null; // filled in once it has arrived
const listeners = new Set<() => void>();

function subscribe(wake: () => void) {
  listeners.add(wake);
  loadSampleCatalog()
    // The samples only fill in missing genres: if the download fails, carry on without them.
    .catch((): MediaResult[] => [])
    .then((list) => {
      catalog ??= list;
      listeners.forEach((w) => w()); // redraw every component that's waiting
    });
  return () => {
    listeners.delete(wake);
  };
}

/** The catalog, or null while it loads (and always null on the server). */
export function useSampleCatalog(): MediaResult[] | null {
  return useSyncExternalStore(subscribe, () => catalog, () => null);
}
