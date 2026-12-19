#!/usr/bin/env bash
set -Eeuo pipefail
umask 027

APP_ROOT="$HOME/apps/aron"
CURRENT="$APP_ROOT/current"
SHARED="$APP_ROOT/shared"
NODE="$APP_ROOT/runtime/node-v24.24.0/bin/node"
mkdir -p "$SHARED/run" "$SHARED/logs"
if [[ "${ARON_DEPLOY_START:-}" != 1 ]]; then
  exec 8>"$APP_ROOT/deploy.lock"
  flock -n 8 || exit 0
fi
exec 9>"$SHARED/run/start.lock"
flock -n 9 || exit 0
if [[ -s "$SHARED/run/api.pid" ]]; then
  PID="$(cat "$SHARED/run/api.pid")"
  if [[ "$PID" =~ ^[0-9]+$ ]] && kill -0 "$PID" 2>/dev/null &&
      tr '\0' ' ' < "/proc/$PID/cmdline" 2>/dev/null | grep -Fq "$CURRENT/server/index.mjs"; then
    exit 0
  fi
fi
[[ -f "$SHARED/production.env" && -f "$CURRENT/server/index.mjs" && -x "$NODE" ]]
(
  cd "$CURRENT"
  nohup "$NODE" --env-file="$SHARED/production.env" "$CURRENT/server/index.mjs" --production \
    >>"$SHARED/logs/api.log" 2>&1 </dev/null 8>&- 9>&- &
  echo $! >"$SHARED/run/api.pid"
)
