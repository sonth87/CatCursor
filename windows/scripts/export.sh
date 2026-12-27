#!/usr/bin/env bash
# Refresh windows/ui/data after changing animals, words or voices. Needs a Mac; the result is committed.
set -euo pipefail
cd "$(dirname "$0")/../.."
work="$(mktemp -d)"
trap 'rm -r "$work"' EXIT
cp windows/scripts/export.swift "$work/main.swift"
sources=()
for f in Sources/CatCursor/*/*.swift; do [[ "$f" == */App.swift ]] || sources+=("$f"); done
xcrun swiftc -swift-version 5 -O "$work/main.swift" "${sources[@]}" -o "$work/export"
"$work/export" windows/ui/data
