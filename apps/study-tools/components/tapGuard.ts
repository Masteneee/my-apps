// A double tap is two taps in the same spot. When the first one changes the
// page (the card flips, a row disappears), the second lands on whatever has
// just arrived under the finger: a grade, or the next card's "Supprimer".
// Call quietTaps() when the page changes, and ignore taps while tooSoon().
//
// One shared variable for the whole page, on purpose: the second tap often
// lands on ANOTHER row's button, which has to know about the first tap.

const QUIET_MS = 400; // a double tap is faster than this, a decision is slower
let quietUntil = 0;

export function quietTaps() {
  quietUntil = Date.now() + QUIET_MS;
}

export function tooSoon(): boolean {
  return Date.now() < quietUntil;
}
