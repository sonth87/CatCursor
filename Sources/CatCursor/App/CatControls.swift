import AppKit
import SwiftUI

/// Visual icon motifs used for tabs and "Cat Parts" theme slider handles.
enum CatPartIconKind {
  case coat, eyeSize, pupilSize, body, head, ears, tail, fluff, extras, sticker, pointer, size, opacity, density, gap, speed, volume

  func draw(in g: GraphicsContext, side: CGFloat, progress f: CGFloat, style: CatStyle) {
    var c = g
    c.scaleBy(x: side / 52.0, y: side / 52.0)
    let fur = Color.catHex(style.fur)
    let fur2 = Color.catHex(style.fur2)
    let pupil = Color.catHex(style.pupil)
    let eye = Color.catHex(style.eye)
    let rim = GraphicsContext.Shading.color(.black.opacity(0.22))

    func oval(_ cx: CGFloat, _ cy: CGFloat, _ rx: CGFloat, _ ry: CGFloat) -> Path {
      Path(ellipseIn: CGRect(x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2))
    }
    func poly(_ pts: [(CGFloat, CGFloat)]) -> Path {
      Path { p in
        p.addLines(pts.map { CGPoint(x: $0.0, y: $0.1) })
        p.closeSubpath()
      }
    }
    func stroke(_ p: Path, _ col: Color, _ w: CGFloat) {
      c.stroke(p, with: .color(col), style: StrokeStyle(lineWidth: w, lineCap: .round, lineJoin: .round))
    }
    func drawPaw(scale z: CGFloat, color k: Color) {
      var h = c
      h.translateBy(x: 26, y: 27)
      h.scaleBy(x: z, y: z)
      let pads: [(CGFloat, CGFloat, CGFloat, CGFloat)] = [
        (0, 7, 13, 10.5), (-15, -4, 4.8, 6.5), (-5.5, -12, 4.8, 6.5),
        (5.5, -12, 4.8, 6.5), (15, -4, 4.8, 6.5),
      ]
      for (x, y, rx, ry) in pads {
        let o = oval(x, y, rx, ry)
        h.fill(o, with: .color(k))
        h.stroke(o, with: rim, lineWidth: 1)
      }
    }

    switch self {
    case .coat:
      let box = Path(roundedRect: CGRect(x: 8, y: 11, width: 36, height: 30), cornerRadius: 12)
      c.fill(box, with: .color(fur))
      c.stroke(box, with: rim, lineWidth: 1)
      var h = c
      h.clip(to: box)
      for x in [17.0, 26.0, 35.0] as [CGFloat] {
        let stripe = Path { p in
          p.move(to: CGPoint(x: x + 3, y: 9))
          p.addQuadCurve(to: CGPoint(x: x + 1, y: 31), control: CGPoint(x: x - 4, y: 20))
        }
        h.stroke(stripe, with: .color(fur2), style: StrokeStyle(lineWidth: 4.5, lineCap: .round))
      }

    case .eyeSize:
      let r = 8 + 13 * f
      c.fill(oval(26, 26, r, r), with: .color(eye))
      c.stroke(oval(26, 26, r, r), with: rim, lineWidth: 1.5)
      c.fill(oval(26, 26, r * 0.6, r * 0.6), with: .color(pupil))
      c.fill(oval(28 + 3 * f, 23 - 3 * f, 2 + 2 * f, 2 + 2 * f), with: .color(.white))

    case .pupilSize:
      c.fill(oval(26, 26, 19.5, 19.5), with: .color(eye))
      c.stroke(oval(26, 26, 19.5, 19.5), with: rim, lineWidth: 1.5)
      c.fill(oval(26, 26, 3.5 + 12.5 * f, 15.5), with: .color(pupil))
      c.fill(oval(31, 19, 3.4, 3.4), with: .color(.white))

    case .body:
      let p = Path(roundedRect: CGRect(x: 16 - 9 * f, y: 13, width: 20 + 18 * f, height: 26), cornerRadius: 13)
      for x in [20 - 5 * f, 32 + 5 * f] {
        c.fill(oval(x, 39, 4.5, 4.5), with: .color(fur2))
        c.stroke(oval(x, 39, 4.5, 4.5), with: rim, lineWidth: 1)
      }
      c.fill(p, with: .color(fur))
      c.stroke(p, with: rim, lineWidth: 1)

    case .head:
      Self.drawMiniFace(in: c, x: 26, y: 29, scale: 0.62 + 0.48 * f, style: style)

    case .ears:
      let tipY = 30 - 24 * f
      for x in [14.0, 38.0] as [CGFloat] {
        let e = poly([(x - 9, 42), (x, tipY), (x + 9, 42)])
        stroke(e, .black.opacity(0.22), 5.5)
        stroke(e, fur, 3.8)
        c.fill(e, with: .color(fur))
        c.fill(poly([(x - 4, 40), (x, tipY + 9), (x + 4, 40)]), with: .color(.catHex(style.inner)))
      }

    case .tail:
      let p = Path { q in
        q.move(to: CGPoint(x: 10, y: 42))
        q.addCurve(
          to: CGPoint(x: 18 + 18 * f, y: 34 - 25 * f),
          control1: CGPoint(x: 14 + 21 * f, y: 46),
          control2: CGPoint(x: 22 + 21 * f, y: 40 - 10 * f))
      }
      stroke(p, .black.opacity(0.22), 9.5)
      stroke(p, fur, 8)

    case .fluff:
      let p = Path { q in
        q.move(to: CGPoint(x: 13, y: 40))
        q.addCurve(to: CGPoint(x: 32, y: 15), control1: CGPoint(x: 32, y: 43), control2: CGPoint(x: 39, y: 30))
      }
      stroke(p, .black.opacity(0.22), 6.5 + 15 * f)
      stroke(p, fur, 5 + 15 * f)

    case .extras:
      let k = Color.catHex(style.accessoryColor)
      let leftWing = poly([(26, 26), (8, 15), (8, 37)])
      let rightWing = poly([(26, 26), (44, 15), (44, 37)])
      for w in [leftWing, rightWing] {
        stroke(w, .black.opacity(0.22), 5.5)
        stroke(w, k, 3.8)
        c.fill(w, with: .color(k))
      }
      c.fill(oval(26, 26, 6, 6), with: .color(k))
      c.stroke(oval(26, 26, 6, 6), with: .color(.black.opacity(0.32)), lineWidth: 1.4)

    case .sticker:
      let r = 13 + 4 * f
      stroke(oval(26, 26, r, r), .black.opacity(0.22), 2.5 + 7.5 * f)
      stroke(oval(26, 26, r, r), .catHex(style.outline), 1 + 7.5 * f)
      c.fill(oval(26, 26, 12, 12), with: .color(fur))

    case .pointer:
      let arrow = poly([
        (16, 10), (16, 39), (23, 32), (28, 42), (33, 40), (28, 30), (38, 30),
      ])
      stroke(arrow, .white, 5.2)
      c.fill(arrow, with: .color(.catHex("242426")))
      stroke(arrow, .black.opacity(0.25), 1.0)

    case .size:
      drawPaw(scale: 0.46 + 0.58 * f, color: fur)

    case .opacity:
      c.opacity = 0.2 + 0.8 * f
      drawPaw(scale: 0.92, color: fur)

    case .density:
      // a few specks, then more and more of them
      let spots: [(CGFloat, CGFloat, CGFloat)] = [
        (26, 26, 5), (13, 17, 3.8), (38, 34, 4), (37, 14, 3.4), (14, 37, 3.6), (25, 10, 3), (26, 42, 3), (6.5, 27, 2.8), (45.5, 24, 2.8),
      ]
      for (x, y, r) in spots.prefix(2 + Int((f * 7).rounded())) {
        c.fill(oval(x, y, r, r), with: .color(.catHex("E5B437")))
        c.stroke(oval(x, y, r, r), with: rim, lineWidth: 1)
      }

    case .gap:
      c.fill(oval(14, 26, 5.5, 5.5), with: .color(.black.opacity(0.75)))
      drawPaw(scale: 0.52, color: fur)

    case .speed:
      drawPaw(scale: 0.72, color: fur)
      for i in 0..<2 {
        let y = 20.0 + CGFloat(i) * 12.0
        let line = Path { p in
          p.move(to: CGPoint(x: 5, y: y))
          p.addLine(to: CGPoint(x: 11 + 4 * f, y: y))
        }
        stroke(line, .catHex("E5B437"), 3)
      }

    case .volume:
      c.fill(oval(14, 26, 4 + 2.8 * f, 4 + 2.8 * f), with: .color(.black.opacity(0.8)))
      for i in 0..<3 {
        let x = 23 + CGFloat(i) * 7
        let h = 7 + CGFloat(i) * 4
        let wave = Path { p in
          p.move(to: CGPoint(x: x, y: 26 - h))
          p.addQuadCurve(to: CGPoint(x: x, y: 26 + h), control: CGPoint(x: x + 6.5, y: 26))
        }
        stroke(wave, .black.opacity(f > CGFloat(i) * 0.33 ? 0.82 : 0.16), 3.8)
      }
    }
  }

  static func drawMiniFace(in g: GraphicsContext, x: CGFloat, y: CGFloat, scale z: CGFloat, style: CatStyle) {
    var h = g
    h.translateBy(x: x, y: y)
    h.scaleBy(x: z, y: z)
    let fur = Color.catHex(style.fur)
    let ears = Path { p in
      p.addLines([
        CGPoint(x: -17, y: -2), CGPoint(x: -14, y: -23), CGPoint(x: -3, y: -13),
        CGPoint(x: 3, y: -13), CGPoint(x: 14, y: -23), CGPoint(x: 17, y: -2),
      ])
      p.closeSubpath()
    }
    let head = Path(ellipseIn: CGRect(x: -18, y: -15, width: 36, height: 30))
    h.stroke(ears, with: .color(.black.opacity(0.24)), style: StrokeStyle(lineWidth: 5, lineJoin: .round))
    h.stroke(head, with: .color(.black.opacity(0.24)), style: StrokeStyle(lineWidth: 2.4))
    h.stroke(ears, with: .color(fur), style: StrokeStyle(lineWidth: 3, lineJoin: .round))
    h.fill(ears, with: .color(fur))
    h.fill(head, with: .color(fur))
    for (mx, eyeHex) in [(-7.5, style.eyeRight), (7.5, style.eye)] as [(CGFloat, String)] {
      h.fill(Path(ellipseIn: CGRect(x: mx - 4.5, y: -4.5, width: 9, height: 9)), with: .color(.catHex(eyeHex)))
      h.fill(Path(ellipseIn: CGRect(x: mx - 2.7, y: -2.7, width: 5.4, height: 5.4)), with: .color(.catHex(style.pupil)))
    }
  }
}

struct CatPartIconView: View {
  let kind: CatPartIconKind
  let progress: CGFloat
  let style: CatStyle
  var side: CGFloat = 38

  var body: some View {
    Canvas { g, _ in
      kind.draw(in: g, side: side, progress: progress, style: style)
    }
    .frame(width: side, height: side)
    .accessibilityHidden(true)
  }
}

struct MiniCatFaceView: View {
  let style: CatStyle
  var side: CGFloat = 26

  var body: some View {
    Canvas { g, _ in
      CatPartIconKind.drawMiniFace(in: g, x: side / 2, y: side * 0.58, scale: side / 44, style: style)
    }
    .frame(width: side, height: side)
    .accessibilityHidden(true)
  }
}

/// Drawn ball of yarn with curved thread windings.
struct YarnBallIcon: View {
  var color: Color = ThemeLook.yarn.accent
  var side: CGFloat = 34
  var rotation: Double = 0

  var body: some View {
    Canvas { g, _ in
      Self.draw(in: g, center: CGPoint(x: side / 2, y: side / 2), radius: side / 2 - 1, color: color, angle: rotation)
    }
    .frame(width: side, height: side)
    .accessibilityHidden(true)
  }

  static func draw(in g: GraphicsContext, center: CGPoint, radius r: CGFloat, color: Color, angle: Double) {
    var c = g
    c.translateBy(x: center.x, y: center.y)
    c.rotate(by: .degrees(angle))
    c.scaleBy(x: r / 21.0, y: r / 21.0)
    let circle = Path(ellipseIn: CGRect(x: -21, y: -21, width: 42, height: 42))
    c.fill(circle, with: .color(color))
    c.stroke(circle, with: .color(.black.opacity(0.18)), lineWidth: 1.1)
    c.clip(to: circle)

    func strand(_ a: (CGFloat, CGFloat), _ ctrl: (CGFloat, CGFloat), _ b: (CGFloat, CGFloat), _ col: Color) {
      let p = Path { q in
        q.move(to: CGPoint(x: a.0, y: a.1))
        q.addQuadCurve(to: CGPoint(x: b.0, y: b.1), control: CGPoint(x: ctrl.0, y: ctrl.1))
      }
      c.stroke(p, with: .color(col), style: StrokeStyle(lineWidth: 2.3, lineCap: .round))
    }
    strand((-6, 20), (-14, 2), (-2, -20), .black.opacity(0.22))
    strand((5, 20), (-2, 2), (9, -18), .black.opacity(0.22))
    strand((-18, -8), (2, -18), (18, -4), .white.opacity(0.58))
    strand((-20, 1), (2, -11), (21, 4), .white.opacity(0.58))
    strand((-17, 10), (2, -2), (18, 11), .white.opacity(0.58))
  }
}

/// Rolling yarn slider track with wobbling yarn strand on the left and dotted line on the right.
private struct YarnRopeTrack: View {
  let progress: CGFloat
  @State private var changeTime = Date.distantPast
  @State private var impulse = 0.0
  @State private var animating = false
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    TimelineView(.animation(paused: !animating)) { timeline in
      Canvas { g, sz in
        let R: CGFloat = 18
        let elapsed = timeline.date.timeIntervalSince(changeTime)
        let wobble = animating ? impulse * exp(-elapsed * 3.6) * cos(elapsed * 25) : 0
        let x = R + progress * max(1, sz.width - 2 * R)
        let y = sz.height / 2 + 7

        // Dotted track ahead of the yarn ball
        let dots = Path { p in
          p.move(to: CGPoint(x: x, y: y))
          p.addLine(to: CGPoint(x: sz.width - 4, y: y))
        }
        g.stroke(
          dots, with: .color(.catHex("D9C6B1")),
          style: StrokeStyle(lineWidth: 3.2, lineCap: .round, dash: [1, 8.5]))

        // Wavy yarn thread behind the yarn ball
        if x > 7 {
          let waves = max(1, Int((x / 20).rounded()))
          let rope = Path { p in
            p.move(to: CGPoint(x: 4, y: y))
            let seg = (x - 4) / CGFloat(waves)
            let amp = (4.2 + CGFloat(wobble) * 11) * (1 + (1 - progress) * 0.45)
            for i in 0..<waves {
              p.addQuadCurve(
                to: CGPoint(x: 4 + seg * CGFloat(i + 1), y: y),
                control: CGPoint(x: 4 + seg * (CGFloat(i) + 0.5), y: y + (i.isMultiple(of: 2) ? amp : -amp)))
            }
          }
          g.stroke(rope, with: .color(ThemeLook.yarn.accent), style: StrokeStyle(lineWidth: 5.4, lineCap: .round))
          g.stroke(rope, with: .color(.white.opacity(0.42)), style: StrokeStyle(lineWidth: 1.8, dash: [3, 6]))
          g.fill(Path(ellipseIn: CGRect(x: 0, y: y - 4.2, width: 8.4, height: 8.4)), with: .color(.catHex("8B6A4A")))
        }

        YarnBallIcon.draw(
          in: g, center: CGPoint(x: x, y: sz.height / 2), radius: R - 1,
          color: ThemeLook.yarn.accent, angle: Double(x / R) * 56)
      }
    }
    .onChange(of: progress) { oldVal, newVal in
      guard !reduceMotion else { return }
      let elapsed = Date().timeIntervalSince(changeTime)
      let carry = animating ? impulse * exp(-elapsed * 3.6) : 0
      impulse = max(-1, min(1, carry + Double(newVal - oldVal) * 5))
      let stamp = Date()
      changeTime = stamp
      animating = true
      DispatchQueue.main.asyncAfter(deadline: .now() + 1.35) {
        if changeTime == stamp { animating = false }
      }
    }
  }
}

private struct TaperedWedgeShape: Shape {
  func path(in r: CGRect) -> Path {
    Path { p in
      p.addLines([
        CGPoint(x: 0, y: r.midY - 1.5),
        CGPoint(x: r.maxX, y: r.midY - 7),
        CGPoint(x: r.maxX, y: r.midY + 7),
        CGPoint(x: 0, y: r.midY + 1.5),
      ])
      p.closeSubpath()
    }
  }
}

/// Custom themed slider supporting both "Red Yarn" and "Golden Cat Parts" looks.
struct PlayfulSlider: View {
  let label: String
  let iconKind: CatPartIconKind
  let look: ThemeLook
  let style: CatStyle
  let range: ClosedRange<Double>
  @Binding var value: Double
  var onEnded: (() -> Void)? = nil

  @State private var grabOffset: CGFloat?

  private var progress: CGFloat {
    let span = range.upperBound - range.lowerBound
    guard span > 0 else { return 0 }
    return CGFloat(max(0, min(1, (value - range.lowerBound) / span)))
  }

  private func updateProgress(_ p: CGFloat) {
    let clamped = Double(max(0, min(1, p)))
    value = range.lowerBound + clamped * (range.upperBound - range.lowerBound)
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text(label)
        .font(.system(size: 12.5, weight: .semibold))
        .foregroundStyle(.black)
      GeometryReader { geo in
        let R: CGFloat = look == .yarn ? 18 : 20
        let run = max(1, geo.size.width - 2 * R)
        ZStack(alignment: .leading) {
          if look == .yarn {
            YarnRopeTrack(progress: progress)
          } else {
            TaperedWedgeShape().fill(Color.catHex("E2E0DB"))
            TaperedWedgeShape()
              .fill(look.accent)
              .mask(alignment: .leading) {
                Rectangle().frame(width: R + progress * run)
              }
            CatPartIconView(kind: iconKind, progress: progress, style: style, side: 34)
              .padding(3)
              .background(
                Circle()
                  .fill(.white)
                  .shadow(color: .black.opacity(0.26), radius: 3, y: 1.5)
              )
              .offset(x: progress * run)
          }
        }
        .contentShape(Rectangle())
        .gesture(
          DragGesture(minimumDistance: 0)
            .onChanged { drag in
              if grabOffset == nil {
                let thumbCenter = R + progress * run
                let diff = drag.startLocation.x - thumbCenter
                grabOffset = abs(diff) <= R ? diff : 0
              }
              updateProgress((drag.location.x - (grabOffset ?? 0) - R) / run)
            }
            .onEnded { _ in
              grabOffset = nil
              onEnded?()
            }
        )
      }
      .frame(height: 40)
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(label)
    .accessibilityValue("\(Int((progress * 100).rounded()))%")
    .accessibilityAdjustableAction { dir in
      updateProgress(progress + (dir == .increment ? 0.05 : -0.05))
      onEnded?()
    }
  }
}

/// Custom toggle switch featuring a rolling ball of yarn (Yarn look) or mini cat face (Cat Parts look).
struct PlayfulToggleStyle: ToggleStyle {
  let look: ThemeLook
  let style: CatStyle
  var compact: Bool = false

  @Environment(\.isEnabled) private var isEnabled
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  func makeBody(configuration: Configuration) -> some View {
    Button {
      withAnimation(reduceMotion ? nil : .spring(duration: 0.38, bounce: 0.32)) {
        configuration.isOn.toggle()
      }
    } label: {
      HStack(spacing: 10) {
        configuration.label
          .multilineTextAlignment(.leading)
        if !compact { Spacer(minLength: 0) }
        ZStack(alignment: .leading) {
          if look == .yarn {
            Capsule()
              .fill(configuration.isOn ? look.accent : .catHex("D9C6B1"))
              .frame(width: 48, height: 4)
              .offset(x: 3)
            YarnBallIcon(
              color: configuration.isOn ? look.accent : .catHex("B9A58F"),
              side: 27,
              rotation: configuration.isOn ? 245 : 0
            )
            .offset(x: configuration.isOn ? 27 : 0)
          } else {
            Capsule()
              .fill(configuration.isOn ? look.accent : .catHex("D2CFC8"))
              .frame(width: 50, height: 26)
              .offset(x: 2)
            MiniCatFaceView(style: style, side: 30)
              .offset(x: configuration.isOn ? 25 : -1, y: -1)
          }
        }
        .frame(width: 54, height: 30, alignment: .leading)
      }
      .contentShape(Rectangle())
      .opacity(isEnabled ? 1.0 : 0.45)
    }
    .buttonStyle(.plain)
  }
}

/// Three tiles: always after the pointer, after it while it is near, or quite on its own.
struct MannerPicker: View {
  @ObservedObject var model: CatModel
  var tile = Color.black.opacity(0.06)

  var body: some View {
    let look = model.look
    HStack(spacing: 6) {
      ForEach(CatManner.allCases) { manner in
        let active = model.manner == manner
        Button {
          model.manner = manner
        } label: {
          VStack(spacing: 4) {
            Image(systemName: manner.symbol)
              .font(.system(size: 15, weight: .semibold))
              .frame(height: 18)
            Text(manner.label)
              .font(.system(size: 10.5, weight: active ? .bold : .medium))
              .lineLimit(2)
              .multilineTextAlignment(.center)
              .minimumScaleFactor(0.8)
              .frame(height: 26)
          }
          .padding(.horizontal, 4)
          .padding(.vertical, 6)
          .frame(maxWidth: .infinity)
          .foregroundStyle(active ? look.onAccentInk : .black)
          .background(RoundedRectangle(cornerRadius: 12).fill(active ? look.accent : tile))
          .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .help(manner.note)
        .accessibilityLabel(manner.label)
        .accessibilityAddTraits(active ? .isSelected : [])
      }
    }
  }
}

/// Whether clicks land on the animals and their things or go through them to whatever is below.
struct ClickThroughRow: View {
  @ObservedObject var model: CatModel

  var body: some View {
    Toggle(isOn: $model.clickThrough) {
      Text(CatLang.tr("through.title"))
        .font(.system(size: 12.5, weight: .semibold))
        .lineLimit(1)
        .minimumScaleFactor(0.8)
    }
    .toggleStyle(PlayfulToggleStyle(look: model.look, style: model.currentStyle))
    .help(CatLang.tr("through.note"))
  }
}

/// Furniture and toys to put on the desktop. Of no use while the animal is tied to the pointer.
struct FurnitureButtons: View {
  @ObservedObject var model: CatModel
  var tile = Color.black.opacity(0.06)
  /// In the menu: every animal that is out brings things of its own, and the menu may not grow with them. More than two rows run sideways,
  /// out to the edges, `margin` away.
  var strip = false
  var margin: CGFloat = 16
  @ObservedObject var thumbs = CatThumbStore.shared

  var body: some View {
    // each thing only for those who use it, and whatever is out already, so that it can be put away
    let out = [model.currentStyle] + (model.manner == .follow ? [] : model.friends)
    let shown = CatFurniture.offered.filter { kind in model.furniture.contains(kind) || out.contains { kind.suits($0.species) } }
    if !strip {
      LazyVGrid(columns: StudioGrid.tiles, spacing: 6) {
        ForEach(shown) { button($0, small: false) }
      }
    } else if shown.count <= 8 {
      let columns = shown.count > 6 ? 4 : 3
      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: columns), spacing: 6) {
        ForEach(shown) { button($0, small: columns == 4) }
      }
    } else {
      ScrollView(.horizontal, showsIndicators: false) {
        LazyHGrid(rows: [GridItem(.fixed(52), spacing: 6), GridItem(.fixed(52))], spacing: 6) {
          // narrow enough for half a tile to show at the edge: there is more
          ForEach(shown) { button($0, small: true).frame(width: 58) }
        }
        .padding(.horizontal, margin)
        .background(WheelAcross())
      }
      .frame(height: 110)
      .padding(.horizontal, -margin)
    }
  }

  private func button(_ kind: CatFurniture, small: Bool) -> some View {
    let look = model.look, there = model.furniture.contains(kind)
    let useful = model.enabled && model.manner != .follow
    return Button {
      if there { model.furniture.remove(kind) } else { model.furniture.insert(kind) }
    } label: {
      VStack(spacing: 2) {
        Group {
          if let image = thumbs.furnitureImage(kind, for: model.currentStyle, accentHex: look.accentHex) {
            Image(nsImage: image).resizable().interpolation(.high)
          } else {
            Image(systemName: "house.fill")
          }
        }
        .frame(width: small ? 30 : 36, height: small ? 30 : 36)
        Text(kind.label(for: model.currentStyle.species))
          .font(.system(size: 11, weight: there ? .bold : .medium))
          .lineLimit(1)
          .minimumScaleFactor(0.75)
          .frame(height: 14)
      }
      .padding(.horizontal, small ? 4 : 6)
      .padding(.vertical, small ? 3 : 5)
      .frame(maxWidth: .infinity)
      .overlay(alignment: .topTrailing) {
        if there { Image(systemName: "checkmark").font(.system(size: small ? 8 : 10, weight: .bold)).padding(small ? 5 : 7) }
      }
      .foregroundStyle(there ? look.onAccentInk : .black)
      .background(RoundedRectangle(cornerRadius: 12).fill(there ? look.accent : tile))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .disabled(!useful)
    .opacity(useful ? 1 : 0.4)
    .help(kind.note)
    .accessibilityAddTraits(there ? .isSelected : [])
  }
}

/// On the tile of an animal, while the chosen one goes its own way: let this one out as well, or send it home.
struct InviteBadge: View {
  @ObservedObject var model: CatModel
  let style: CatStyle

  var body: some View {
    let look = model.look, out = model.isOut(style.id)
    let room = model.friends.count < CatModel.packLimit
    if model.enabled && model.manner != .follow && style.id != model.selectedStyleId && (out || room) {
      let title = CatLang.tr(out ? "pack.home" : "pack.add", ["name": style.displayTitle])
      Button {
        model.invite(style.id, !out)
      } label: {
        Image(systemName: out ? "checkmark" : "plus")
          .font(.system(size: 9, weight: .heavy))
          .foregroundStyle(out ? look.onAccentInk : .black.opacity(0.7))
          .frame(width: 18, height: 18)
          .background(Circle().fill(out ? look.accent : .white))
          .overlay(Circle().stroke(.black.opacity(0.14), lineWidth: 1))
          .padding(2)
          .contentShape(Circle())
      }
      .buttonStyle(.plain)
      .help(title)
      .accessibilityLabel(title)
      .accessibilityAddTraits(out ? .isSelected : [])
    }
  }
}

/// Those that are out with the chosen one. A press sends one home. Always as tall as this, whoever is there.
struct PackRow: View {
  @ObservedObject var model: CatModel
  var tile = Color.black.opacity(0.06)
  @ObservedObject var thumbs = CatThumbStore.shared

  var body: some View {
    let friends = model.friends, useful = model.enabled && model.manner != .follow
    HStack(spacing: 5) {
      VStack(alignment: .leading, spacing: 1) {
        Text(CatLang.tr("pack.title"))
          .font(.system(size: 11.5, weight: .bold))
          .lineLimit(friends.isEmpty ? 1 : 2)
        if friends.isEmpty {
          Text(CatLang.tr("pack.hint"))
            .font(.system(size: 10.5))
            .foregroundStyle(.black.opacity(0.62))
            .lineLimit(2)
        }
      }
      .minimumScaleFactor(0.8)
      Spacer(minLength: 2)
      ForEach(friends) { friend in
        let title = CatLang.tr("pack.home", ["name": friend.displayTitle])
        Button {
          model.invite(friend.id, false)
        } label: {
          Image(nsImage: thumbs.image(for: friend, side: 72))
            .resizable()
            .interpolation(.high)
            .scaledToFit()
            .frame(width: 32, height: 32)
            .overlay(alignment: .topTrailing) {
              Image(systemName: "xmark.circle.fill")
                .font(.system(size: 10))
                .foregroundStyle(.black.opacity(0.55), .white)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .help(title)
        .accessibilityLabel(title)
      }
    }
    .padding(.horizontal, 9)
    .frame(maxWidth: .infinity)
    .frame(height: 44)
    .background(RoundedRectangle(cornerRadius: 12).fill(tile))
    .disabled(!useful)
    .opacity(useful ? 1 : 0.4)
  }
}

/// What everybody who is out is like, one line each.
struct TemperList: View {
  @ObservedObject var model: CatModel
  var tile = Color.black.opacity(0.06)
  @ObservedObject var thumbs = CatThumbStore.shared

  var body: some View {
    VStack(spacing: 5) {
      ForEach(model.company) { animal in
        let temper = model.tempers[animal.id]
        HStack(spacing: 8) {
          Image(nsImage: thumbs.image(for: animal, side: 72))
            .resizable()
            .interpolation(.high)
            .scaledToFit()
            .frame(width: 32, height: 32)
          VStack(alignment: .leading, spacing: 1) {
            Text(animal.displayTitle)
              .font(.system(size: 11.5, weight: .bold))
              .lineLimit(1)
            Text(temper?.note ?? "")
              .font(.system(size: 10.5))
              .foregroundStyle(.black.opacity(0.62))
              .lineLimit(2)
              .fixedSize(horizontal: false, vertical: true)
          }
          Spacer(minLength: 4)
          Menu {
            ForEach(CatTemper.allCases) { one in
              Button {
                model.setTemper(one, of: animal.id)
              } label: {
                if one == temper { Label(one.label, systemImage: "checkmark") } else { Text(one.label) }
              }
            }
            Divider()
            Button(CatLang.tr("temper.random")) { model.setTemper(nil, of: animal.id) }
          } label: {
            Text(temper?.label ?? CatLang.tr("temper.random"))
              .font(.system(size: 11.5, weight: .semibold))
          }
          .menuStyle(.borderlessButton)
          .fixedSize()
          .accessibilityLabel("\(animal.displayTitle), \(CatLang.tr("temper.title"))")
        }
        .padding(.horizontal, 9)
        .padding(.vertical, 5)
        .frame(maxWidth: .infinity, minHeight: 44)
        .background(RoundedRectangle(cornerRadius: 12).fill(tile))
      }
    }
  }
}

/// Capsule pill button style used for stage action clips & gallery header actions.
struct PlayfulPillButtonStyle: ButtonStyle {
  let look: ThemeLook
  var isSelected: Bool = false
  var customFill: Color? = nil

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .font(.system(size: 12, weight: isSelected ? .semibold : .medium))
      .lineLimit(1)
      .fixedSize()
      .padding(.horizontal, 12)
      .frame(height: 28)
      .background(
        Capsule().fill(isSelected ? look.accent : (customFill ?? look.card))
      )
      .overlay(
        Capsule().fill(.black.opacity(configuration.isPressed ? 0.12 : 0))
      )
      .foregroundStyle(isSelected ? look.onAccentInk : .black)
      .contentShape(Capsule())
  }
}

/// Bridges the native macOS `NSColorPanel` to SwiftUI `ColorSwatchBar` buttons reliably.
@MainActor
final class ActiveColorPickerController: NSObject {
  static let shared = ActiveColorPickerController()
  private var onChange: ((String) -> Void)?

  func open(initialHex: String, onChange: @escaping (String) -> Void) {
    self.onChange = onChange
    let panel = NSColorPanel.shared
    panel.showsAlpha = false
    panel.isContinuous = true
    panel.color = NSColor(catHex: initialHex)
    panel.setTarget(self)
    panel.setAction(#selector(colorDidChange(_:)))
    panel.orderFront(nil)
    panel.makeKeyAndOrderFront(nil)
  }

  @objc private func colorDidChange(_ sender: NSColorPanel) {
    onChange?(sender.color.catHex)
  }
}

/// Shared CoreGraphics renderer for the custom pointer replacement shapes (used by both desktop overlay and Settings).
enum CatPointerArtwork {
  static func draw(
    in c: CGContext,
    hotspot: CGPoint,
    style: CatPointerStyle,
    fillColor: NSColor,
    borderColor: NSColor,
    pointerSize: CGFloat,
    opacity: CGFloat
  ) {
    guard style != .none else { return }
    let s = max(6, min(32, pointerSize))
    c.saveGState()
    c.setAlpha(max(0.05, min(1.0, opacity)))
    c.setLineJoin(.round)
    c.setLineCap(.round)
    c.setShadow(offset: .zero, blur: 2.2, color: NSColor(white: 0, alpha: 0.30).cgColor)

    switch style {
    case .none:
      break

    case .dot:
      let r = s * 0.5
      let rect = CGRect(x: hotspot.x - r, y: hotspot.y - r, width: s, height: s)
      let lw = max(1.4, s * 0.16)
      c.setFillColor(fillColor.cgColor)
      c.fillEllipse(in: rect)
      c.setStrokeColor(borderColor.cgColor)
      c.setLineWidth(lw)
      c.strokeEllipse(in: rect)

    case .ring:
      let r = s * 0.62
      let rect = CGRect(x: hotspot.x - r, y: hotspot.y - r, width: r * 2, height: r * 2)
      let outerW = max(2.2, s * 0.28)
      let innerW = max(1.2, s * 0.15)
      c.setStrokeColor(borderColor.cgColor)
      c.setLineWidth(outerW + 2.0)
      c.strokeEllipse(in: rect)
      c.setStrokeColor(fillColor.cgColor)
      c.setLineWidth(innerW)
      c.strokeEllipse(in: rect)
      // Tiny pinpoint center
      let dotR = max(1.3, s * 0.12)
      c.setFillColor(fillColor.cgColor)
      c.fillEllipse(in: CGRect(x: hotspot.x - dotR, y: hotspot.y - dotR, width: dotR * 2, height: dotR * 2))

    case .crosshair:
      let arm = s * 0.78
      let gap = max(2.5, s * 0.24)
      let lw = max(1.5, s * 0.16)
      let drawArms = { (width: CGFloat, col: NSColor) in
        c.setStrokeColor(col.cgColor)
        c.setLineWidth(width)
        c.move(to: CGPoint(x: hotspot.x - arm, y: hotspot.y))
        c.addLine(to: CGPoint(x: hotspot.x - gap, y: hotspot.y))
        c.move(to: CGPoint(x: hotspot.x + gap, y: hotspot.y))
        c.addLine(to: CGPoint(x: hotspot.x + arm, y: hotspot.y))
        c.move(to: CGPoint(x: hotspot.x, y: hotspot.y - arm))
        c.addLine(to: CGPoint(x: hotspot.x, y: hotspot.y - gap))
        c.move(to: CGPoint(x: hotspot.x, y: hotspot.y + gap))
        c.addLine(to: CGPoint(x: hotspot.x, y: hotspot.y + arm))
        c.strokePath()
      }
      drawArms(lw + 2.2, borderColor)
      drawArms(lw, fillColor)
      let centerR = max(1.4, s * 0.12)
      c.setFillColor(fillColor.cgColor)
      c.fillEllipse(in: CGRect(x: hotspot.x - centerR, y: hotspot.y - centerR, width: centerR * 2, height: centerR * 2))

    case .arrow:
      // Tip sits at exact hotspot (works in both AppKit flipped=false bottom-up and flipped=true top-down via yDir)
      let k = s / 14.0
      let pts: [(CGFloat, CGFloat)] = [
        (0, 0),
        (0, -18.5 * k),
        (4.8 * k, -14.0 * k),
        (8.4 * k, -21.0 * k),
        (11.4 * k, -19.5 * k),
        (7.8 * k, -12.6 * k),
        (14.2 * k, -12.6 * k),
      ]
      let path = CGMutablePath()
      path.move(to: CGPoint(x: hotspot.x + pts[0].0, y: hotspot.y + pts[0].1))
      for p in pts.dropFirst() {
        path.addLine(to: CGPoint(x: hotspot.x + p.0, y: hotspot.y + p.1))
      }
      path.closeSubpath()
      c.addPath(path)
      c.setStrokeColor(borderColor.cgColor)
      c.setLineWidth(max(2.2, 2.4 * k))
      c.strokePath()
      c.addPath(path)
      c.setFillColor(fillColor.cgColor)
      c.fillPath()

    case .paw:
      let k = s / 18.0
      let pads: [(CGFloat, CGFloat, CGFloat, CGFloat)] = [
        (0, -3.2 * k, 5.2 * k, 4.2 * k),
        (-6.2 * k, 1.8 * k, 2.1 * k, 2.8 * k),
        (-2.2 * k, 5.2 * k, 2.1 * k, 2.8 * k),
        (2.2 * k, 5.2 * k, 2.1 * k, 2.8 * k),
        (6.2 * k, 1.8 * k, 2.1 * k, 2.8 * k),
      ]
      for (dx, dy, rx, ry) in pads {
        let r = CGRect(x: hotspot.x + dx - rx, y: hotspot.y + dy - ry, width: rx * 2, height: ry * 2)
        c.setStrokeColor(borderColor.cgColor)
        c.setLineWidth(max(2.0, 2.2 * k))
        c.strokeEllipse(in: r)
      }
      for (dx, dy, rx, ry) in pads {
        let r = CGRect(x: hotspot.x + dx - rx, y: hotspot.y + dy - ry, width: rx * 2, height: ry * 2)
        c.setFillColor(fillColor.cgColor)
        c.fillEllipse(in: r)
      }
    }
    c.restoreGState()
  }

  static func previewImage(
    style: CatPointerStyle,
    fillHex: String,
    borderHex: String,
    pointerSize: Double,
    opacity: Double,
    canvasSide: CGFloat = 44
  ) -> NSImage {
    NSImage(size: NSSize(width: canvasSide, height: canvasSide), flipped: false) { rect in
      guard let c = NSGraphicsContext.current?.cgContext else { return false }
      if style == .none {
        c.setStrokeColor(NSColor(white: 0, alpha: 0.35).cgColor)
        c.setLineWidth(2.0)
        c.strokeEllipse(in: rect.insetBy(dx: 12, dy: 12))
        c.move(to: CGPoint(x: 15, y: 15))
        c.addLine(to: CGPoint(x: rect.width - 15, y: rect.height - 15))
        c.strokePath()
        return true
      }
      let hotspot =
        style == .arrow
        ? CGPoint(x: rect.midX - CGFloat(pointerSize) * 0.32, y: rect.midY + CGFloat(pointerSize) * 0.62)
        : CGPoint(x: rect.midX, y: rect.midY)
      draw(
        in: c,
        hotspot: hotspot,
        style: style,
        fillColor: NSColor(catHex: fillHex),
        borderColor: NSColor(catHex: borderHex),
        pointerSize: CGFloat(pointerSize),
        opacity: CGFloat(opacity))
      return true
    }
  }
}

/// Color swatch bar with native macOS rainbow picker button + 9 preset yarn balls / circles.
struct ColorSwatchBar: View {
  let label: String
  let look: ThemeLook
  @Binding var hex: String
  /// Names the choice of no colour at all (an empty hex), where there is one.
  var natural: String? = nil

  static let presets = [
    "050505", "FAF8F5", "8A5A3C", "EE8E35", "F3CB57", "D8392F", "F2A0B5", "8E4FD0", "3E86D0",
  ]

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack(spacing: 8) {
        Text(label)
          .font(.system(size: 12.5, weight: .semibold))
        if let natural {
          Spacer(minLength: 0)
          Button {
            hex = ""
          } label: {
            Text(natural)
              .font(.system(size: 11, weight: hex.isEmpty ? .bold : .medium))
              .foregroundStyle(hex.isEmpty ? look.onAccentInk : .black)
              .padding(.horizontal, 10)
              .padding(.vertical, 4)
              .background(Capsule().fill(hex.isEmpty ? look.accent : look.tile))
              .contentShape(Capsule())
          }
          .buttonStyle(.plain)
          .accessibilityAddTraits(hex.isEmpty ? .isSelected : [])
        }
      }
      HStack(spacing: 5) {
        Button {
          ActiveColorPickerController.shared.open(initialHex: hex.isEmpty ? "FF8F1F" : hex) { newHex in
            hex = newHex
          }
        } label: {
          ZStack {
            Circle()
              .fill(
                AngularGradient(
                  colors: [.red, .yellow, .green, .cyan, .blue, .purple, .red],
                  center: .center)
              )
            Circle()
              .fill(hex.isEmpty ? Color.white : Color.catHex(hex))
              .padding(5)
              .overlay(Circle().stroke(.white, lineWidth: 1.5).padding(5))
          }
          .frame(width: 26, height: 26)
          .clipShape(Circle())
          .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .help(CatLang.tr("edit.anyColour"))

        ForEach(Self.presets, id: \.self) { preset in
          let selected = preset.caseInsensitiveCompare(hex) == .orderedSame
          Button {
            hex = preset
          } label: {
            Group {
              if look == .yarn {
                YarnBallIcon(color: .catHex(preset), side: 24)
              } else {
                Circle()
                  .fill(Color.catHex(preset))
                  .overlay(Circle().stroke(.black.opacity(0.18), lineWidth: 1))
                  .frame(width: 23, height: 23)
              }
            }
            .padding(1)
            .overlay {
              if selected {
                Circle().stroke(.black, lineWidth: 2).padding(-2)
              }
            }
          }
          .buttonStyle(.plain)
        }
      }
    }
  }
}

/// Speech bubble shape with pointer tail for the Language Picker button and cards.
struct SpeechBubbleShape: Shape {
  func path(in r: CGRect) -> Path {
    // One outline round bubble and tail together: a tail laid on top would show its own edge inside the bubble.
    let bottom = r.minY + max(4, r.height - 6)
    let k = min(13, (bottom - r.minY) / 2, r.width / 2)
    let left = r.minX + max(k, min(r.width * 0.24, 20))
    let right = min(r.maxX - k, left + 9)
    return Path { p in
      p.move(to: CGPoint(x: r.minX + k, y: r.minY))
      p.addArc(tangent1End: CGPoint(x: r.maxX, y: r.minY), tangent2End: CGPoint(x: r.maxX, y: bottom), radius: k)
      p.addArc(tangent1End: CGPoint(x: r.maxX, y: bottom), tangent2End: CGPoint(x: r.minX, y: bottom), radius: k)
      p.addLine(to: CGPoint(x: right, y: bottom))
      p.addQuadCurve(to: CGPoint(x: left - 4, y: r.maxY), control: CGPoint(x: left + 3, y: bottom + 4))
      p.addQuadCurve(to: CGPoint(x: left, y: bottom), control: CGPoint(x: left, y: bottom + 3))
      p.addArc(tangent1End: CGPoint(x: r.minX, y: bottom), tangent2End: CGPoint(x: r.minX, y: r.minY), radius: k)
      p.addArc(tangent1End: CGPoint(x: r.minX, y: r.minY), tangent2End: CGPoint(x: r.maxX, y: r.minY), radius: k)
      p.closeSubpath()
    }
  }
}

/// Cute drawn illustrations for the 6 Idle Toy tiles in the Cursor settings tab.
enum IdleToyArtwork {
  static func image(for toy: CatIdleToy, side: CGFloat = 44, accentHex: String = "C23A54") -> NSImage {
    NSImage(size: NSSize(width: side, height: side), flipped: true) { rect in
      guard let c = NSGraphicsContext.current?.cgContext else { return false }
      let k = rect.width / 44.0
      c.scaleBy(x: k, y: k)
      switch toy {
      case .none:
        c.setStrokeColor(NSColor(white: 0, alpha: 0.35).cgColor)
        c.setLineWidth(2.2)
        c.strokeEllipse(in: CGRect(x: 11, y: 11, width: 22, height: 22))
        c.move(to: CGPoint(x: 14.5, y: 29.5))
        c.addLine(to: CGPoint(x: 29.5, y: 14.5))
        c.strokePath()
      case .any:
        drawYarn(c, cx: 14, cy: 15, r: 6.5, hex: accentHex)
        drawFish(c, cx: 30, cy: 15, scale: 0.65)
        drawFeather(c, cx: 15, cy: 30, scale: 0.65)
        drawMouse(c, cx: 30, cy: 30, scale: 0.65)
      case .yarn:
        drawYarn(c, cx: 21, cy: 22, r: 10.5, hex: accentHex)
      case .mouse:
        drawMouse(c, cx: 23, cy: 24, scale: 1.05)
      case .feather:
        drawFeather(c, cx: 22, cy: 24, scale: 1.05)
      case .fish:
        drawFish(c, cx: 23, cy: 22, scale: 1.05)
      }
      return true
    }
  }

  private static func drawYarn(_ c: CGContext, cx: CGFloat, cy: CGFloat, r: CGFloat, hex: String) {
    let col = NSColor(catHex: hex)
    c.saveGState()
    c.translateBy(x: cx, y: cy)
    c.setLineCap(.round)
    // White sticker outline so yarn pops even on active accent background
    c.setStrokeColor(NSColor.white.cgColor)
    c.setLineWidth(4.2)
    c.move(to: CGPoint(x: r * 0.55, y: r * 0.55))
    c.addQuadCurve(to: CGPoint(x: r * 1.55, y: r * 0.38), control: CGPoint(x: r * 1.1, y: r * 1.1))
    c.strokePath()
    c.setFillColor(NSColor.white.cgColor)
    c.fillEllipse(in: CGRect(x: -r - 1.8, y: -r - 1.8, width: (r + 1.8) * 2, height: (r + 1.8) * 2))

    c.setStrokeColor(col.cgColor)
    c.setLineWidth(2)
    c.move(to: CGPoint(x: r * 0.55, y: r * 0.55))
    c.addQuadCurve(to: CGPoint(x: r * 1.55, y: r * 0.38), control: CGPoint(x: r * 1.1, y: r * 1.1))
    c.strokePath()
    c.setFillColor(col.cgColor)
    c.fillEllipse(in: CGRect(x: -r, y: -r, width: r * 2, height: r * 2))
    c.setStrokeColor(NSColor.white.withAlphaComponent(0.7).cgColor)
    c.setLineWidth(1.35)
    for off in [-0.4, 0.05, 0.45] as [CGFloat] {
      c.move(to: CGPoint(x: -r * 0.82, y: r * off))
      c.addQuadCurve(to: CGPoint(x: r * 0.82, y: r * (off + 0.1)), control: CGPoint(x: 0, y: r * (off - 0.45)))
      c.strokePath()
    }
    c.restoreGState()
  }

  private static func drawMouse(_ c: CGContext, cx: CGFloat, cy: CGFloat, scale: CGFloat) {
    c.saveGState()
    c.translateBy(x: cx, y: cy)
    c.scaleBy(x: scale, y: scale)
    c.setStrokeColor(NSColor(catHex: "E58B98").cgColor)
    c.setLineWidth(2)
    c.move(to: CGPoint(x: -9, y: 2))
    c.addQuadCurve(to: CGPoint(x: -18, y: -1), control: CGPoint(x: -14, y: -5))
    c.strokePath()
    c.setStrokeColor(NSColor(catHex: "D9A02B").cgColor)
    c.setLineWidth(1.8)
    c.move(to: CGPoint(x: -2, y: -6))
    c.addLine(to: CGPoint(x: -2, y: -11))
    c.strokePath()
    c.strokeEllipse(in: CGRect(x: -6, y: -14, width: 4, height: 3))
    c.strokeEllipse(in: CGRect(x: -2, y: -14, width: 4, height: 3))
    c.setFillColor(NSColor(catHex: "9AA6B5").cgColor)
    c.fillEllipse(in: CGRect(x: -10, y: -6, width: 20, height: 12))
    c.setFillColor(NSColor(catHex: "F0A9B4").cgColor)
    c.fillEllipse(in: CGRect(x: 1, y: -9, width: 6, height: 6))
    c.setFillColor(NSColor.black.cgColor)
    c.fillEllipse(in: CGRect(x: 6, y: -2.5, width: 2.3, height: 2.3))
    c.restoreGState()
  }

  private static func drawFeather(_ c: CGContext, cx: CGFloat, cy: CGFloat, scale: CGFloat) {
    c.saveGState()
    c.translateBy(x: cx, y: cy + 5 * scale)
    c.scaleBy(x: scale, y: scale)
    let plumes: [(CGFloat, CGFloat, String)] = [(-0.5, 14, "37A6A0"), (0.5, 14, "F0A33A"), (0, 17, "E0567A")]
    for (ang, len, hex) in plumes {
      c.saveGState()
      c.rotate(by: ang)
      c.setFillColor(NSColor(catHex: hex).cgColor)
      c.fillEllipse(in: CGRect(x: -4, y: -len, width: 8, height: len))
      c.restoreGState()
    }
    c.setFillColor(NSColor(catHex: "7A4B2E").cgColor)
    c.fillEllipse(in: CGRect(x: -2.5, y: -2.5, width: 5, height: 5))
    c.restoreGState()
  }

  private static func drawFish(_ c: CGContext, cx: CGFloat, cy: CGFloat, scale: CGFloat) {
    c.saveGState()
    c.translateBy(x: cx, y: cy)
    c.scaleBy(x: scale, y: scale)
    c.setFillColor(NSColor(catHex: "F08A4B").cgColor)
    c.beginPath()
    c.move(to: CGPoint(x: -8, y: 0))
    c.addLine(to: CGPoint(x: -15, y: -5.5))
    c.addLine(to: CGPoint(x: -15, y: 5.5))
    c.closePath()
    c.fillPath()
    c.setFillColor(NSColor(catHex: "4FA9D8").cgColor)
    c.fillEllipse(in: CGRect(x: -9, y: -6, width: 20, height: 12))
    c.setStrokeColor(NSColor.white.withAlphaComponent(0.8).cgColor)
    c.setLineWidth(1.2)
    for sx in [-3.0, 1.0, 5.0] as [CGFloat] {
      c.move(to: CGPoint(x: sx, y: -3.5))
      c.addLine(to: CGPoint(x: sx, y: 3.5))
      c.strokePath()
    }
    c.restoreGState()
  }
}
