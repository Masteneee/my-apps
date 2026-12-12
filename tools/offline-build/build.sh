#!/bin/sh
# Checks that a Next.js app builds, without internet (Google Fonts are faked).
# Run from inside the app folder:  sh ../../tools/offline-build/build.sh
# Uses webpack: Turbopack, the default bundler, copies the fake-fonts file as
# plain JSON, so the Proxy in fonts-mock.js arrives empty there.
# Only for checking. The build it makes has blank fonts, so it's deleted at the
# end (even if the build fails): `npm start` or a prebuilt deploy can't pick it up.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
trap 'rm -rf .next' EXIT
NEXT_FONT_GOOGLE_MOCKED_RESPONSES="$HERE/fonts-mock.js" npx next build --webpack
