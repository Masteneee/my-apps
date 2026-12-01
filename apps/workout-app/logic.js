// logic.js: pure functions only. They take inputs and return an output, and
// never touch the page or storage. That's what makes them easy to test.
// Weights are always stored in kilograms; the display unit is a setting.

function appName() {
  return 'Rep Book';
}

// Lets tests.js (which runs in Node, not a browser) use these functions.
// In the browser, "module" doesn't exist, so this part is skipped.
if (typeof module !== 'undefined') {
  module.exports = { appName };
}
