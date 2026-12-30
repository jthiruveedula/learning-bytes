#!/bin/sh
# Build the streaming lessons with the Blood pilot and compare them with the committed pages.
# Needs `blood` v0.0.28 on PATH. Output goes to a temporary directory, never into the repo.
set -eu
cd "$(dirname "$0")"
src=../../tracks/04-streaming
tmp=$(mktemp -d "${TMPDIR:-/tmp}/blood-pilot.XXXXXX")
trap 'rm -rf "$tmp"' EXIT

blood build --release -o "$tmp/blood-pilot"
"$tmp/blood-pilot" split "$src" "$tmp/work"
"$tmp/blood-pilot" build "$tmp/work" "$tmp/out"

status=0
for page in "$src"/*.html; do
    name=${page##*/}
    if cmp -s "$page" "$tmp/out/$name"; then
        echo "identical  $name"
    else
        echo "DIFFERENT  $name"
        status=1
    fi
done
wc -c "$tmp"/work/partials/* "$tmp"/work/pages/* | tail -1
exit $status
