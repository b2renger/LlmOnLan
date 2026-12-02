#!/bin/bash
# SVG_TRACE_PLAN step 0: draw each <name>.svg of a folder to <name>.png with headless Chrome (Git Bash on Windows).
# The SVG goes through an <img>, where a browser runs no script and loads nothing else: the model's output is
# untrusted text. Chrome gets a profile of its own in the folder, never the person's.
#   render.sh <folder of .svg> [size, default 1024]
set -u
DIR=$(cd "$1" && pwd -W 2>/dev/null || pwd); SIZE=${2:-1024}
CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
for svg in "$1"/*.svg; do
  n=$(basename "$svg" .svg)
  printf '<!doctype html><body style="margin:0;background:#fff"><img src="%s.svg" style="width:%spx;height:%spx;object-fit:contain;display:block"></body>' "$n" "$SIZE" "$SIZE" > "$1/$n.html"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --no-first-run --no-default-browser-check \
    --user-data-dir="$DIR/.chrome-profile" --window-size="$SIZE,$SIZE" --screenshot="$DIR/$n.png" "file:///$DIR/$n.html" 2>/dev/null
  rm -f "$1/$n.html"
  [ -f "$1/$n.png" ] && echo "$n.png" || echo "$n: no render"
done
