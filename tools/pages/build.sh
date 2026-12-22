#!/usr/bin/env bash
# tools/pages/build.sh: builds the GitHub Pages site into _site/.
# Only the plain HTML/JS apps go on Pages: they need no server and no keys.
# (The Next.js apps use server features and go on Vercel instead.)
# Run from the repo root:  bash tools/pages/build.sh
set -euo pipefail

APPS="budget-app workout-app car-check"
OUT="_site"

rm -rf "$OUT"
mkdir -p "$OUT"

for app in $APPS; do
  # Run the app's tests first: a broken app never gets published.
  (cd "apps/$app" && node tests.js)
  # Copy the app, then remove what visitors don't need (notes, tests, SQL).
  cp -R "apps/$app" "$OUT/$app"
  rm -f "$OUT/$app"/*.md "$OUT/$app/tests.js"
  rm -rf "$OUT/$app/supabase"
done

cp tools/pages/index.html "$OUT/index.html"
# Tells GitHub Pages to serve files as they are (no Jekyll processing).
touch "$OUT/.nojekyll"
echo "Built $OUT with: $APPS"
