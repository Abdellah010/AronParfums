#!/usr/bin/env bash
set -Eeuo pipefail
if [[ "${SSH_ORIGINAL_COMMAND:-}" =~ ^deploy\ ([0-9a-f]{40})$ ]]; then
  exec "$HOME/apps/aron/deploy.sh" "${BASH_REMATCH[1]}"
fi
echo 'Only an exact production deploy command is permitted.' >&2
exit 64
