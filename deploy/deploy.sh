#!/usr/bin/env bash
set -Eeuo pipefail
IFS=$'\n\t'
umask 027

SHA="${1:-}"
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo 'A full commit SHA is required.' >&2; exit 64; }
[[ "$(id -un)" == aron && "$HOME" == /home/aron ]] || { echo 'Run this as the aron hosting account.' >&2; exit 77; }
APP_ROOT="$HOME/apps/aron"
REPOSITORY="$APP_ROOT/repository"
RELEASES="$APP_ROOT/releases"
RELEASE="$RELEASES/$SHA"
SHARED="$APP_ROOT/shared"
PUBLIC_HTML="$HOME/public_html"
NODE_DIR="$APP_ROOT/runtime/node-v24.24.0/bin"
export PATH="$NODE_DIR:$PATH"
mkdir -p "$RELEASES" "$SHARED/data" "$SHARED/backups" "$SHARED/run" "$SHARED/logs"
chmod 700 "$SHARED" "$SHARED/data" "$SHARED/backups"
exec 9>"$APP_ROOT/deploy.lock"
flock -n 9 || { echo 'Another deployment is running.' >&2; exit 75; }
[[ -s "$SHARED/production.env" ]] || { echo 'Production environment is missing.' >&2; exit 78; }
[[ "$(node --version)" == v24.* ]] || { echo 'The private Node.js 24 runtime is required.' >&2; exit 78; }

if [[ ! -d "$REPOSITORY/.git" ]]; then
  git clone --filter=blob:none --no-checkout https://github.com/Abdellah010/AronParfums.git "$REPOSITORY"
fi
git -C "$REPOSITORY" fetch --prune origin main
git -C "$REPOSITORY" cat-file -e "$SHA^{commit}"
git -C "$REPOSITORY" merge-base --is-ancestor "$SHA" origin/main || { echo 'Commit is outside origin/main.' >&2; exit 65; }

if [[ ! -f "$RELEASE/.deploy-complete" ]]; then
  [[ ! -e "$RELEASE" ]] || { echo 'An incomplete release exists; inspect it before retrying.' >&2; exit 73; }
  git -C "$REPOSITORY" worktree add --detach "$RELEASE" "$SHA"
  (
    cd "$RELEASE"
    npm ci --include=dev --no-audit --no-fund
    npm run build
    npm prune --omit=dev --no-audit --no-fund
  )
  printf '%s\n' "$SHA" >"$RELEASE/.deploy-complete"
fi

if [[ -f "$SHARED/data/aron.sqlite" && ! -f "$SHARED/backups/before-$SHA.sqlite" ]]; then
  python3 - "$SHARED/data/aron.sqlite" "$SHARED/backups/before-$SHA.sqlite" <<'PY'
import sqlite3,sys
with sqlite3.connect(sys.argv[1]) as source, sqlite3.connect(sys.argv[2]) as target:
    source.backup(target)
PY
  chmod 600 "$SHARED/backups/before-$SHA.sqlite"
fi

stop_service() {
  local pid
  [[ -s "$SHARED/run/api.pid" ]] || return 0
  pid="$(cat "$SHARED/run/api.pid")"
  if [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null &&
      tr '\0' ' ' < "/proc/$pid/cmdline" 2>/dev/null | grep -Fq "$APP_ROOT/current/server/index.mjs"; then
    kill "$pid"
    for _ in {1..40}; do
      kill -0 "$pid" 2>/dev/null || break
      sleep 0.25
    done
    if kill -0 "$pid" 2>/dev/null; then
      echo 'Existing application did not stop; deployment aborted.' >&2
      return 1
    fi
  fi
  rm -f -- "$SHARED/run/api.pid"
}

PREVIOUS="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"
PREVIOUS_HTACCESS="$SHARED/backups/htaccess-before-$SHA"
if [[ -f "$PUBLIC_HTML/.htaccess" && ! -f "$PREVIOUS_HTACCESS" ]]; then
  cp -p -- "$PUBLIC_HTML/.htaccess" "$PREVIOUS_HTACCESS"
fi
if [[ -f "$PUBLIC_HTML/index.html" && ! -f "$SHARED/backups/original-index.html" ]]; then
  cp -p -- "$PUBLIC_HTML/index.html" "$SHARED/backups/original-index.html"
fi
stop_service
ln -sfn "$RELEASE" "$APP_ROOT/current.next"
mv -Tf "$APP_ROOT/current.next" "$APP_ROOT/current"
install -m 750 "$RELEASE/deploy/start-services.sh" "$APP_ROOT/start-services.sh"
ARON_DEPLOY_START=1 "$APP_ROOT/start-services.sh"

healthy=false
for _ in {1..30}; do
  if curl --fail --silent --max-time 2 http://127.0.0.1:30289/api/health >/dev/null; then
    healthy=true
    break
  fi
  sleep 1
done

if [[ "$healthy" != true ]]; then
  stop_service || true
  if [[ -n "$PREVIOUS" && -d "$PREVIOUS" ]]; then
    ln -sfn "$PREVIOUS" "$APP_ROOT/current.rollback"
    mv -Tf "$APP_ROOT/current.rollback" "$APP_ROOT/current"
    install -m 750 "$PREVIOUS/deploy/start-services.sh" "$APP_ROOT/start-services.sh"
    ARON_DEPLOY_START=1 "$APP_ROOT/start-services.sh"
  fi
  echo 'New release failed its health check; previous release restored when available.' >&2
  exit 1
fi

install -m 644 "$RELEASE/deploy/public_html/.htaccess" "$PUBLIC_HTML/.htaccess.next"
mv -f "$PUBLIC_HTML/.htaccess.next" "$PUBLIC_HTML/.htaccess"

# Check the actual Apache entry page as well as the Node health endpoint.
# A local certificate pin verifies this server while an initial self-signed
# certificate is awaiting administrator replacement. It does not establish
# public browser trust; a normal CA-validated request is always tried first.
FRONTEND_CHECK="$(mktemp "$SHARED/run/homepage-XXXXXX")"
if { curl --fail --silent --max-time 15 --resolve aron.ma:443:89.117.61.146 \
       https://aron.ma/ --output "$FRONTEND_CHECK" ||
     curl --fail --silent --show-error --max-time 15 --cacert "$HOME/ssl.cert" \
       --resolve aron.ma:443:89.117.61.146 https://aron.ma/ --output "$FRONTEND_CHECK"; } &&
     cmp --silent "$RELEASE/dist/index.html" "$FRONTEND_CHECK"; then
  rm -f -- "$FRONTEND_CHECK"
else
  rm -f -- "$FRONTEND_CHECK"
  if [[ -f "$PREVIOUS_HTACCESS" ]]; then
    install -m 644 "$PREVIOUS_HTACCESS" "$PUBLIC_HTML/.htaccess"
  else
    rm -f -- "$PUBLIC_HTML/.htaccess"
  fi
  stop_service || true
  if [[ -n "$PREVIOUS" && -d "$PREVIOUS" ]]; then
    ln -sfn "$PREVIOUS" "$APP_ROOT/current.rollback"
    mv -Tf "$APP_ROOT/current.rollback" "$APP_ROOT/current"
    install -m 750 "$PREVIOUS/deploy/start-services.sh" "$APP_ROOT/start-services.sh"
    ARON_DEPLOY_START=1 "$APP_ROOT/start-services.sh"
  fi
  echo 'Apache did not serve the expected homepage; previous release restored when available.' >&2
  exit 1
fi
install -m 750 "$RELEASE/deploy/ci-entrypoint.sh" "$APP_ROOT/ci-entrypoint.sh"
install -m 750 "$RELEASE/deploy/deploy.sh" "$APP_ROOT/deploy.sh.next"
mv -f "$APP_ROOT/deploy.sh.next" "$APP_ROOT/deploy.sh"
(
  crontab -l 2>/dev/null | grep -Fv "$APP_ROOT/start-services.sh" || true
  printf '@reboot %s/start-services.sh >/dev/null 2>&1\n' "$APP_ROOT"
  printf '* * * * * %s/start-services.sh >/dev/null 2>&1\n' "$APP_ROOT"
) | crontab -
echo "Deployed $SHA to the ARON Virtualmin account."
