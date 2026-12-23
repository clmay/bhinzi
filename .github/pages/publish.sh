#!/usr/bin/env bash
# Puts dist/ on the gh-pages branch as a folder named after this branch, and leaves the other prototypes' folders alone.
# usage: publish.sh <repository url> <folder>
set -euo pipefail
url=$1 folder=$2 here=$(cd "$(dirname "$0")" && pwd) dist=$PWD/dist

# Another prototype may publish at the same moment: start again from what it left.
for try in 1 2 3 4 5; do
  site=$(mktemp -d)
  git clone -q --depth 1 --branch gh-pages "$url" "$site"
  cd "$site"
  find . -mindepth 1 -maxdepth 1 ! -name .git ! -name 'prototype-*' -exec rm -rf {} +
  rm -rf "$folder"
  cp -R "$dist" "$folder"
  # The root holds no app: a 404 page, and the end of the offline copy prototype 1 once kept for the whole address.
  cp "$here/404.html" "$here/sw.js" .
  touch .nojekyll
  git config user.name "github-actions[bot]"
  git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
  git add -A
  git diff --cached --quiet && { echo "Nothing changed"; exit 0; }
  git commit -q -m "Publish $folder ${GITHUB_SHA:-}"
  git push -q origin gh-pages && exit 0
  sleep $((try * 3))
done
exit 1
