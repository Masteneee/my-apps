// Stage 3: how Révise tells the Short-Form Blocker extension that a focus
// session is running. A web page can't talk to an extension directly, but an
// extension's "content script" runs inside the page and can listen.
//
// So Révise does two simple things:
//   1. window.postMessage({ source: "revise-focus", until }) to its own window
//   2. <html data-revise-focus="1765000000000"> (handy to check by hand in DevTools)
// `until` is when the session ends (ms since 1970), or null when it stops.
// The extension's sites/revise.js hears it and blocks every short-video site
// until then. Without the extension, nobody is listening and nothing happens.

export const FOCUS_MESSAGE_SOURCE = "revise-focus";

export function sendFocusSignal(until: number | null): void {
  if (typeof window === "undefined") return;
  if (until === null) delete document.documentElement.dataset.reviseFocus;
  else document.documentElement.dataset.reviseFocus = String(until);
  // Second argument: only pages from OUR address can receive it.
  window.postMessage({ source: FOCUS_MESSAGE_SOURCE, until }, window.location.origin);
}
