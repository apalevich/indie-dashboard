#!/bin/sh
# Called by the Kindle over SSH: renders the pages and sends them as a tar stream.
cd "$(dirname "$0")" || exit 1
# Non-interactive SSH sessions often lack nvm's PATH, so fall back to the newest nvm Node.
NODE="${NODE:-$(command -v node || ls -d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | tail -n 1)}"
out=$(mktemp -d) || exit 1
trap 'rm -rf "$out"' EXIT
nice -n 15 "$NODE" render.mjs "$out" >&2 || exit 1
tar -C "$out" -cf - .
