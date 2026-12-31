import AppKit
import SwiftUI

/// What happens on the screen where the mouse is clicked.
enum CatClickEffect: String, CaseIterable, Identifiable {
  case none, ring, ripple, crack, shockwave, splash, lightning, sparks, stars, hearts, confetti, petals, bubbles, poof, paws
  var id: String { rawValue }
  var label: String { CatLang.tr("click.\(rawValue)") }

  /// Seconds from the click until nothing is left of it.
  var duration: Double {
    switch self {
    case .none: 0
    case .ring: 0.28
    case .shockwave, .lightning: 0.55
    case .sparks, .poof: 0.65
    case .splash, .stars: 0.9
    case .ripple, .paws: 1.15
    case .hearts, .confetti, .bubbles: 1.3
    case .petals: 1.6
    case .crack: 1.9
    }
  }

  /// Lies on the ground, so that the animal stands on it.
  var isOnGround: Bool { self == .crack || self == .ripple || self == .paws }

  /// The colour it has as long as none is chosen. The ring takes that of the studio.
  var naturalHex: String {
    switch self {
    case .none, .ring: "EAB73C"
    case .ripple: "3E9BE0"
    case .crack: "2B1D14"
    case .shockwave: "FF8A2B"
    case .splash: "3FA9F5"
    case .lightning: "6C8CFF"
    case .sparks: "FFA51F"
    case .stars: "FFC93C"
    case .hearts: "F0476B"
    case .confetti: "8E4FD0"
    case .petals: "F7A8C4"
    case .bubbles: "6FC3F0"
    case .poof: "D9DCE2"
    case .paws: "5A4638"
    }
  }

  /// When the picture in the picker is taken, from 0 to 1.
  var portraitTime: Double {
    switch self {
    case .ring, .ripple: 0.4
    case .crack, .paws: 0.5
    case .lightning: 0.12
    case .shockwave: 0.3
    default: 0.36
    }
  }
}

/// The same numbers every time for the same seed: a click keeps its shape from one frame to the next.
private struct Dice {
  var state: UInt64
  mutating func next() -> CGFloat {
    state &+= 0x9E37_79B9_7F4A_7C15
    var z = state
    z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
    z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
    return CGFloat((z ^ (z >> 31)) >> 11) / CGFloat(1 << 53)
  }
  mutating func roll(_ a: CGFloat, _ b: CGFloat) -> CGFloat { a + (b - a) * next() }
}

enum ClickEffectArtwork {
  /// Nothing is drawn farther from the click than this, at size 1.
  static let reach: CGFloat = 130

  /// Draws around the origin with y upwards. `t` runs from 0 to 1.
  static func draw(_ effect: CatClickEffect, in c: CGContext, at t: Double, seed: UInt64, hex: String, size: Double) {
    guard effect != .none, t >= 0, t < 1 else { return }
    c.saveGState()
    c.scaleBy(x: size, y: size)
    c.setLineCap(.round)
    c.setLineJoin(.round)
    let brush = Brush(c: c, t: CGFloat(t), dice: Dice(state: seed), tint: NSColor(catHex: hex.isEmpty ? effect.naturalHex : hex), natural: hex.isEmpty)
    brush.draw(effect)
    c.restoreGState()
  }

  private struct Brush {
    let c: CGContext
    let t: CGFloat
    var dice: Dice
    let tint: NSColor
    let natural: Bool

    // MARK: helpers

    func light(_ k: CGFloat, _ a: CGFloat = 1) -> CGColor { (tint.blended(withFraction: k, of: .white) ?? tint).withAlphaComponent(max(0, min(1, a))).cgColor }
    func dark(_ k: CGFloat, _ a: CGFloat = 1) -> CGColor { (tint.blended(withFraction: k, of: .black) ?? tint).withAlphaComponent(max(0, min(1, a))).cgColor }
    func out(_ x: CGFloat) -> CGFloat { 1 - pow(1 - max(0, min(1, x)), 3) }
    /// From 0 at `a` to 1 at `b`.
    func ramp(_ a: CGFloat, _ b: CGFloat, _ x: CGFloat? = nil) -> CGFloat { max(0, min(1, ((x ?? t) - a) / (b - a))) }
    func polar(_ a: CGFloat, _ r: CGFloat) -> CGPoint { CGPoint(x: cos(a) * r, y: sin(a) * r) }

    func circle(_ p: CGPoint, _ r: CGFloat, fill: CGColor) {
      guard r > 0 else { return }
      c.setFillColor(fill)
      c.fillEllipse(in: CGRect(x: p.x - r, y: p.y - r, width: 2 * r, height: 2 * r))
    }
    func ring(_ p: CGPoint, _ r: CGFloat, _ width: CGFloat, _ color: CGColor) {
      guard r > 0, width > 0 else { return }
      c.setStrokeColor(color)
      c.setLineWidth(width)
      c.strokeEllipse(in: CGRect(x: p.x - r, y: p.y - r, width: 2 * r, height: 2 * r))
    }
    func shape(_ points: [CGPoint]) -> CGPath {
      let path = CGMutablePath()
      path.addLines(between: points)
      path.closeSubpath()
      return path
    }
    func fill(_ path: CGPath, _ color: CGColor, edge: CGColor? = nil, width: CGFloat = 1.2) {
      if let edge {
        c.addPath(path)
        c.setStrokeColor(edge)
        c.setLineWidth(width * 2)
        c.strokePath()
      }
      c.addPath(path)
      c.setFillColor(color)
      c.fillPath()
    }
    func placed(_ p: CGPoint, turn: CGFloat = 0, scale: CGFloat = 1, _ body: () -> Void) {
      c.saveGState()
      c.translateBy(x: p.x, y: p.y)
      c.rotate(by: turn)
      c.scaleBy(x: scale, y: scale)
      body()
      c.restoreGState()
    }
    /// Where something thrown from the click is by now.
    func thrown(_ angle: CGFloat, _ speed: CGFloat, fall: CGFloat) -> CGPoint {
      CGPoint(x: cos(angle) * speed * t, y: sin(angle) * speed * t - fall * t * t)
    }

    // MARK: effects

    func draw(_ effect: CatClickEffect) {
      switch effect {
      case .none: break
      case .ring: ring(.zero, 6 + 13 * out(t), 2.4, light(0, 1 - t))
      case .ripple: ripple()
      case .crack: crack()
      case .shockwave: shockwave()
      case .splash: splash()
      case .lightning: lightning()
      case .sparks: sparks()
      case .stars: stars()
      case .hearts: hearts()
      case .confetti: confetti()
      case .petals: petals()
      case .bubbles: bubbles()
      case .poof: poof()
      case .paws: paw()
      }
    }

    private func ripple() {
      for i in 0..<4 {
        let own = ramp(CGFloat(i) * 0.15, CGFloat(i) * 0.15 + 0.55)
        guard own > 0, own < 1 else { continue }
        let r = 4 + (78 - CGFloat(i) * 11) * out(own), a = (1 - own) * (1 - CGFloat(i) * 0.12)
        circle(.zero, r, fill: light(0.25, a * 0.10))
        ring(.zero, r, 4.2 * (1 - own * 0.6), light(0, a * 0.85))
        ring(.zero, r - 2.6, 1.3, light(0.8, a * 0.9))
      }
    }

    /// The ground breaks: tapering cracks with side branches, splinters between them, stones and dust.
    private func crack() {
      var dice = dice
      let grown = out(t / 0.10), fade = 1 - ramp(0.68, 1)
      let count = 7
      let turn = dice.roll(0, .pi * 2)
      var cracks: [(line: [CGPoint], width: CGFloat)] = []
      var spines: [[CGPoint]] = []
      for i in 0..<count {
        var angle = turn + (CGFloat(i) + dice.roll(-0.28, 0.28)) / CGFloat(count) * .pi * 2
        let length = dice.roll(52, 100) * grown
        var p = polar(angle, 3), line = [p]
        let steps = 6
        for n in 0..<steps {
          angle += dice.roll(-0.42, 0.42)
          p = CGPoint(x: p.x + cos(angle) * length / CGFloat(steps), y: p.y + sin(angle) * length / CGFloat(steps))
          line.append(p)
          let side = dice.next(), branchTurn = dice.roll(0.55, 1.0) * (dice.next() < 0.5 ? -1 : 1), branchLength = dice.roll(12, 28) * grown
          if (1...4).contains(n), side < 0.5 {
            let mid = CGPoint(x: p.x + cos(angle + branchTurn) * branchLength * 0.5, y: p.y + sin(angle + branchTurn) * branchLength * 0.5)
            let end = angle + branchTurn * 0.55
            cracks.append(([p, mid, CGPoint(x: mid.x + cos(end) * branchLength * 0.6, y: mid.y + sin(end) * branchLength * 0.6)], 2.4))
          }
        }
        spines.append(line)
        cracks.append((line, dice.roll(4.6, 7)))
      }
      // slabs that came loose between two cracks
      for i in 0..<count where dice.next() < 0.6 {
        let a = spines[i][2], b = spines[(i + 1) % count][2]
        let mid = CGPoint(x: (a.x + b.x) / 2 * dice.roll(0.95, 1.2), y: (a.y + b.y) / 2 * dice.roll(0.95, 1.2))
        cracks.append(([a, mid, b], 1.8))
      }
      let hole = shape((0..<11).map { polar(CGFloat($0) / 11 * .pi * 2, dice.roll(6, 12) * grown) })
      let all = CGMutablePath()
      for (line, width) in cracks { all.addPath(wedge(line, width: width)) }
      all.addPath(hole)
      // a lit lower edge gives depth, and keeps it visible on a dark window
      placed(CGPoint(x: 0.9, y: -1.3)) { fill(all, light(natural ? 0.78 : 0.6, 0.75 * fade), edge: light(natural ? 0.78 : 0.6, 0.35 * fade), width: 0.5) }
      fill(all, dark(natural ? 0 : 0.35, 0.95 * fade))
      if t < 0.09 { circle(.zero, 34 * out(t / 0.09), fill: CGColor(gray: 1, alpha: 0.45 * (1 - t / 0.09))) }

      // both are over long before the cracks close
      let flight = t / 0.42
      for _ in 0..<9 {
        let angle = dice.roll(0.15, .pi - 0.15), speed = dice.roll(60, 125), s = dice.roll(2.2, 4.8), spin = dice.roll(-7, 7)
        let corners = (0..<5).map { polar(CGFloat($0) / 5 * .pi * 2, s * dice.roll(0.7, 1.15)) }
        guard flight < 1 else { continue }
        let p = CGPoint(x: cos(angle) * speed * flight, y: sin(angle) * speed * 1.25 * flight - 150 * flight * flight)
        placed(p, turn: spin * flight) {
          fill(shape(corners), natural ? CGColor(srgbRed: 0.55, green: 0.42, blue: 0.32, alpha: 1 - ramp(0.8, 1, flight)) : light(0.15, 1 - ramp(0.8, 1, flight)),
            edge: dark(0.2, 0.8 * (1 - ramp(0.8, 1, flight))), width: 0.7)
        }
      }
      let dust = t / 0.5
      for i in 0..<10 {
        let angle = CGFloat(i) / 10 * .pi * 2 + dice.roll(-0.2, 0.2), far = dice.roll(24, 52), s = dice.roll(7, 13)
        guard dust < 1 else { continue }
        circle(polar(angle, 6 + far * out(dust)), s * (0.5 + 0.7 * dust), fill: CGColor(srgbRed: 0.72, green: 0.63, blue: 0.53, alpha: 0.30 * (1 - dust)))
      }
    }

    /// A line that starts wide and ends in a point.
    private func wedge(_ line: [CGPoint], width: CGFloat) -> CGPath {
      var left: [CGPoint] = [], right: [CGPoint] = []
      for (i, p) in line.enumerated() {
        let a = line[max(0, i - 1)], b = line[min(line.count - 1, i + 1)]
        let l = max(0.001, hypot(b.x - a.x, b.y - a.y)), w = width / 2 * (1 - CGFloat(i) / CGFloat(line.count - 1))
        left.append(CGPoint(x: p.x - (b.y - a.y) / l * w, y: p.y + (b.x - a.x) / l * w))
        right.append(CGPoint(x: p.x + (b.y - a.y) / l * w, y: p.y - (b.x - a.x) / l * w))
      }
      // all of them run the same way round, so that they do not cut holes into each other
      return shape(right + left.reversed())
    }

    private func shockwave() {
      var dice = dice
      let e = out(t), a = 1 - t
      circle(.zero, 86 * e, fill: light(0.2, 0.16 * a))
      ring(.zero, 88 * e, 13 * a * a + 1, light(0, 0.75 * a))
      ring(.zero, 88 * e - 4 * a, 3.5 * a, light(0.75, 0.95 * a))
      ring(.zero, 52 * e, 5 * a * a, light(0.35, 0.6 * a))
      for i in 0..<14 {
        let angle = (CGFloat(i) + dice.roll(-0.3, 0.3)) / 14 * .pi * 2, far = dice.roll(76, 112)
        c.setStrokeColor(light(0.15, a))
        c.setLineWidth(2.6 * a)
        c.move(to: polar(angle, far * e * (0.62 + 0.3 * t)))
        c.addLine(to: polar(angle, far * e))
        c.strokePath()
      }
      circle(.zero, 20 * (1 - ramp(0, 0.35)), fill: light(0.8, 0.9))
    }

    private func splash() {
      var dice = dice
      for i in 0..<2 {
        let own = ramp(CGFloat(i) * 0.16, 0.7 + CGFloat(i) * 0.16)
        c.saveGState()
        c.scaleBy(x: 1, y: 0.42)
        ring(.zero, 10 + 48 * out(own), 4 * (1 - own), light(0.1, 1 - own))
        c.restoreGState()
      }
      for i in 0..<15 {
        let angle = .pi * (0.14 + 0.72 * CGFloat(i) / 14) + dice.roll(-0.1, 0.1), speed = dice.roll(95, 175), s = dice.roll(2.6, 5.4)
        let p = thrown(angle, speed, fall: 185), q = CGPoint(x: cos(angle) * speed, y: sin(angle) * speed - 370 * t)
        let a = 1 - ramp(0.7, 1)
        placed(p, turn: atan2(q.y, q.x) - .pi / 2) {
          let drop = CGMutablePath() // the tip trails behind
          drop.move(to: CGPoint(x: 0, y: -s * 2.1))
          drop.addCurve(to: CGPoint(x: 0, y: s), control1: CGPoint(x: s * 0.5, y: -s), control2: CGPoint(x: s * 1.5, y: s))
          drop.addCurve(to: CGPoint(x: 0, y: -s * 2.1), control1: CGPoint(x: -s * 1.5, y: s), control2: CGPoint(x: -s * 0.5, y: -s))
          fill(drop, light(0.1, a), edge: dark(0.25, 0.5 * a), width: 0.5)
          circle(CGPoint(x: -s * 0.25, y: s * 0.2), s * 0.26, fill: CGColor(gray: 1, alpha: 0.85 * a))
        }
      }
    }

    private func lightning() {
      var dice = dice
      let a = 1 - ramp(0.45, 1), flicker: CGFloat = (0.2..<0.28).contains(t) ? 0.35 : 1
      func bolt(from: CGPoint, to: CGPoint, steps: Int, jitter: CGFloat, _ dice: inout Dice) -> [CGPoint] {
        (0...steps).map { n in
          let k = CGFloat(n) / CGFloat(steps), sway = n == 0 || n == steps ? 0 : dice.roll(-jitter, jitter)
          return CGPoint(x: from.x + (to.x - from.x) * k + sway, y: from.y + (to.y - from.y) * k)
        }
      }
      let main = bolt(from: CGPoint(x: dice.roll(-24, 24), y: 122), to: .zero, steps: 7, jitter: 13, &dice)
      var lines = [(main, CGFloat(4.2))]
      for i in [2, 3, 5] {
        let p = main[i], end = CGPoint(x: p.x + dice.roll(18, 40) * (dice.next() < 0.5 ? -1 : 1), y: p.y - dice.roll(20, 36))
        lines.append((bolt(from: p, to: end, steps: 3, jitter: 5, &dice), 2))
      }
      for (width, color) in [(CGFloat(3.6), light(0, 0.35 * a * flicker)), (1.9, light(0.1, 0.95 * a * flicker)), (0.8, light(0.88, a * flicker))] {
        c.setStrokeColor(color)
        for (line, w) in lines {
          c.setLineWidth(w * width * (1 - 0.4 * t))
          c.addLines(between: line)
          c.strokePath()
        }
      }
      circle(.zero, 30 * (1 - ramp(0, 0.4)), fill: light(0.6, 0.5))
      for _ in 0..<9 {
        let angle = dice.roll(0, .pi * 2), far = dice.roll(26, 58) * out(t)
        c.setStrokeColor(light(0.3, a))
        c.setLineWidth(2 * a)
        c.move(to: polar(angle, far * 0.7))
        c.addLine(to: polar(angle, far))
        c.strokePath()
      }
    }

    private func sparks() {
      var dice = dice
      circle(.zero, 16 * (1 - ramp(0, 0.3)), fill: light(0.8, 0.9))
      for i in 0..<22 {
        let angle = (CGFloat(i) + dice.roll(-0.4, 0.4)) / 22 * .pi * 2, speed = dice.roll(50, 118), life = dice.roll(0.6, 1), white = dice.roll(0, 0.6)
        guard t < life else { continue }
        let own = t / life, far = speed * out(own), drop = 26 * own * own
        let head = polar(angle, far), tail = polar(angle, far * (0.68 + 0.25 * own))
        for (width, color) in [(3.4 * (1 - own * 0.7), light(0, 1 - own * own)), (1.4 * (1 - own * 0.7), light(0.55 + white / 2, 1 - own * own))] {
          c.setStrokeColor(color)
          c.setLineWidth(width)
          c.move(to: CGPoint(x: tail.x, y: tail.y - drop * 0.8))
          c.addLine(to: CGPoint(x: head.x, y: head.y - drop))
          c.strokePath()
        }
      }
    }

    private func stars() {
      var dice = dice
      let star = shape((0..<10).map { polar(CGFloat($0) / 10 * .pi * 2 + .pi / 2, $0 % 2 == 0 ? 10 : 4.4) })
      for i in 0..<9 {
        let angle = (CGFloat(i) + dice.roll(-0.25, 0.25)) / 9 * .pi * 2, far = dice.roll(42, 88), s = dice.roll(0.5, 1.15), spin = dice.roll(-4, 4)
        let p = polar(angle, far * out(t)), a = 1 - ramp(0.6, 1)
        placed(CGPoint(x: p.x, y: p.y - 14 * t * t), turn: spin * t, scale: s * min(1, 0.3 + t * 6) * (1 - 0.5 * ramp(0.6, 1))) {
          fill(star, light(i % 3 == 0 ? 0.5 : 0, a), edge: dark(0.3, 0.75 * a), width: 0.9)
        }
      }
    }

    private func hearts() {
      var dice = dice
      let heart = CGMutablePath()
      heart.move(to: CGPoint(x: 0, y: -9))
      heart.addCurve(to: CGPoint(x: 0, y: 5), control1: CGPoint(x: -17, y: 3), control2: CGPoint(x: -8, y: 15))
      heart.addCurve(to: CGPoint(x: 0, y: -9), control1: CGPoint(x: 8, y: 15), control2: CGPoint(x: 17, y: 3))
      for i in 0..<7 {
        let start = CGFloat(i) * 0.05, own = ramp(start, start + 0.7), x = dice.roll(-40, 40), high = dice.roll(58, 108), s = dice.roll(0.65, 1.25), sway = dice.roll(0, 6)
        guard own > 0, own < 1 else { continue }
        let a = 1 - ramp(0.6, 1, own)
        placed(CGPoint(x: x * out(own) + sin(own * 7 + sway) * 5, y: high * out(own * 0.85)), turn: sin(own * 7 + sway) * 0.25, scale: s * min(1, own * 6)) {
          fill(heart, light(i % 3 == 1 ? 0.35 : 0, a), edge: CGColor(gray: 1, alpha: 0.85 * a), width: 1)
          circle(CGPoint(x: -4, y: 4.5), 1.9, fill: CGColor(gray: 1, alpha: 0.7 * a))
        }
      }
    }

    private func confetti() {
      var dice = dice
      let palette = ["F0476B", "FFC93C", "3FA9F5", "57C785", "8E4FD0", "FF8A2B"].map { NSColor(catHex: $0) }
      for i in 0..<30 {
        let angle = dice.roll(0.18, .pi - 0.18), speed = dice.roll(80, 215), w = dice.roll(4, 7), h = dice.roll(3, 5), spin = dice.roll(-9, 9), flip = dice.roll(6, 16)
        let drag = (1 - exp(-2.6 * t)) / 2.6 * 1.25
        let p = CGPoint(x: cos(angle) * speed * drag, y: sin(angle) * speed * drag - 105 * t * t), a = 1 - ramp(0.72, 1)
        let color = natural ? palette[i % palette.count].withAlphaComponent(a).cgColor : i % 2 == 0 ? light(CGFloat(i % 5) * 0.17, a) : dark(CGFloat(i % 5) * 0.08, a)
        placed(p, turn: spin * t) {
          c.setFillColor(color)
          let tall = max(0.8, h * abs(cos(flip * t)))
          if i % 4 == 0 { c.fillEllipse(in: CGRect(x: -w / 2, y: -tall / 2, width: w, height: tall)) } else { c.fill(CGRect(x: -w / 2, y: -tall / 2, width: w, height: tall)) }
        }
      }
    }

    private func petals() {
      var dice = dice
      let petal = CGMutablePath()
      petal.move(to: CGPoint(x: 0, y: -8))
      petal.addCurve(to: CGPoint(x: -2.4, y: 8), control1: CGPoint(x: -8, y: -3), control2: CGPoint(x: -7, y: 6))
      petal.addLine(to: CGPoint(x: 0, y: 5.6)) // the notch of a cherry blossom
      petal.addLine(to: CGPoint(x: 2.4, y: 8))
      petal.addCurve(to: CGPoint(x: 0, y: -8), control1: CGPoint(x: 7, y: 6), control2: CGPoint(x: 8, y: -3))
      for i in 0..<12 {
        let angle = (CGFloat(i) + dice.roll(-0.3, 0.3)) / 12 * .pi * 2, far = dice.roll(26, 72), s = dice.roll(0.6, 1.1), sway = dice.roll(0, 6), turn = dice.roll(0, 6)
        let p = polar(angle, far * out(t * 1.6)), a = 1 - ramp(0.6, 1)
        placed(CGPoint(x: p.x + sin(t * 8 + sway) * 9 * t, y: p.y + 14 * out(t * 2) - 58 * t * t), turn: turn + sin(t * 6 + sway) * 0.9, scale: s) {
          c.scaleBy(x: 0.55 + 0.45 * abs(cos(t * 6 + sway)), y: 1)
          fill(petal, light(i % 2 == 0 ? 0 : 0.35, a), edge: dark(0.18, 0.55 * a), width: 0.5)
          c.setStrokeColor(dark(0.15, 0.5 * a))
          c.setLineWidth(0.8)
          c.move(to: CGPoint(x: 0, y: -6))
          c.addLine(to: CGPoint(x: 0, y: 1))
          c.strokePath()
        }
      }
    }

    private func bubbles() {
      var dice = dice
      for _ in 0..<11 {
        let start = dice.roll(0, 0.22), life = dice.roll(0.5, 0.76), x = dice.roll(-46, 46), high = dice.roll(48, 106), s = dice.roll(4, 11), sway = dice.roll(0, 6)
        let own = ramp(start, start + life)
        guard own > 0, own < 1 else { continue }
        let p = CGPoint(x: x * out(own) + sin(own * 8 + sway) * 4, y: high * own), burst = ramp(0.88, 1, own)
        if burst > 0 {
          for k in 0..<6 {
            let angle = CGFloat(k) / 6 * .pi * 2, d = polar(angle, s * (1 + 0.5 * burst))
            circle(CGPoint(x: p.x + d.x, y: p.y + d.y), 1.4 * (1 - burst) + 0.3, fill: light(0, 1 - burst))
          }
          continue
        }
        let r = s * min(1, own * 5)
        circle(p, r, fill: light(0.5, 0.28))
        ring(p, r, 1.7, light(0, 0.95))
        ring(p, r - 1.2, 0.7, light(0.8, 0.8))
        circle(CGPoint(x: p.x - r * 0.38, y: p.y + r * 0.38), r * 0.22, fill: CGColor(gray: 1, alpha: 0.95))
      }
    }

    private func poof() {
      var dice = dice
      let puffs = (0..<10).map { i -> (CGPoint, CGFloat) in
        let angle = (CGFloat(i) + dice.roll(-0.3, 0.3)) / 10 * .pi * 2
        return (polar(angle, 10 + dice.roll(26, 46) * out(t)), dice.roll(10, 17) * (0.55 + 0.75 * out(t)) * (1 - ramp(0.35, 1)))
      }
      let a = 1 - ramp(0.55, 1)
      for (p, r) in puffs { circle(p, r + 1.3 * min(1, r), fill: dark(0.35, 0.75 * a)) }
      for (p, r) in puffs { circle(p, r, fill: light(0.1, a)) }
      for (p, r) in puffs { circle(CGPoint(x: p.x - r * 0.18, y: p.y + r * 0.2), r * 0.7, fill: light(0.65, a)) }
    }

    private func paw() {
      var dice = dice
      let press = 1.35 - 0.35 * out(t / 0.12), a = 1 - ramp(0.55, 1)
      placed(.zero, turn: dice.roll(-0.35, 0.35), scale: press * 1.5) {
        let print = CGMutablePath()
        print.move(to: CGPoint(x: 0, y: 2))
        print.addCurve(to: CGPoint(x: -8.5, y: -8), control1: CGPoint(x: -5, y: 2), control2: CGPoint(x: -9.5, y: -4))
        print.addCurve(to: CGPoint(x: 0, y: -9.5), control1: CGPoint(x: -7.5, y: -12.5), control2: CGPoint(x: -3, y: -9.5))
        print.addCurve(to: CGPoint(x: 8.5, y: -8), control1: CGPoint(x: 3, y: -9.5), control2: CGPoint(x: 7.5, y: -12.5))
        print.addCurve(to: CGPoint(x: 0, y: 2), control1: CGPoint(x: 9.5, y: -4), control2: CGPoint(x: 5, y: 2))
        print.closeSubpath()
        for (x, y, turn) in [(CGFloat(-10), CGFloat(1.5), CGFloat(0.45)), (-4, 8, 0.12), (4, 8, -0.12), (10, 1.5, -0.45)] {
          print.addEllipse(
            in: CGRect(x: -2.7, y: -3.8, width: 5.4, height: 7.6), transform: CGAffineTransform(translationX: x, y: y).rotated(by: turn))
        }
        fill(print, light(0, 0.92 * a), edge: CGColor(gray: 1, alpha: 0.7 * a), width: 0.8)
      }
      ring(.zero, 22 + 22 * out(t / 0.4), 2.4 * (1 - ramp(0, 0.4)), light(0.3, 0.6 * (1 - ramp(0, 0.4))))
    }
  }

  /// For the picker.
  static func portrait(_ effect: CatClickEffect, hex: String, side: CGFloat) -> NSImage {
    NSImage(size: NSSize(width: side, height: side), flipped: false) { rect in
      guard let c = NSGraphicsContext.current?.cgContext else { return false }
      if effect == .none {
        c.setStrokeColor(NSColor(white: 0, alpha: 0.35).cgColor)
        c.setLineWidth(2)
        c.strokeEllipse(in: rect.insetBy(dx: side * 0.3, dy: side * 0.3))
        c.move(to: CGPoint(x: side * 0.38, y: side * 0.38))
        c.addLine(to: CGPoint(x: side * 0.62, y: side * 0.62))
        c.strokePath()
        return true
      }
      // those that rise stand lower in the picture, the small ones are shown larger
      let rises: Set<CatClickEffect> = [.splash, .lightning, .hearts, .confetti, .bubbles]
      let zoom: CGFloat = [.ring, .paws].contains(effect) ? 58 : 150
      c.translateBy(x: rect.midX, y: rises.contains(effect) ? side * 0.2 : rect.midY)
      draw(effect, in: c, at: effect.portraitTime, seed: 11, hex: hex, size: side / zoom)
      return true
    }
  }
}

/// One click, from its first to its last frame.
@MainActor
final class ClickEffectView: NSView {
  private(set) var effect = CatClickEffect.none
  private var hex = "", size = 1.0, seed: UInt64 = 0, start = 0.0, t = 1.0
  var isPlaying: Bool { t < 1 }

  func play(_ effect: CatClickEffect, hex: String, size: Double, at time: Double, seed: UInt64 = .random(in: 0...UInt64.max)) {
    (self.effect, self.hex, self.size, self.seed, start, t) = (effect, hex, size, seed, time, effect == .none ? 1 : 0)
    needsDisplay = true
  }

  func step(_ time: Double) {
    guard isPlaying else { return }
    t = min(1, max(0, (time - start) / effect.duration))
    needsDisplay = true
  }

  override func hitTest(_ point: NSPoint) -> NSView? { nil }

  override func draw(_ dirtyRect: NSRect) {
    guard isPlaying, let c = NSGraphicsContext.current?.cgContext else { return }
    c.translateBy(x: bounds.midX, y: bounds.midY)
    ClickEffectArtwork.draw(effect, in: c, at: t, seed: seed, hex: hex, size: size)
  }
}

/// Small click-through windows that open where the mouse was clicked and stay there until the effect is over.
@MainActor
final class ClickEffectController {
  private static let limit = 6
  private var windows: [(panel: NSPanel, view: ClickEffectView, start: Double)] = []
  private let above: NSWindow.Level

  init(above: NSWindow.Level) { self.above = above }

  var playing: Int { windows.filter(\.view.isPlaying).count }

  func click(_ effect: CatClickEffect, at p: CGPoint, hex: String, size: Double, time: Double) {
    guard effect != .none else { return }
    // whoever clicks faster than the effects end loses the oldest
    let index: Int
    if let free = windows.firstIndex(where: { !$0.view.isPlaying }) {
      index = free
    } else if windows.count < Self.limit {
      windows.append(make())
      index = windows.count - 1
    } else {
      index = windows.indices.min { windows[$0].start < windows[$1].start }!
    }
    windows[index].start = time
    let (panel, view, _) = windows[index]
    let half = (ClickEffectArtwork.reach * size).rounded(.up)
    panel.level = effect.isOnGround ? NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue - 1) : above
    panel.setFrame(NSRect(x: p.x - half, y: p.y - half, width: 2 * half, height: 2 * half), display: false)
    view.play(effect, hex: hex, size: size, at: time)
    view.display()
    panel.orderFrontRegardless()
  }

  func step(_ time: Double) {
    for (panel, view, _) in windows where view.isPlaying {
      view.step(time)
      if !view.isPlaying { panel.orderOut(nil) }
    }
  }

  private func make() -> (NSPanel, ClickEffectView, Double) {
    let p = NSPanel(contentRect: NSRect(x: 0, y: 0, width: 260, height: 260), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
    p.isOpaque = false
    p.backgroundColor = .clear
    p.hasShadow = false
    p.ignoresMouseEvents = true
    p.hidesOnDeactivate = false
    p.isReleasedWhenClosed = false
    p.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
    p.animationBehavior = .none
    let view = ClickEffectView(frame: NSRect(x: 0, y: 0, width: 260, height: 260))
    p.contentView = view
    return (p, view, 0)
  }
}

/// Plays the chosen effect in the studio each time `trigger` changes.
struct ClickEffectPreview: NSViewRepresentable {
  let effect: CatClickEffect
  let hex: String
  let size: Double
  let trigger: Int

  @MainActor final class Player {
    var trigger = 0
    var timer: Timer?
  }
  func makeCoordinator() -> Player { Player() }
  func makeNSView(context: Context) -> ClickEffectView { ClickEffectView() }

  func updateNSView(_ view: ClickEffectView, context: Context) {
    let player = context.coordinator
    guard player.trigger != trigger else { return }
    player.trigger = trigger
    view.play(effect, hex: hex, size: size, at: ProcessInfo.processInfo.systemUptime)
    player.timer?.invalidate()
    let timer = Timer(timeInterval: 1 / 60, repeats: true) { [weak view, weak player] _ in
      MainActor.assumeIsolated {
        view?.step(ProcessInfo.processInfo.systemUptime)
        if view?.isPlaying != true { player?.timer?.invalidate() }
      }
    }
    RunLoop.main.add(timer, forMode: .common)
    player.timer = timer
  }

  static func dismantleNSView(_ view: ClickEffectView, coordinator: Player) { coordinator.timer?.invalidate() }
}
