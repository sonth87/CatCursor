import SwiftUI

/// The icons of the studio, all drawn in one hand: a round line on a field of 24 x 24, with a breath of the same colour inside.
enum StudioIcon {
  case coat, face, shape, extras, trail, sticker
  case follow, life, reacts
  case pointer, click
  case animals
}

struct StudioIconView: View {
  let icon: StudioIcon
  var side: CGFloat = 24

  var body: some View {
    Canvas { context, size in
      context.scaleBy(x: size.width / 24, y: size.height / 24)
      Pen(context: context).draw(icon)
    }
    .frame(width: side, height: side)
    .accessibilityHidden(true)
  }
}

private struct Pen {
  let context: GraphicsContext

  private func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x, y: y) }

  private func line(_ path: Path, _ width: CGFloat = 1.6) {
    context.stroke(path, with: .foreground, style: StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round))
  }
  private func tint(_ path: Path) {
    var soft = context
    soft.opacity = 0.24
    soft.fill(path, with: .foreground)
  }
  private func body(_ path: Path) {
    tint(path)
    line(path)
  }
  private func solid(_ path: Path) { context.fill(path, with: .foreground) }
  private func dot(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) { solid(circle(x, y, r)) }

  private func circle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path {
    Path(ellipseIn: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r))
  }
  private func path(_ build: (inout Path) -> Void) -> Path { Path(build) }
  private func stroke(_ from: CGPoint, _ to: CGPoint, bend: CGPoint? = nil, _ width: CGFloat = 1.6) {
    line(
      path {
        $0.move(to: from)
        if let bend { $0.addQuadCurve(to: to, control: bend) } else { $0.addLine(to: to) }
      }, width)
  }

  /// Four points drawn in towards the middle.
  private func sparkle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) {
    solid(
      path {
        $0.move(to: p(x, y - r))
        for (dx, dy) in [(r, 0), (0, r), (-r, 0), (0, -r)] as [(CGFloat, CGFloat)] {
          $0.addQuadCurve(to: p(x + dx, y + dy), control: p(x, y))
        }
      })
  }

  private func paw(_ x: CGFloat, _ y: CGFloat, _ scale: CGFloat, outlined: Bool) {
    let place = CGAffineTransform(translationX: x, y: y).scaledBy(x: scale, y: scale)
    for (tx, ty, turn) in [(-6.9, -0.9, -0.5), (-2.6, -5.4, -0.14), (2.6, -5.4, 0.14), (6.9, -0.9, 0.5)] as [(CGFloat, CGFloat, CGFloat)] {
      let toe = Path(ellipseIn: CGRect(x: -1.75, y: -2.4, width: 3.5, height: 4.8))
        .applying(CGAffineTransform(translationX: tx, y: ty).rotated(by: turn)).applying(place)
      if outlined { body(toe) } else { solid(toe) }
    }
    let pad = path {
      $0.move(to: p(0, 0.2))
      $0.addCurve(to: p(5.2, 5.6), control1: p(2.6, 0.2), control2: p(5.2, 3.1))
      $0.addCurve(to: p(0, 7.7), control1: p(5.2, 8.9), control2: p(2.2, 7.7))
      $0.addCurve(to: p(-5.2, 5.6), control1: p(-2.2, 7.7), control2: p(-5.2, 8.9))
      $0.addCurve(to: p(0, 0.2), control1: p(-5.2, 3.1), control2: p(-2.6, 0.2))
      $0.closeSubpath()
    }.applying(place)
    if outlined { body(pad) } else { solid(pad) }
  }

  /// The arrow of a pointer with its tip at the given spot.
  private func arrow(_ x: CGFloat, _ y: CGFloat, _ scale: CGFloat) -> Path {
    path {
      $0.move(to: p(0, 0))
      $0.addLine(to: p(0, 13.6))
      $0.addLine(to: p(3.5, 10.5))
      $0.addLine(to: p(5.9, 15.6))
      $0.addLine(to: p(8.5, 14.4))
      $0.addLine(to: p(6.1, 9.4))
      $0.addLine(to: p(10.6, 9))
      $0.closeSubpath()
    }.applying(CGAffineTransform(translationX: x, y: y).scaledBy(x: scale, y: scale))
  }

  func draw(_ icon: StudioIcon) {
    switch icon {
    case .coat:  // a painter's palette
      body(
        path {
          $0.move(to: p(12, 3))
          $0.addCurve(to: p(3, 12), control1: p(7, 3), control2: p(3, 7))
          $0.addCurve(to: p(12, 21), control1: p(3, 17), control2: p(7, 21))
          $0.addCurve(to: p(13.4, 17.6), control1: p(14, 21), control2: p(14.4, 19.2))
          $0.addCurve(to: p(15.4, 14.6), control1: p(12.4, 16), control2: p(13.4, 14.6))
          $0.addLine(to: p(17.6, 14.6))
          $0.addCurve(to: p(21, 11), control1: p(19.8, 14.6), control2: p(21, 13.2))
          $0.addCurve(to: p(12, 3), control1: p(21, 6.4), control2: p(17, 3))
          $0.closeSubpath()
        })
      dot(7.3, 12.2, 1.35)
      dot(9.3, 7.8, 1.35)
      dot(14, 7, 1.35)
      dot(17.4, 10.3, 1.35)
    case .face:
      body(
        path {
          $0.move(to: p(4.2, 4.4))
          $0.addQuadCurve(to: p(5.2, 3.9), control: p(4.3, 3.4))
          $0.addLine(to: p(9.2, 6.7))
          $0.addQuadCurve(to: p(14.8, 6.7), control: p(12, 6))
          $0.addLine(to: p(18.8, 3.9))
          $0.addQuadCurve(to: p(19.8, 4.4), control: p(19.7, 3.4))
          $0.addCurve(to: p(20.6, 13), control1: p(20.2, 8), control2: p(20.6, 10))
          $0.addCurve(to: p(12, 20.4), control1: p(20.6, 17.6), control2: p(16.8, 20.4))
          $0.addCurve(to: p(3.4, 13), control1: p(7.2, 20.4), control2: p(3.4, 17.6))
          $0.addCurve(to: p(4.2, 4.4), control1: p(3.4, 10), control2: p(3.8, 8))
          $0.closeSubpath()
        })
      for x in [8.4, 15.6] as [CGFloat] { solid(Path(ellipseIn: CGRect(x: x - 1.2, y: 10.2, width: 2.4, height: 3.2))) }
      line(
        path {
          $0.move(to: p(9.7, 15.8))
          $0.addQuadCurve(to: p(12, 15.4), control: p(11.2, 17.4))
          $0.addQuadCurve(to: p(14.3, 15.8), control: p(12.8, 17.4))
        }, 1.4)
    case .shape:  // sitting, seen from behind
      stroke(p(16.4, 19.6), p(20.2, 12.4), bend: p(22.4, 18.6), 1.8)
      body(
        path {
          $0.move(to: p(6.7, 3.2))
          $0.addLine(to: p(9.2, 5))
          $0.addQuadCurve(to: p(12.6, 5), control: p(10.9, 4.5))
          $0.addLine(to: p(15.1, 3.2))
          $0.addCurve(to: p(14, 10.6), control1: p(15.7, 6.4), control2: p(15.7, 8.8))
          $0.addCurve(to: p(16.4, 20.6), control1: p(17.2, 13), control2: p(18.4, 18))
          $0.addLine(to: p(5.4, 20.6))
          $0.addCurve(to: p(7.8, 10.6), control1: p(3.4, 18), control2: p(4.6, 13))
          $0.addCurve(to: p(6.7, 3.2), control1: p(6.1, 8.8), control2: p(6.1, 6.4))
          $0.closeSubpath()
        })
    case .extras:  // a bow tie
      for side in [-1, 1] as [CGFloat] {
        body(
          path {
            $0.move(to: p(2.2, -1.6))
            $0.addCurve(to: p(8.4, -5.4), control1: p(4.6, -4), control2: p(6.6, -5.4))
            $0.addCurve(to: p(8.4, 5.4), control1: p(10.4, -5.4), control2: p(10.4, 5.4))
            $0.addCurve(to: p(2.2, 1.6), control1: p(6.6, 5.4), control2: p(4.6, 4))
            $0.closeSubpath()
          }.applying(CGAffineTransform(translationX: 12, y: 12).scaledBy(x: side, y: 1)))
        stroke(p(12 + side * 4.4, 12), p(12 + side * 6.8, 11.2), 1.3)
      }
      solid(Path(roundedRect: CGRect(x: 9.6, y: 9.3, width: 4.8, height: 5.4), cornerRadius: 1.9))
    case .trail:
      paw(9.8, 14.4, 0.86, outlined: false)
      sparkle(18.6, 5.6, 3.6)
      sparkle(20, 14.6, 2.2)
      sparkle(5, 4.2, 2)
    case .sticker:  // a word in a bubble
      body(
        path {
          $0.move(to: p(7, 3.8))
          $0.addLine(to: p(17, 3.8))
          $0.addQuadCurve(to: p(21, 7.8), control: p(21, 3.8))
          $0.addLine(to: p(21, 12.4))
          $0.addQuadCurve(to: p(17, 16.4), control: p(21, 16.4))
          $0.addLine(to: p(12, 16.4))
          $0.addLine(to: p(7.4, 20.4))
          $0.addLine(to: p(7.4, 16.4))
          $0.addQuadCurve(to: p(3, 12.4), control: p(3, 16.4))
          $0.addLine(to: p(3, 7.8))
          $0.addQuadCurve(to: p(7, 3.8), control: p(3, 3.8))
          $0.closeSubpath()
        })
      stroke(p(7.6, 8.4), p(16.4, 8.4))
      stroke(p(7.6, 11.9), p(13, 11.9))
    case .follow:  // a pointer, and paw prints after it
      body(arrow(12.2, 2.8, 0.78))
      dot(8.6, 16.4, 1.5)
      dot(5.4, 19.8, 1.2)
      dot(9.3, 21.1, 0.9)
      dot(3, 15.9, 0.9)
    case .life:  // a house with a heart in it
      let walls = path {
        $0.move(to: p(5.2, 9.6))
        $0.addLine(to: p(5.2, 18.2))
        $0.addQuadCurve(to: p(7.4, 20.4), control: p(5.2, 20.4))
        $0.addLine(to: p(16.6, 20.4))
        $0.addQuadCurve(to: p(18.8, 18.2), control: p(18.8, 20.4))
        $0.addLine(to: p(18.8, 9.6))
      }
      var inside = walls
      inside.addLine(to: p(12, 3.6))
      inside.closeSubpath()
      tint(inside)
      line(walls)
      line(
        path {
          $0.move(to: p(3, 11.4))
          $0.addLine(to: p(10.9, 4.2))
          $0.addQuadCurve(to: p(13.1, 4.2), control: p(12, 3.2))
          $0.addLine(to: p(21, 11.4))
        })
      solid(
        path {
          $0.move(to: p(12, 17.4))
          $0.addCurve(to: p(12, 11.9), control1: p(6.4, 13.6), control2: p(9.6, 9.4))
          $0.addCurve(to: p(12, 17.4), control1: p(14.4, 9.4), control2: p(17.6, 13.6))
        })
    case .reacts:  // a ball of yarn
      body(circle(10.8, 10.8, 7.6))
      stroke(p(4.6, 8), p(13.6, 17.8), bend: p(11.4, 9.6), 1.4)
      stroke(p(7.6, 4.2), p(17.2, 14.6), bend: p(15, 6.6), 1.4)
      stroke(p(3.8, 13), p(9, 18.2), bend: p(7.6, 14.2), 1.4)
      line(
        path {
          $0.move(to: p(13.4, 18))
          $0.addCurve(to: p(21.4, 19), control1: p(15.6, 22.4), control2: p(18.4, 17))
        })
    case .pointer:
      body(arrow(7, 3.4, 1.08))
    case .click:
      body(arrow(9.4, 9.2, 0.8))
      stroke(p(8.6, 5.4), p(8.2, 2.6))
      stroke(p(5.6, 8.8), p(2.8, 8.6))
      stroke(p(6, 6), p(3.9, 3.9))
      stroke(p(12, 6.4), p(13.6, 4.2))
      stroke(p(6.4, 12), p(4.3, 13.7))
    case .animals:
      paw(12, 11.8, 1.1, outlined: true)
    }
  }
}

/// A tab that is only an icon. Its name shows when the pointer rests on it for half a second.
struct IconTab: View {
  let icon: StudioIcon
  let title: String
  let look: ThemeLook
  let active: Bool
  let choose: () -> Void

  @State private var hovering = false
  @State private var named = false

  var body: some View {
    Button {
      named = false
      choose()
    } label: {
      StudioIconView(icon: icon, side: 23)
      .foregroundStyle(active ? look.onAccentInk : hovering ? .black : look.softText)
      .frame(width: 44, height: 35)
      .background(RoundedRectangle(cornerRadius: 11).fill(plate))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .overlay(alignment: .leading) {
      if named {
        Text(title)
          .font(.system(size: 11.5, weight: .semibold))
          .foregroundStyle(.white)
          .fixedSize()
          .padding(.horizontal, 9)
          .frame(height: 24)
          .background(RoundedRectangle(cornerRadius: 8).fill(Color(white: 0.13)))
          .shadow(color: .black.opacity(0.2), radius: 4, y: 1)
          .offset(x: 50)
          .allowsHitTesting(false)
          .transition(.opacity)
      }
    }
    .zIndex(named ? 1 : 0)
    .onHover { inside in
      hovering = inside
      if !inside { named = false }
    }
    .task(id: hovering) {
      guard hovering, (try? await Task.sleep(for: .milliseconds(500))) != nil else { return }
      withAnimation(.easeOut(duration: 0.12)) { named = true }
    }
    .accessibilityLabel(title)
    .accessibilityAddTraits(active ? .isSelected : [])
  }

  private var plate: Color {
    if active { return look.accent }
    return hovering ? look.tile : .clear
  }
}

/// Colour cards fanned out, for changing how things look. The only icon in colour.
struct SwatchFan: View {
  var side: CGFloat = 20

  private static let cards: [(turn: Double, colors: [String])] = [
    (0, ["FF7A3D", "FFB02E", "FFE27A"]), (30, ["B23A5B", "DD5470", "F0A08C"]), (60, ["2F7BE8", "6FA8FF", "BBDDF5"]),
    (90, ["5F54AE", "8478D8", "E4E0F5"]),
  ]

  var body: some View {
    Canvas { context, size in
      context.scaleBy(x: size.width / 24, y: size.height / 24)
      for card in Self.cards {
        var c = context
        c.translateBy(x: 4.4, y: 19.6)  // the rivet that holds them
        c.rotate(by: .degrees(card.turn))
        let shape = Path(roundedRect: CGRect(x: -3.6, y: -18.8, width: 7.2, height: 22.4), cornerRadius: 1.9)
        // a thin gap between one card and the next
        var gap = c
        gap.blendMode = .destinationOut
        gap.stroke(shape, with: .color(.black), lineWidth: 1.3)
        c.clip(to: shape)
        for (i, hex) in card.colors.enumerated() {
          c.fill(Path(CGRect(x: -4, y: -19 + 7 * CGFloat(i), width: 8, height: i == 2 ? 10 : 7)), with: .color(.catHex(hex)))
        }
      }
      context.fill(Path(ellipseIn: CGRect(x: 3.2, y: 18.4, width: 2.4, height: 2.4)), with: .color(.catHex("3A3560")))
    }
    .frame(width: side, height: side)
    .accessibilityHidden(true)
  }
}
