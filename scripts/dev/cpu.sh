#!/usr/bin/env bash
# What the animals cost: processor time and memory of the built app and the web processes that belong to it, and how busy the whole graphics chip is.
# scripts/dev/cpu.sh [seconds] [app] [pattern]   the app (dist/Cat Cursor.app), and only the cases whose name matches
# A copy with settings of its own; the other running programs count for the graphics chip and the window server only.
set -euo pipefail
cd "$(dirname "$0")/../.."
secs="${1:-60}" source="${2:-dist/Cat Cursor.app}" only="${3:-.}"
work="$(mktemp -d)" id="io.github.sonth87.CatCursorProbe.$(uuidgen)" pid=
trap '[[ -z $pid ]] || kill "$pid" 2>/dev/null || true; defaults delete "$id" 2>/dev/null || true; rm -r "$work"' EXIT
app="$work/Probe.app"
ditto "$source" "$app"
plutil -replace CFBundleIdentifier -string "$id" "$app/Contents/Info.plist"
codesign --force --sign - --entitlements scripts/app.entitlements "$app" 2>/dev/null
webs() { ps -axo pid=,comm= | awk '/com.apple.WebKit/ { print $1 }' | sort; }
# seconds of processor time so far: the app, its pages, the process that draws for them, the window server
used() {
  ps -axo pid=,time=,comm= | awk -v pid="$pid" -v ours=" $ours " '
    { n = split($2, t, ":"); s = 0; for (i = 1; i <= n; i++) s = s * 60 + t[i] }
    $1 == pid { a += s } /WindowServer/ { v += s } index(ours, " " $1 " ") { if (/WebKit.WebContent/) w += s; else if (/WebKit.GPU/) g += s }
    END { print a + 0, w + 0, g + 0, v + 0 }'
}
memory() { for p in $pid $ours; do footprint -p "$p" 2>/dev/null | awk '/phys_footprint:/ { v = $2; if ($3 == "KB") v /= 1024; if ($3 == "GB") v *= 1024; print v; exit }'; done | awk '{ s += $1 } END { printf "%.0f", s }'; }
chip() { ioreg -r -d 1 -w 0 -c IOAccelerator | grep -o '"Device Utilization %"=[0-9]*' | head -1 | cut -d= -f2; }
measure() { # name, on, manner, animals beside the first, things
  local name="$1"
  [[ $name =~ $only ]] || return 0
  defaults write "$id" cat.manner "$3"; defaults write "$id" cat.enabled -bool "$2"; defaults write "$id" cat.sounds -bool false
  defaults write "$id" cat.selectedStyle marmalade
  defaults write "$id" cat.pack -array $4
  defaults write "$id" cat.furniture -array $5
  webs > "$work/before"
  "$app/Contents/MacOS/CatCursor" 2>/dev/null & pid=$!
  sleep 15
  kill -0 "$pid"
  ours="$(webs | comm -13 "$work/before" - | tr '\n' ' ')"
  local a b g=0 n=0; a="$(used)"
  for ((n = 0; n < secs; n++)); do g=$((g + $(chip))); sleep 0.95; done
  b="$(used)"
  echo "$a $b" | awk -v n="$name" -v s="$secs" -v g="$((g / secs))" -v m="$(memory)" '{ printf "%-22s app %5.1f  pages %5.1f  drawing %5.1f  together %5.1f %% of a core | %4d MB | window server %4.1f %%, graphics chip %d %% (everything)\n", n, ($5-$1)/s*100, ($6-$2)/s*100, ($7-$3)/s*100, ($5+$6+$7-$1-$2-$3)/s*100, m, ($8-$4)/s*100, g }'
  kill "$pid"; wait "$pid" 2>/dev/null || true; pid=
  sleep 3
}
five="husky corgi siamese midnight scottish"
measure "switched off" false roam "" ""
measure "one follows" true follow "" ""
measure "one roams" true roam "" ""
measure "one with butterflies" true roam "" "butterfly"
measure "six roam" true roam "$five" ""
measure "six with things" true roam "$five" "house bowls catbed tunnel butterfly heap mousie ball"
