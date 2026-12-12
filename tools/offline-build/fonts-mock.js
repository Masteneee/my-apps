// Stand-in answers for Google Fonts, so `next build` works with no internet.
//
// Why: media-log, study-tools and wellbeing-app load their fonts with
// next/font/google, which downloads the font files while building. A computer
// without internet (like the cloud machine Claude works on) can't, so the build
// stops before it checks any of our own code. Next.js reads this file instead
// when NEXT_FONT_GOOGLE_MOCKED_RESPONSES points at it (see build.sh).
//
// Only for checking that the code builds. The pages it makes use a blank font,
// so never deploy a build made this way.

const path = require("path");

// One @font-face rule, pointing at a tiny placeholder file next to this one.
const css = `/* latin */
@font-face {
  font-family: 'Offline';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(${path.join(__dirname, "placeholder.woff2")}) format('woff2');
  unicode-range: U+0000-00FF;
}
`;

// Next.js looks up each Google Fonts address in this object. A Proxy answers
// the same CSS for any address, so we don't have to list every font and weight.
module.exports = new Proxy({}, { get: (_, url) => (typeof url === "string" ? css : undefined) });
