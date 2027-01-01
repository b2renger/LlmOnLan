#!/bin/sh
# A double-click on a Mac. On Linux: sh start.command
cd "$(dirname "$0")" || exit 1
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(parseInt(process.versions.node) < 18 ? 1 : 0)'; then
  printf '\n  This app needs Node.js, version 18 or newer.\n  Get it from https://nodejs.org (the button marked LTS), install it, then start this app again.\n\n'
  exit 1
fi
exec node server.mjs "$@"
