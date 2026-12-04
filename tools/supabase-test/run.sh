#!/usr/bin/env bash
# Runs an app's Supabase migrations on a throwaway local Postgres, then its
# RLS test file. Usage (from the repo root):
#   tools/supabase-test/run.sh apps/workout-app
# Needs PostgreSQL installed (initdb, pg_ctl, psql). Deletes everything after.
# Files are fed through stdin (<) so Postgres' own user doesn't need to be
# able to open them.
set -euo pipefail

APP_DIR="$(cd "$1" && pwd)"
HERE="$(cd "$(dirname "$0")" && pwd)"
PG_BIN="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
export PATH="$PG_BIN:$PATH"

WORK="$(mktemp -d)"
# Postgres refuses to run as root, so on a root machine run it as "postgres".
AS=()
if [ "$(id -u)" = "0" ]; then
  chown postgres "$WORK"
  AS=(runuser -u postgres --)
fi
cleanup() {
  "${AS[@]}" pg_ctl -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

"${AS[@]}" initdb -D "$WORK/data" -U postgres --auth=trust >/dev/null
"${AS[@]}" pg_ctl -D "$WORK/data" -o "-k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null
PSQL=("${AS[@]}" psql -h "$WORK" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)

"${PSQL[@]}" < "$HERE/supabase-stub.sql"
for file in "$APP_DIR"/supabase/migrations/*.sql; do
  echo "migration: $(basename "$file")"
  "${PSQL[@]}" < "$file"
done
for file in "$APP_DIR"/supabase/tests/*.sql; do
  [ -e "$file" ] || continue
  echo "tests: $(basename "$file")"
  # -o /dev/null hides query results; the "ok - ..." notices still show.
  "${PSQL[@]}" -o /dev/null < "$file" 2>&1 | sed 's/^psql:[^ ]* //'
  [ "${PIPESTATUS[0]}" = "0" ] || exit 1
done
echo "All database checks passed."
