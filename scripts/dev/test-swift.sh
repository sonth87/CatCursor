#!/bin/bash
# InputTests on a Mac that has the command line tools but no Xcode (there "swift test" finds no XCTest)
set -e
cd "$(dirname "$0")/../.."; O=$PWD/.build/tests; mkdir -p "$O"
{ echo "import AppKit"; grep -v '^import XCTest\|^@testable\|^import AppKit' Tests/CatCursorTests/InputTests.swift; } > "$O/tests.swift"
{ echo "import Foundation"; echo "@main struct Run { @MainActor static func main() throws { let t = InputTests()"
  sed -nE 's/^  func (test[A-Za-z]+)\(\)( throws)? \{/\1 \2/p' "$O/tests.swift" | while read -r n th; do echo "print(\"$n\"); ${th:+try }t.$n()"; done
  echo 'print(failures == 0 ? "all passed" : "\(failures) failures"); if failures > 0 { exit(1) } } }'; } > "$O/run.swift"
find Sources/CatCursor -name '*.swift' ! -name App.swift -print0 | xargs -0 swiftc -swift-version 6 -o "$O/run" scripts/dev/xctest.swift "$O/tests.swift" "$O/run.swift"
"$O/run"
