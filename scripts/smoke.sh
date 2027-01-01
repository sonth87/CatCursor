#!/usr/bin/env bash
# Exercise the signed bundle's WebKit resources with an isolated preferences domain.
set -euo pipefail
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
trap 'rm -r "$work"' EXIT
app="$work/Probe.app"
ditto "dist/Cat Cursor.app" "$app"
plutil -replace CFBundleIdentifier -string "io.github.sonth87.CatCursorProbe.$(uuidgen)" "$app/Contents/Info.plist"
cp Tests/WebKit/Smoke.swift "$work/main.swift"
sources=()
for f in Sources/CatCursor/*/*.swift; do
  [[ "$f" == */App.swift ]] || sources+=("$f")
done
mcache="${CATCURSOR_MODULE_CACHE:-/tmp/catcursor-module-cache}-arm64"
mkdir -p "$mcache"
xcrun swiftc -swift-version 6 -module-cache-path "$mcache" \
  "$work/main.swift" "${sources[@]}" -o "$app/Contents/MacOS/CatCursor"
codesign --force --sign - --entitlements scripts/app.entitlements "$app"
"$app/Contents/MacOS/CatCursor" -AppleLanguages "(${LANG_CODE:-en})"
