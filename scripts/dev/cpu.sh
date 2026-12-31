#!/usr/bin/env bash
# What the animals cost: processor time of the built app and its web pages, with one, with five and with five and their things.
# scripts/dev/cpu.sh [seconds] [picture of the screen.png] ; a copy with settings of its own, but quit other apps with web views first
set -euo pipefail
cd "$(dirname "$0")/../.."
secs="${1:-60}" shot="${2:-}"
work="$(mktemp -d)" id="io.github.sonth87.CatCursorProbe.$(uuidgen)" pid=
trap '[[ -z $pid ]] || kill "$pid" 2>/dev/null || true; defaults delete "$id" 2>/dev/null || true; rm -r "$work"' EXIT
app="$work/Probe.app"
ditto "dist/Cat Cursor.app" "$app"
plutil -replace CFBundleIdentifier -string "$id" "$app/Contents/Info.plist"
codesign --force --sign - "$app"
# seconds of processor time so far: the app, all pages, the process that draws for them, the window server
used() {
  ps -axo pid=,time=,comm= | awk -v pid="$pid" '
    { n = split($2, t, ":"); s = 0; for (i = 1; i <= n; i++) s = s * 60 + t[i] }
    $1 == pid { a += s } /WebKit.WebContent/ { w += s } /WebKit.GPU/ { g += s } /WindowServer/ { v += s }
    END { print a + 0, w + 0, g + 0, v + 0 }'
}
measure() { # name, animals beside the first, things
  local name="$1"; shift
  defaults write "$id" cat.manner roam; defaults write "$id" cat.enabled -bool true; defaults write "$id" cat.sounds -bool false
  defaults write "$id" cat.selectedStyle marmalade
  defaults write "$id" cat.pack -array $1
  defaults write "$id" cat.furniture -array $2
  "$app/Contents/MacOS/CatCursor" & pid=$!
  sleep 15
  kill -0 "$pid"
  local a b; a="$(used)"; sleep "$secs"; b="$(used)"
  echo "$a $b" | awk -v n="$name" -v s="$secs" '{ printf "%-24s app %.2f  pages %.2f  gpu %.2f  together %.2f cores  (window server %.2f)\n", n, ($5-$1)/s, ($6-$2)/s, ($7-$3)/s, ($5+$6+$7-$1-$2-$3)/s, ($8-$4)/s }'
  [[ -z $shot ]] || screencapture -x "${shot%.png}-${name// /-}.png" || true
  kill "$pid"; wait "$pid" 2>/dev/null || true; pid=
  sleep 3
}
measure "one" "" ""
measure "five" "husky corgi siamese midnight" ""
measure "five with things" "husky corgi siamese midnight" "house bowls catbed tunnel butterfly heap"
