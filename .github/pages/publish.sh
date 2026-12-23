#!/usr/bin/env bash
# Makes the gh-pages branch hold the site as it is now, and nothing else: the app in app/, and what sends old addresses there.
# usage: publish.sh <repository url>
set -euo pipefail
url=$1 here=$(cd "$(dirname "$0")" && pwd) root=$PWD
site=$(mktemp -d)
git clone -q --depth 1 --branch gh-pages "$url" "$site"
cd "$site"
find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -R "$root/dist" app
cp "$here/404.html" "$here/sw.js" .
# An installed prototype goes on showing its offline copy until something at its own address ends that.
for n in 1 2 3 4; do mkdir "prototype-$n" && cp "$here/sw.js" "prototype-$n/"; done
touch .nojekyll
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A
git diff --cached --quiet && { echo "Nothing changed"; exit 0; }
git commit -q -m "Publish ${GITHUB_SHA:-}"
git push -q origin gh-pages
