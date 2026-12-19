// Speed pass (Dec 2026): the saved samples (lib/sources/samples/*.json) plus
// the code that converts them are about 13 KB of gzipped JavaScript. Pages
// used to import them up front. Now they load with import() inside the
// functions that already wait for the database, so the browser downloads them
// in parallel with that data instead of before the page can start.
import { once } from "../lazy";
import type { MediaResult } from "../media/types";

/** Same list as sampleCatalog() in ./catalog.ts, loaded on first use. */
export const loadSampleCatalog: () => Promise<MediaResult[]> = once(() =>
  import("./catalog").then((catalog) => catalog.sampleCatalog()),
);
