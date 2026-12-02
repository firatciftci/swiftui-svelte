#!/bin/sh
set -eu

login_path="$("${SHELL:-/bin/zsh}" -lc 'printf "%s" "$PATH"' </dev/null 2>/dev/null || true)"
PATH="$login_path:/opt/homebrew/bin:/usr/local/bin:$PATH"
export PATH

cd "$SRCROOT/../../.."
node node_modules/vite/bin/vite.js build --config bench/vite.config.ts
