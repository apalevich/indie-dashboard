#!/bin/sh
# Called by the Kindle over SSH: renders the pages and sends them as a tar stream.
cd "$(dirname "$0")" || exit 1
# Non-interactive SSH sessions often lack nvm's PATH, and the system node may be old:
# take the first of $NODE, nvm's newest, then PATH's node that is version 22 or newer.
for NODE in "$NODE" $(ls -d "$HOME"/.nvm/versions/node/*/bin/node 2>/dev/null | sort -rV) "$(command -v node)"; do
  [ -x "$NODE" ] && "$NODE" -e 'process.exit(+process.versions.node.split(".")[0] < 22 ? 1 : 0)' 2>/dev/null && break
done
out=$(mktemp -d) || exit 1
trap 'rm -rf "$out"' EXIT
nice -n 15 "$NODE" render.mjs "$out" >&2 || exit 1
tar -C "$out" -cf - .
