#!/usr/bin/env bash
# Lays out the whole site in a folder: the landing page, the app from dist/ in app/, and what sends old addresses there.
# usage: assemble.sh <empty folder>
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd) root=$(cd "$(dirname "$0")/../.." && pwd) to=$1
cp -R "$root/site/." "$to/"
cp "$root/node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2" "$to/bricolage.woff2"
# Browsers keep files for ten minutes, so a new page could be shown with the old styles. A file that changes gets a new address.
stamp() { # <file> <what mentions it>...
  local name=$1 v
  v=$(shasum "$to/$name" | cut -c1-8)
  shift
  NAME=$name V=$v perl -pi -e 's/(?<=["(])\Q$ENV{NAME}\E(?=[")])/$ENV{NAME}?$ENV{V}/g' "$@"
}
for f in "$to"/*.webp "$to"/*.svg "$to"/*.woff2; do stamp "${f##*/}" "$to/index.html" "$to/style.css"; done
stamp style.css "$to/index.html"
cp -R "$root/dist" "$to/app"
# The same page as the app's. It takes its styles and font from there.
cp -R "$root/dist/colophon" "$to/colophon"
cp "$here/404.html" "$here/sw.js" "$to/"
# An installed prototype goes on showing its offline copy until something at its own address ends that.
for n in 1 2 3 4; do mkdir "$to/prototype-$n" && cp "$here/sw.js" "$to/prototype-$n/"; done
touch "$to/.nojekyll"
