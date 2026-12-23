#!/usr/bin/env bash
# Flatten the organized repo into the published site.
# Pages link to each other by bare filename, so the site stays flat.
# Usage: scripts/build.sh [output-dir]   (default: _site, must not exist yet)
set -euo pipefail
cd "$(dirname "$0")/.."
out="${1:-_site}"
if [[ -e "$out" ]]; then
  echo "$out already exists; remove it or pass another output dir" >&2
  exit 1
fi
python3 scripts/sync_ask_course.py --check
python3 scripts/stamp_shared.py --check
mkdir -p "$out"
cp index.html .nojekyll "$out/"
cp assets/* "$out/"
for f in tracks/*/*; do
  name="$(basename "$f")"
  if [[ -e "$out/$name" ]]; then
    echo "duplicate filename across folders: $name" >&2
    exit 1
  fi
  cp "$f" "$out/"
done
python3 scripts/build_bank.py "$out"
python3 scripts/check_links.py "$out"
