#!/usr/bin/env bash
# Runs the Bruno collection against this checkout's API, on a throwaway database of the Postgres in
# `apps/api/.env.local` and a port of its own (BRUNO_PORT, default 3092). Never touches the
# development database.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ENV_FILE="apps/api/.env.local"
RUN_DIR="apps/api/tests/bruno/.run"
TARGET="${CARGO_TARGET_DIR:-target}"
export HOST=127.0.0.1 PORT="${BRUNO_PORT:-3092}"
BASE_URL="http://localhost:$PORT"
mkdir -p "$RUN_DIR"

if curl -sf "$BASE_URL/health" >/dev/null; then
  echo "scripts.test-bruno.port-used $BASE_URL (stop that server or set BRUNO_PORT)" >&2
  exit 1
fi

cargo build -q -p indifit-api --bin server --example fixture
server="${BRUNO_API_EXECUTABLE:-$TARGET/debug/server}"

with_env() {
  bash scripts/with-env.sh "$ENV_FILE" "$@"
}
database() {
  with_env "$TARGET/debug/examples/fixture" "$1" "$DB_NAME"
}

api_pid=""
DB_NAME="indifit_bruno_$(date +%s)_$$"
export DB_NAME
cleanup() {
  cd "$ROOT"
  if [[ -n "$api_pid" ]]; then
    kill "$api_pid" 2>/dev/null || true
    wait "$api_pid" 2>/dev/null || true
  fi
  database drop || true
}
database create
trap cleanup EXIT

with_env "$server" migrate >"$RUN_DIR/api.log" 2>&1
with_env "$server" import fresh-foods >>"$RUN_DIR/api.log" 2>&1
# Not through the function: its subshell would take the signal instead of the server.
bash scripts/with-env.sh "$ENV_FILE" "$server" >>"$RUN_DIR/api.log" 2>&1 &
api_pid=$!
for _ in $(seq 1 50); do
  curl -sf "$BASE_URL/health" >/dev/null && break
  sleep 0.2
done
if ! curl -sf "$BASE_URL/health" >/dev/null; then
  echo "scripts.test-bruno.api-not-ready $BASE_URL" >&2
  tail -n 20 "$RUN_DIR/api.log" >&2 || true
  exit 1
fi

# The first account of a database is its administrator.
admin_token="$(with_env "$TARGET/debug/examples/fixture" register asha)"
person_token="$(with_env "$TARGET/debug/examples/fixture" register bala)"

cd apps/api/tests/bruno
"$ROOT/node_modules/.bin/bru" run --env development \
  --env-var "baseUrl=$BASE_URL" \
  --env-var "adminToken=$admin_token" \
  --env-var "personToken=$person_token"
