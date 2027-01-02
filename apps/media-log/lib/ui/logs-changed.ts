// "Something in your log just changed": a tiny message from the place that
// changed it to the screens that show it.
//
// Why: Undo and Delete finish a few seconds later, when you may already be on
// another page. The page that started it is gone and can't refresh anything, so
// the one you're on listens here instead. It's a normal browser event, like
// "click", but with our own name.

const NAME = "media-log:logs-changed";

export function announceLogsChanged() {
  window.dispatchEvent(new Event(NAME));
}

/** Calls `listener` each time; returns the function that stops it (for useEffect). */
export function onLogsChanged(listener: () => void): () => void {
  window.addEventListener(NAME, listener);
  return () => window.removeEventListener(NAME, listener);
}
