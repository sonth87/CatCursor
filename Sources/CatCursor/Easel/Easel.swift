import AppKit
import CoreText
import ImageIO
import JavaScriptCore

/// The sheets of one animal and the hand that draws on them: it carries out the lists of strokes that easel.js writes.
/// Everything in here belongs to the thread of the scripts.
final class Easel {
  /// One canvas. Its points count from the top left, in pixels; the strokes come already turned into them.
  final class Sheet {
    let context: CGContext
    let width: Int, height: Int
    /// What has been drawn on since it was last empty.
    var inked = CGRect.null
    var image: CGImage?
    /// Something has changed on it since this was last set to false.
    var fresh = true
    var path = CGMutablePath()
    var turn = CGAffineTransform.identity
    var kept: [(CGAffineTransform, Bool)] = []
    var clipped = false
    var width2 = CGFloat(1), ink = CGColor.black, paint = CGColor.black
    var gradient: (colours: CGGradient, round: Bool, at: [CGFloat])?
    var fade: Fade?
    /// The glow around what is drawn: how wide, and how far beside it.
    var shade: (blur: CGFloat, x: CGFloat, y: CGFloat)?

    init?(_ width: Int, _ height: Int) {
      guard width <= 8192, height <= 8192,
        let context = CGContext(
          data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: Easel.space,
          bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
      else { return nil }
      self.context = context
      self.width = width
      self.height = height
      context.translateBy(x: 0, y: CGFloat(height))
      context.scaleBy(x: 1, y: -1)
      context.interpolationQuality = .low
    }

    var whole: CGRect { CGRect(x: 0, y: 0, width: width, height: height) }

    func shadowed(_ r: CGRect) -> CGRect {
      shade.map { r.offsetBy(dx: $0.x, dy: $0.y).insetBy(dx: -2 * $0.blur, dy: -2 * $0.blur) } ?? .null
    }

    func touched(_ r: CGRect) {
      image = nil
      fresh = true
      let seen = r.intersection(whole)
      if !seen.isNull { inked = inked.union(seen) }
    }
  }

  /// The soft shadow on the floor comes as some ten layers, each of them dozens of round shapes on top of each other. To draw
  /// them one by one takes far longer than all of the animal, so they are only counted, on a coarser sheet, and laid down once.
  struct Fade {
    static let grain: CGFloat = 2
    let width: Int, height: Int, red: CGFloat, green: CGFloat, blue: CGFloat, alpha: CGFloat
    var count: [UInt8], last: [UInt8], layer: UInt8 = 0
    var left = Int.max, top = Int.max, right = -1, bottom = -1

    init(_ sheet: Sheet, _ c: (CGFloat, CGFloat, CGFloat, CGFloat)) {
      width = Int((CGFloat(sheet.width) / Self.grain).rounded(.up))
      height = Int((CGFloat(sheet.height) / Self.grain).rounded(.up))
      (red, green, blue, alpha) = c
      count = [UInt8](repeating: 0, count: width * height)
      last = count
    }

    /// Every shape in these layers is round or a slanted box: between its left and its right there are no gaps.
    mutating func add(_ path: CGPath) {
      layer += 1
      var shape: [CGPoint] = []
      var shapes: [[CGPoint]] = []
      path.applyWithBlock { element in
        let e = element.pointee, p = e.points
        switch e.type {
        case .moveToPoint:
          if shape.count > 2 { shapes.append(shape) }
          shape = [p[0]]
        case .addLineToPoint: shape.append(p[0])
        case .addCurveToPoint:
          guard let a = shape.last else { return }
          for i in 1...5 {
            let t = CGFloat(i) / 5, u = 1 - t, k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t
            shape.append(
              CGPoint(x: k0 * a.x + k1 * p[0].x + k2 * p[1].x + k3 * p[2].x, y: k0 * a.y + k1 * p[0].y + k2 * p[1].y + k3 * p[2].y))
          }
        default: break
        }
      }
      if shape.count > 2 { shapes.append(shape) }
      for s in shapes { fill(s) }
    }

    private mutating func fill(_ s: [CGPoint]) {
      let g = Self.grain
      var low = CGFloat.infinity, high = -CGFloat.infinity
      for p in s {
        low = min(low, p.y)
        high = max(high, p.y)
      }
      guard low.isFinite, high.isFinite else { return }
      // rows and columns count where the middle of a grain is inside
      let first = max(0, Int((max(low, 0) / g - 0.5).rounded(.up))), end = Int((min(high, CGFloat(height) * g) / g - 0.5).rounded(.down))
      guard first <= min(end, height - 1) else { return }
      for row in first...min(end, height - 1) {
        let y = (CGFloat(row) + 0.5) * g
        var l = CGFloat.infinity, r = -CGFloat.infinity
        var a = s[s.count - 1]
        for b in s {
          if (a.y <= y) != (b.y <= y) {
            let x = a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)
            l = min(l, x)
            r = max(r, x)
          }
          a = b
        }
        guard l < r else { continue }
        let from = max(0, Int((max(l, 0) / g - 0.5).rounded(.up))), to = min(width - 1, Int((min(r, CGFloat(width) * g) / g - 0.5).rounded(.down)))
        guard from <= to else { continue }
        for i in row * width + from...row * width + to where last[i] != layer {
          last[i] = layer
          count[i] += 1
        }
        left = min(left, from)
        right = max(right, to)
        top = min(top, row)
        bottom = max(bottom, row)
      }
    }

    func lay(on sheet: Sheet) {
      guard right >= left, bottom >= top else { return }
      let l = max(0, left - 1), t = max(0, top - 1), w = min(width, right + 2) - l, h = min(height, bottom + 2) - t
      let tones = (0...Int(layer)).map { n -> UInt32 in
        let a = 1 - pow(1 - alpha, CGFloat(n))
        func part(_ v: CGFloat) -> UInt32 { UInt32((v * a * 255).rounded()) }
        return part(1) << 24 | part(red) << 16 | part(green) << 8 | part(blue)
      }
      guard
        let small = CGContext(
          data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: Easel.space,
          bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue),
        let data = small.data?.bindMemory(to: UInt32.self, capacity: w * h)
      else { return }
      for y in 0..<h { for x in 0..<w { data[y * w + x] = tones[Int(count[(t + y) * width + l + x])] } }
      guard let image = small.makeImage() else { return }
      let g = Self.grain, place = CGRect(x: CGFloat(l) * g, y: CGFloat(t) * g, width: CGFloat(w) * g, height: CGFloat(h) * g)
      Easel.draw(image, in: place, on: sheet.context, turn: .identity)
      sheet.touched(place)
    }
  }

  static let space = CGColorSpace(name: CGColorSpace.sRGB)!
  private(set) var sheets: [Int: Sheet] = [:]
  private var list: UnsafeMutablePointer<Float>?
  private var room = 0
  private var current: Sheet?

  func resize(_ id: Int, _ width: Int, _ height: Int) {
    sheets[id] = Sheet(max(1, width), max(1, height))
    current = nil
  }

  func use(_ list: UnsafeMutablePointer<Float>, room: Int) {
    self.list = list
    self.room = room
  }

  static func draw(_ image: CGImage, in r: CGRect, on c: CGContext, turn: CGAffineTransform) {
    c.saveGState()
    c.concatenate(turn)
    c.translateBy(x: r.minX, y: r.maxY)
    c.scaleBy(x: 1, y: -1)
    c.draw(image, in: CGRect(x: 0, y: 0, width: r.width, height: r.height))
    c.restoreGState()
  }

  private func colour(_ r: Float, _ g: Float, _ b: Float, _ a: Float) -> CGColor {
    CGColor(colorSpace: Self.space, components: [CGFloat(r), CGFloat(g), CGFloat(b), CGFloat(a)]) ?? .black
  }

  private func settle(_ s: Sheet) {
    guard let fade = s.fade else { return }
    s.fade = nil
    fade.lay(on: s)
  }

  private func shade(_ s: Sheet, _ g: (colours: CGGradient, round: Bool, at: [CGFloat])) {
    let q = g.at, both: CGGradientDrawingOptions = [.drawsBeforeStartLocation, .drawsAfterEndLocation]
    s.context.concatenate(s.turn)
    if g.round {
      s.context.drawRadialGradient(
        g.colours, startCenter: CGPoint(x: q[0], y: q[1]), startRadius: q[2], endCenter: CGPoint(x: q[3], y: q[4]), endRadius: q[5],
        options: both)
    } else {
      s.context.drawLinearGradient(g.colours, start: CGPoint(x: q[0], y: q[1]), end: CGPoint(x: q[3], y: q[4]), options: both)
    }
  }

  /// The numbers of the operations are those at the top of easel.js.
  func play(_ count: Int) {
    guard let b = list, count <= room else { return }
    var i = 0
    func f(_ k: Int) -> CGFloat { CGFloat(b[i + k]) }
    func at(_ k: Int) -> CGPoint { CGPoint(x: f(k), y: f(k + 1)) }
    while i < count {
      let op = Int(b[i])
      i += 1
      if op == 0 {
        current = sheets[Int(b[i])]
        i += 1
        continue
      }
      guard let s = current else { return }
      let c = s.context
      if s.fade != nil, op >= 10, op != 21, op != 23 { settle(s) }
      switch op {
      case 1: s.path = CGMutablePath()
      case 2:
        s.path.move(to: at(0), transform: s.turn)
        i += 2
      case 3:
        if s.path.isEmpty { s.path.move(to: at(0), transform: s.turn) } else { s.path.addLine(to: at(0), transform: s.turn) }
        i += 2
      case 4:
        if s.path.isEmpty { s.path.move(to: at(0), transform: s.turn) }
        s.path.addQuadCurve(to: at(2), control: at(0), transform: s.turn)
        i += 4
      case 5:
        if s.path.isEmpty { s.path.move(to: at(0), transform: s.turn) }
        s.path.addCurve(to: at(4), control1: at(0), control2: at(2), transform: s.turn)
        i += 6
      case 6: if !s.path.isEmpty { s.path.closeSubpath() }
      case 7:
        s.path.addRect(CGRect(x: f(0), y: f(1), width: f(2), height: f(3)), transform: s.turn)
        i += 4
      case 8:
        let t = CGAffineTransform(translationX: f(0), y: f(1)).rotated(by: f(4)).scaledBy(x: max(f(2), 1e-4), y: max(f(3), 1e-4))
        s.path.addRelativeArc(center: .zero, radius: 1, startAngle: f(5), delta: f(6), transform: t.concatenating(s.turn))
        i += 7
      case 10:
        c.saveGState()
        s.kept.append((s.turn, s.clipped))
      case 11:
        guard let (turn, clipped) = s.kept.popLast() else { break }
        c.restoreGState()
        (s.turn, s.clipped) = (turn, clipped)
      case 12:
        s.turn = CGAffineTransform(a: f(0), b: f(1), c: f(2), d: f(3), tx: f(4), ty: f(5))
        i += 6
      case 20:
        c.setAlpha(f(0))
        i += 1
      case 21:
        let faint = b[i + 3] > 0 && b[i + 3] < 0.04 && b[i] + b[i + 1] + b[i + 2] < 0.05 && !s.path.isEmpty && Int(b[i + 4]) == 23
        s.gradient = nil
        if faint {
          if let q = s.fade, abs(q.alpha - f(3)) > 1e-4 || q.layer > 60 { settle(s) }
          if s.fade == nil { s.fade = Fade(s, (f(0), f(1), f(2), f(3))) }
          s.fade?.add(s.path)
          i += 6  // and the fill that goes with it
          break
        }
        settle(s)
        s.paint = colour(b[i], b[i + 1], b[i + 2], b[i + 3])
        c.setFillColor(s.paint)
        i += 4
      case 22:
        let n = Int(f(7))
        var parts: [CGFloat] = [], places: [CGFloat] = []
        for k in 0..<n {
          places.append(min(1, max(0, f(8 + k * 5))))
          for j in 1...4 { parts.append(f(8 + k * 5 + j)) }
        }
        s.gradient = CGGradient(colorSpace: Self.space, colorComponents: parts, locations: places, count: n).map {
          ($0, b[i] == 1, (1...6).map { f($0) })
        }
        i += 8 + n * 5
      case 23:
        settle(s)
        let rule: CGPathFillRule = b[i] == 1 ? .evenOdd : .winding
        i += 1
        guard !s.path.isEmpty else { break }
        if let g = s.gradient {
          c.saveGState()
          c.addPath(s.path)
          c.clip(using: rule)
          shade(s, g)
          c.restoreGState()
        } else {
          c.addPath(s.path)
          c.fillPath(using: rule)
        }
        s.touched(s.path.boundingBoxOfPath.insetBy(dx: -2, dy: -2).union(s.shadowed(s.path.boundingBoxOfPath)))
      case 24:
        s.width2 = f(0)
        c.setLineCap([CGLineCap.butt, .round, .square][Int(f(1))])
        c.setLineJoin([CGLineJoin.miter, .round, .bevel][Int(f(2))])
        c.setMiterLimit(f(3))
        i += 4
      case 25:
        s.gradient = nil
        s.ink = colour(b[i], b[i + 1], b[i + 2], b[i + 3])
        c.setStrokeColor(s.ink)
        i += 4
      case 26:
        let shaded = b[i] == 1
        i += 1
        guard !s.path.isEmpty, s.width2 > 0 else { break }
        // the path lies in pixels already, the pen is still to be turned with the sheet
        c.saveGState()
        c.addPath(s.path)
        c.concatenate(s.turn)
        c.setLineWidth(s.width2)
        if shaded, let g = s.gradient {
          c.replacePathWithStrokedPath()
          c.clip()
          c.concatenate(s.turn.inverted())
          shade(s, g)
        } else {
          c.strokePath()
        }
        c.restoreGState()
        let t = s.turn, reach = s.width2 * max(hypot(t.a, t.b), hypot(t.c, t.d)) * 1.5 + 2, box = s.path.boundingBoxOfPath.insetBy(dx: -reach, dy: -reach)
        s.touched(box.union(s.shadowed(box)))
      case 27:
        // a clip without a path hides everything
        c.addPath(s.path.isEmpty ? CGPath(rect: .zero, transform: nil) : s.path)
        c.clip(using: b[i] == 1 ? .evenOdd : .winding)
        s.clipped = true
        i += 1
      case 28:
        let n = Int(f(0))
        c.setLineDash(phase: 0, lengths: (0..<n).map { f(1 + $0) })
        i += 1 + n
      case 29:
        let r = CGRect(x: f(0), y: f(1), width: f(2), height: f(3)).applying(s.turn)
        i += 4
        s.image = nil
        s.fresh = true
        if !s.clipped, r.contains(s.whole) {
          if !s.inked.isNull { c.clear(s.inked.integral.insetBy(dx: -1, dy: -1)) }
          s.inked = .null
        } else {
          c.clear(r)
        }
      case 30:
        let r = CGRect(x: f(0), y: f(1), width: f(2), height: f(3)), path = CGMutablePath()
        i += 4
        path.addRect(r, transform: s.turn)
        c.saveGState()
        c.addPath(path)
        if let g = s.gradient {
          c.clip()
          shade(s, g)
        } else {
          c.fillPath()
        }
        c.restoreGState()
        s.touched(path.boundingBoxOfPath.insetBy(dx: -1, dy: -1))
      case 31:
        let from = CGRect(x: f(1), y: f(2), width: f(3), height: f(4)), to = CGRect(x: f(5), y: f(6), width: f(7), height: f(8))
        if let other = sheets[Int(f(0))], other !== s, from.width > 0, from.height > 0 {
          settle(other)
          if other.image == nil { other.image = other.context.makeImage() }
          if let image = from == other.whole ? other.image : other.image?.cropping(to: from) {
            Self.draw(image, in: to, on: c, turn: s.turn)
            s.touched(to.applying(s.turn).insetBy(dx: -1, dy: -1))
          }
        }
        i += 9
      case 32:
        c.setBlendMode([CGBlendMode.normal, .destinationIn, .destinationOut, .sourceAtop, .plusLighter, .destinationOver, .multiply, .sourceIn][Int(f(0))])
        i += 1
      case 33:
        // half of the blur of a canvas is the spread, as here; upwards counts the other way
        if f(0) > 0, f(6) > 0 {
          s.shade = (f(0), f(1), f(2))
          c.setShadow(offset: CGSize(width: f(1), height: -f(2)), blur: f(0), color: colour(b[i + 3], b[i + 4], b[i + 5], b[i + 6]))
        } else {
          s.shade = nil
          c.setShadow(offset: .zero, blur: 0, color: nil)
        }
        i += 7
      default: return
      }
    }
  }

  // MARK: - What goes one by one

  func write(_ id: Int, _ from: UnsafePointer<UInt8>, _ w: Int, _ h: Int, _ x: Int, _ y: Int) {
    guard let s = sheets[id], let data = s.context.data else { return }
    settle(s)
    let row = s.context.bytesPerRow
    for r in max(0, -y)..<max(0, -y, min(h, s.height - y)) {
      for q in max(0, -x)..<max(0, -x, min(w, s.width - x)) {
        let a = from + (r * w + q) * 4, b = data.advanced(by: (r + y) * row + (q + x) * 4).assumingMemoryBound(to: UInt8.self), k = Int(a[3])
        (b[0], b[1], b[2], b[3]) =
          k == 255 ? (a[2], a[1], a[0], 255) : (UInt8(Int(a[2]) * k / 255), UInt8(Int(a[1]) * k / 255), UInt8(Int(a[0]) * k / 255), a[3])
      }
    }
    s.touched(CGRect(x: x, y: y, width: w, height: h))
  }

  func read(_ id: Int, _ to: UnsafeMutablePointer<UInt8>, _ w: Int, _ h: Int, _ x: Int, _ y: Int) {
    guard let s = sheets[id], let data = s.context.data else { return }
    settle(s)
    let row = s.context.bytesPerRow
    for r in max(0, -y)..<max(0, -y, min(h, s.height - y)) {
      for q in max(0, -x)..<max(0, -x, min(w, s.width - x)) {
        let a = to + (r * w + q) * 4, b = data.advanced(by: (r + y) * row + (q + x) * 4).assumingMemoryBound(to: UInt8.self), k = Int(b[3])
        guard k > 0 else { continue }
        (a[0], a[1], a[2], a[3]) = (UInt8(min(255, Int(b[2]) * 255 / k)), UInt8(min(255, Int(b[1]) * 255 / k)), UInt8(min(255, Int(b[0]) * 255 / k)), b[3])
      }
    }
  }

  private func line(_ text: String, _ size: CGFloat, _ colour: CGColor? = nil) -> CTLine {
    let plain = NSFont.systemFont(ofSize: size, weight: .black)
    let font = plain.fontDescriptor.withDesign(.rounded).flatMap { NSFont(descriptor: $0, size: size) } ?? plain
    var look: [NSAttributedString.Key: Any] = [.font: font]
    if let colour { look[NSAttributedString.Key(kCTForegroundColorAttributeName as String)] = colour }
    return CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: look))
  }

  func measure(_ text: String, _ size: CGFloat) -> Double { CTLineGetTypographicBounds(line(text, size), nil, nil, nil) }

  func text(_ id: Int, _ text: String, at p: CGPoint, size: CGFloat, align: String, base: String) {
    guard let s = sheets[id] else { return }
    settle(s)
    let c = s.context, line = line(text, size, s.paint)
    var up: CGFloat = 0, down: CGFloat = 0
    let width = CGFloat(CTLineGetTypographicBounds(line, &up, &down, nil))
    let x = p.x - (align == "center" ? width / 2 : align == "right" || align == "end" ? width : 0)
    let y = p.y + (base == "middle" ? (up - down) / 2 : base == "top" ? up : base == "bottom" ? -down : 0)
    c.saveGState()
    c.concatenate(s.turn)
    c.translateBy(x: x, y: y)
    c.scaleBy(x: 1, y: -1)
    c.textMatrix = .identity
    c.textPosition = .zero
    CTLineDraw(line, c)
    c.restoreGState()
    s.touched(CGRect(x: x, y: y - up, width: width, height: up + down).insetBy(dx: -size / 4, dy: -size / 4).applying(s.turn))
  }

  func picture(_ id: Int) -> CGImage? {
    guard let s = sheets[id] else { return nil }
    settle(s)
    return s.context.makeImage()
  }

  func png(_ id: Int) -> String {
    let data = NSMutableData()
    guard let image = picture(id), let out = CGImageDestinationCreateWithData(data, "public.png" as CFString, 1, nil) else { return "data:," }
    CGImageDestinationAddImage(out, image, nil)
    return CGImageDestinationFinalize(out) ? "data:image/png;base64," + data.base64EncodedString() : "data:,"
  }

  /// The sheet that is seen, with everything on it.
  func seen() -> Sheet? {
    if let s = sheets[0] { settle(s) }
    return sheets[0]
  }
}
