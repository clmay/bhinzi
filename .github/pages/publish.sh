#!/usr/bin/env bash
# Makes the gh-pages branch hold the site as it is now, and nothing else.
# usage: publish.sh <repository url>
set -euo pipefail
url=$1 here=$(cd "$(dirname "$0")" && pwd)
site=$(mktemp -d)
git clone -q --depth 1 --branch gh-pages "$url" "$site"
cd "$site"
find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
"$here/assemble.sh" "$site"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A
git diff --cached --quiet && { echo "Nothing changed"; exit 0; }
git commit -q -m "Publish ${GITHUB_SHA:-}"
git push -q origin gh-pages
