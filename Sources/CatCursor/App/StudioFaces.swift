import SwiftUI

/// The two pages of the studio: a black cat with golden eyes, and a mouse made the same way.
struct StudioFace: View {
  let page: CatSettings.Page
  var height: CGFloat = 25

  private static let cat = path(
    """
    M9 6C8 5 6 6 6 8L9 41C10 50 18 54 27 53L38 52C41 56 45 60 51 60C56 60 60 56 58 52C57 50 54 50 53 52C52 54 49 53 47 50\
    C52 45 53 39 51 33L52 17C52 14 49 13 47 15L37 24C34 23 31 23 28 24Z
    """)
  /// Round ears, a pointed chin and a long thin tail.
  private static let mouse = path(
    """
    M14 29C8 30 3 25 3 18C3 11 8 7 14 8C19 9 22 12 23 17C27 15 33 15 37 17C38 11 42 8 47 8C53 8 57 13 56 19\
    C55 26 51 29 46 28C48 32 48 36 46 40C43 48 36 54 30 56C24 54 17 48 14 41C12 37 12 33 14 29Z
    """)
  private static let mouseTail = path("M38 50C43 58 50 60 54 56C58 52 56 46 61 43")

  /// Around the drawing and its pale edge.
  private var field: CGRect {
    page == .animal ? CGRect(x: 2, y: 2, width: 60.5, height: 61.8) : CGRect(x: -1, y: 3, width: 67, height: 61.8)
  }

  var body: some View {
    let field = field
    Canvas { context, size in
      context.scaleBy(x: size.width / field.width, y: size.height / field.height)
      context.translateBy(x: -field.minX, y: -field.minY)
      let edge = GraphicsContext.Shading.color(.catHex("F6F6F3")), ink = GraphicsContext.Shading.color(.catHex("050505"))
      let gold = GraphicsContext.Shading.color(.catHex("E9B53A"))
      func round(_ width: CGFloat) -> StrokeStyle { StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round) }
      func circle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path { Path(ellipseIn: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r)) }

      if page == .animal {
        context.stroke(Self.cat, with: edge, style: round(7))
        context.fill(Self.cat, with: ink)
        for eye in [circle(21, 37, 4.6), circle(37, 36, 4.6)] { context.stroke(eye, with: gold, lineWidth: 3) }
      } else {
        context.stroke(Self.mouseTail, with: edge, style: round(11))
        context.stroke(Self.mouse, with: edge, style: round(7))
        context.stroke(Self.mouseTail, with: ink, style: round(4))
        context.fill(Self.mouse, with: ink)
        let pink = GraphicsContext.Shading.color(.catHex("E6A3A0"))
        for spot in [circle(13, 18, 5), circle(46.7, 18, 5), circle(30, 50.5, 2.8)] { context.fill(spot, with: pink) }
        for eye in [circle(22, 35, 4.6), circle(38, 34.5, 4.6)] { context.stroke(eye, with: gold, lineWidth: 3) }
      }
    }
    .frame(width: height * field.width / field.height, height: height)
    .accessibilityHidden(true)
  }

  /// The M, L, C and Z of an SVG path, each letter written out.
  private static func path(_ data: String) -> Path {
    var path = Path()
    let scanner = Scanner(string: data)
    func point() -> CGPoint { CGPoint(x: scanner.scanDouble() ?? 0, y: scanner.scanDouble() ?? 0) }
    while let command = scanner.scanCharacter() {
      switch command {
      case "M": path.move(to: point())
      case "L": path.addLine(to: point())
      case "C":
        let a = point(), b = point()
        path.addCurve(to: point(), control1: a, control2: b)
      default: path.closeSubpath()
      }
    }
    return path
  }
}
