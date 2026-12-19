#!/usr/bin/env bash
set -Eeuo pipefail
umask 027

[[ "$(id -un)" == aron && "$HOME" == /home/aron ]] || { echo 'Run this as the aron hosting account.' >&2; exit 77; }
[[ "$(uname -s)" == Linux && "$(uname -m)" == x86_64 ]] || { echo 'This runtime requires Linux x86_64.' >&2; exit 78; }
ROOT="$HOME/apps/aron/runtime"
VERSION=24.24.0
CHECKSUM=e18ff625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
TARGET="$ROOT/node-v$VERSION"
ARCHIVE="$ROOT/node-v$VERSION-linux-x64.tar.xz"
mkdir -p "$ROOT"
if [[ -x "$TARGET/bin/node" ]] && [[ "$("$TARGET/bin/node" --version)" == "v$VERSION" ]]; then
  exit 0
fi
[[ ! -e "$TARGET" ]] || { echo 'An incomplete runtime directory already exists; inspect it before retrying.' >&2; exit 73; }
curl --fail --location --retry 3 --max-time 180 "https://nodejs.org/dist/v$VERSION/node-v$VERSION-linux-x64.tar.xz" --output "$ARCHIVE"
printf '%s  %s\n' "$CHECKSUM" "$ARCHIVE" | sha256sum --check --status
mkdir "$TARGET"
tar --extract --xz --file "$ARCHIVE" --strip-components=1 --directory "$TARGET"
[[ "$("$TARGET/bin/node" --version)" == "v$VERSION" ]]
rm -- "$ARCHIVE"
echo "Installed private Node.js v$VERSION runtime."
