import SwiftUI

/// The two pages of the studio: a black cat with golden eyes, and a black mouse to go with it.
struct StudioFace: View {
  let page: CatSettings.Page
  var height: CGFloat = 25

  private static let cat = path(
    """
    M9 6C8 5 6 6 6 8L9 41C10 50 18 54 27 53L38 52C41 56 45 60 51 60C56 60 60 56 58 52C57 50 54 50 53 52C52 54 49 53 47 50\
    C52 45 53 39 51 33L52 17C52 14 49 13 47 15L37 24C34 23 31 23 28 24Z
    """)
  /// One big ear, one small, and a snout that points to the left. On a field of 120 x 120.
  private static let mouse = path("M14 66C18 55 36 45 58 43C80 41 93 52 91 69C89 85 73 91 51 89C31 87 15 76 14 66Z")
  private static let mouseTail = path("M77 86C85 97 100 98 106 89C109 83 103 77 97 80")
  private static let bigEar = Path(ellipseIn: CGRect(x: -22, y: -19, width: 44, height: 38))
    .applying(CGAffineTransform(translationX: 44, y: 33).rotated(by: -22 * .pi / 180))

  /// Around the drawing and its pale edge.
  private var field: CGRect {
    page == .animal ? CGRect(x: 2, y: 2, width: 60.5, height: 61.8) : CGRect(x: 6, y: 6, width: 112, height: 99.5)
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
        let white = GraphicsContext.Shading.color(.white), black = GraphicsContext.Shading.color(.catHex("0A0A0A"))
        let shapes = [Self.bigEar, circle(84, 40, 13.5), Self.mouse]
        context.stroke(Self.mouseTail, with: white, style: round(18.5))
        for shape in shapes { context.stroke(shape, with: white, style: round(13)) }
        context.stroke(Self.mouseTail, with: black, style: round(6))
        for shape in shapes { context.fill(shape, with: black) }
        for (x, y, r) in [(48, 67, 9.8), (71, 64.5, 10.4)] as [(CGFloat, CGFloat, CGFloat)] {
          context.fill(circle(x, y, r), with: .color(.catHex("EBB737")))
          context.fill(circle(x - 0.5, y, r * 0.455), with: black)
        }
        context.fill(circle(16.5, 66.5, 4.4), with: .color(.catHex("F094A7")))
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
