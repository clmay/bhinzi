#!/usr/bin/env bash
# Lays out the whole site in a folder: the landing page, the app from dist/ in app/, and what sends old addresses there.
# usage: assemble.sh <empty folder>
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd) root=$(cd "$(dirname "$0")/../.." && pwd) to=$1
cp -R "$root/site/." "$to/"
cp "$root/node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2" "$to/bricolage.woff2"
cp -R "$root/dist" "$to/app"
# The same page as the app's. It takes its styles and font from there.
cp -R "$root/dist/colophon" "$to/colophon"
cp "$here/404.html" "$here/sw.js" "$to/"
# An installed prototype goes on showing its offline copy until something at its own address ends that.
for n in 1 2 3 4; do mkdir "$to/prototype-$n" && cp "$here/sw.js" "$to/prototype-$n/"; done
touch "$to/.nojekyll"
