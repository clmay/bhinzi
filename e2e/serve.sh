#!/usr/bin/env bash
# Builds the app, then serves it, and the whole website as it's published, each on a port of its own.
# usage: serve.sh <app port> <site port>
set -euo pipefail
npm run build
site=$(mktemp -d)
trap 'kill 0' EXIT
.github/pages/assemble.sh "$site"
# Vite allows one preview at a time. These two only read, so they can't get in each other's way.
npx vite preview --bypass-lock --strictPort --port "$2" --outDir "$site" &
# The app is what's waited for, so the website has to be up first.
until curl -sf -o /dev/null "http://localhost:$2/"; do sleep 0.2; done
npx vite preview --bypass-lock --strictPort --port "$1"
