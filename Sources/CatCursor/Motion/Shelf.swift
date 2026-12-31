import CoreGraphics

/// Life on the upper edge of the Dock instead of all over the desktop: how far above it things stand and toys lie, in units of the drawing.
/// The animals keep to a lane just around that, see shelf.js. things.js of the Windows version has the same numbers.
enum Shelf {
  static let toy = 14.0, thing = 24.0
  static func line(_ ground: CGRect, _ units: Double, scale: Double) -> CGFloat { ground.minY + units * scale }
  /// How far above it the foot of a thing is that reaches this far below its foot: a pond is not to hang over the Dock.
  static func foot(below: Double) -> Double { max(thing, below - 6) }
}
