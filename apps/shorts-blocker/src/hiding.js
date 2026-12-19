// Which boxes to hide and which to show again. Pure (no DOM, no chrome.*):
// blocker-core.js gives it the links it found on the page and the boxes it
// already hid, and does what the answer says. Tested in tests/hiding.test.js.
// Same globalThis/module.exports trick as url-logic.js.
//
// Why "show again" at all? Infinite feeds REUSE their elements. On YouTube,
// clicking a filter chip ("Music", "Gaming") or coming back to Home fills the
// same card elements with different videos. A card we hid because it held a
// Short can come back holding a normal video, and it must not stay hidden.

(function () {
  // links:     [{ href, box }] for every candidate link (box = the card to hide)
  // isMatch:   the tested check from url-logic.js (true = short video)
  // hiddenNow: the boxes that are hidden right now
  // Returns { hide, unhide }: boxes to hide for the first time (the ones to
  // count), and hidden boxes that no longer hold any short-video link.
  function planHiding(links, isMatch, hiddenNow) {
    // A Set keeps each box once, even if it holds two links to the same Short.
    const shouldHide = new Set();
    for (const { href, box } of links) {
      if (isMatch(href)) shouldHide.add(box);
    }
    const already = new Set(hiddenNow);
    return {
      hide: [...shouldHide].filter((box) => !already.has(box)),
      unhide: [...already].filter((box) => !shouldHide.has(box)),
    };
  }

  const BlockerHiding = { planHiding };

  globalThis.BlockerHiding = BlockerHiding;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = BlockerHiding;
  }
})();
