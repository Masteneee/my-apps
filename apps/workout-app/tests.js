// tests.js: checks the pure functions in logic.js. Run it with: node tests.js
// Node's built-in "assert" throws an error when something isn't what we expected.
const assert = require('assert');
const logic = require('./logic.js');

let passed = 0;
let failed = 0;

// A tiny test runner: a name plus a function. If the function throws, the
// test failed. We keep going so we see every failure at once.
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failed += 1;
    console.log('FAIL: ' + name);
    console.log('   ' + error.message.split('\n').join('\n   '));
  }
}

test('the app has a name', () => {
  assert.strictEqual(logic.appName(), 'Rep Book');
});

console.log(passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1); // a non-zero exit code makes GitHub show a red X
