// The short text shown for a source link at the bottom of a question page.
// Before, the page printed the whole address ("https://en.wikipedia.org/wiki/...").
//
// The label is still the address, only lighter: no "https://", no "www.", no
// "/" at the very end. We do NOT try to guess a page title from it ("Rayleigh
// scattering"): a guess can be wrong (the last part of
// spaceplace.nasa.gov/blue-sky/en/ is "en"), and a source label must never
// say something the link doesn't.
//
// Pure (text in, text out), so sources.test.ts can check the odd cases.
export function sourceLabel(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url); // the browser's and Node's own address reader
  } catch {
    return url; // not an address at all: show it exactly as written
  }
  // "host" is the site's name (plus ":8080" if a port is written). Addresses
  // like mailto:someone@example.com have none: show those as written too.
  if (parsed.host === '') return url;
  const site = parsed.host.replace(/^www\./, '');
  // Everything after the site: the path, then "?..." and "#..." if there are any.
  let rest = parsed.pathname.replace(/\/+$/, '') + parsed.search + parsed.hash;
  // %C3%A9 is how an address writes "é". decodeURI turns it back so the label
  // reads well, but it THROWS on a broken code like "%E0%A4%A" (and this runs
  // while the site builds, so a throw would stop the build). Then we simply
  // keep the coded text, which is still the true address.
  try {
    rest = decodeURI(rest);
  } catch {
    // keep `rest` as it is
  }
  return site + rest;
}
