#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir "$1"
cp .nojekyll index.html style.css app.mjs geometry.mjs engine.mjs melbourne.json DATA.md LICENSE "$1/"
