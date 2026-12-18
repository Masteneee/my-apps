// Draft pages: a question page with `draft: true` at the top is a page you're
// still writing. It shows while you work (`npm run dev`) but never makes it
// into the real site (`npm run build`), so a half-checked answer can't go out
// by accident. Pure helper, no Astro imports, so Vitest can test it.

/** True when a page should be part of the site. showDrafts is true in `npm run dev`. */
export function isVisible(data: { draft?: boolean }, showDrafts: boolean): boolean {
  return showDrafts || data.draft !== true;
}
