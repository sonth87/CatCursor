// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "CatCursor",
  platforms: [.macOS(.v14)],
  targets: [
    .executableTarget(name: "CatCursor"),
    .testTarget(name: "CatCursorTests", dependencies: ["CatCursor"])
  ]
)
