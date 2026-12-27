import AppKit
import QuartzCore

/// Interactive ball of yarn that lives on the macOS desktop: drag & fling it, right-click to put away, or bump it with your cat.
@MainActor
final class ScreenYarnBallController {
  private var panel: NSPanel?
  private var yarnView: DesktopYarnBallView?
  private var center: CGPoint = .zero
  private var velocity: CGVector = .zero
  private var spinAngle: CGFloat = 0
  private var grabbed: Bool = false
  private var lastPointer: CGPoint = .zero
  private let radius: CGFloat = 17

  var isPresent: Bool { panel != nil }
  var windowNumber: Int? { panel?.windowNumber }
  var isMoving: Bool { panel != nil && (grabbed || hypot(velocity.dx, velocity.dy) > 2.5) }

  func toss(from origin: CGPoint, accentHex: String, onBounceSound: (() -> Void)? = nil) {
    if panel == nil {
      let p = NSPanel(
        contentRect: NSRect(x: 0, y: 0, width: 64, height: 64),
        styleMask: [.borderless, .nonactivatingPanel],
        backing: .buffered,
        defer: false)
      p.isOpaque = false
      p.backgroundColor = .clear
      p.hasShadow = false
      p.ignoresMouseEvents = false
      p.hidesOnDeactivate = false
      p.isReleasedWhenClosed = false
      p.level = NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue - 1)
      p.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
      p.animationBehavior = .none

      let v = DesktopYarnBallView(frame: NSRect(x: 0, y: 0, width: 64, height: 64))
      v.onGrab = { [weak self] in
        self?.grabbed = true
        self?.velocity = .zero
      }
      v.onDismiss = { [weak self] in
        self?.remove()
      }
      p.contentView = v
      panel = p
      yarnView = v
    }
    yarnView?.accentHex = accentHex
    center = origin
    lastPointer = origin
    let dir: CGFloat = Bool.random() ? 1 : -1
    velocity = CGVector(
      dx: CGFloat.random(in: 380...600) * dir,
      dy: CGFloat.random(in: -290...290))
    panel?.orderFrontRegardless()
    updateFrame()
    yarnView?.needsDisplay = true
    onBounceSound?()
  }

  func remove() {
    panel?.orderOut(nil)
    panel = nil
    yarnView = nil
    grabbed = false
    velocity = .zero
  }

  func updateAccent(_ hex: String) {
    yarnView?.accentHex = hex
    yarnView?.needsDisplay = true
  }

  func step(dt: Double, pointer: CGPoint, leftButtonDown: Bool, onBump: (() -> Void)? = nil) {
    guard panel != nil, dt > 0.0001 else { return }
    let d = CGFloat(min(0.05, dt))
    let pv = CGVector(dx: (pointer.x - lastPointer.x) / d, dy: (pointer.y - lastPointer.y) / d)
    lastPointer = pointer

    if grabbed {
      if leftButtonDown {
        velocity.dx += (pv.dx - velocity.dx) * 0.36
        velocity.dy += (pv.dy - velocity.dy) * 0.36
        spinAngle -= (pointer.x - center.x) / radius
        center = pointer
      } else {
        grabbed = false
        let sp = hypot(velocity.dx, velocity.dy)
        if sp > 1650 {
          velocity.dx *= 1650 / sp
          velocity.dy *= 1650 / sp
        }
      }
    } else {
      let ox = center.x - pointer.x
      let oy = center.y - pointer.y
      let dist = hypot(ox, oy)
      let ptrSpeed = hypot(pv.dx, pv.dy)
      if !leftButtonDown && dist < radius + 10 && ptrSpeed > 320 {
        let n = max(dist, 1)
        let push = min(760, ptrSpeed * 0.48)
        velocity = CGVector(
          dx: (ox / n) * push * 0.42 + (pv.dx / ptrSpeed) * push,
          dy: (oy / n) * push * 0.42 + (pv.dy / ptrSpeed) * push)
        onBump?()
      }

      center.x += velocity.dx * d
      center.y += velocity.dy * d
      spinAngle -= (velocity.dx * d) / radius

      let dragDecay = CGFloat(exp(-1.45 * dt))
      velocity.dx *= dragDecay
      velocity.dy *= dragDecay
      if hypot(velocity.dx, velocity.dy) < 2.5 {
        velocity = .zero
      }

      let screen =
        (NSScreen.screens.first(where: { $0.frame.contains(center) })
          ?? NSScreen.screens.min(by: { a, b in
            hypot(a.frame.midX - center.x, a.frame.midY - center.y)
              < hypot(b.frame.midX - center.x, b.frame.midY - center.y)
          }))?.visibleFrame ?? .zero

      if !screen.isEmpty {
        let bounds = screen.insetBy(dx: radius + 2, dy: radius + 2)
        if center.x < bounds.minX {
          center.x = bounds.minX
          velocity.dx = abs(velocity.dx) * 0.72
        } else if center.x > bounds.maxX {
          center.x = bounds.maxX
          velocity.dx = -abs(velocity.dx) * 0.72
        }
        if center.y < bounds.minY {
          center.y = bounds.minY
          velocity.dy = abs(velocity.dy) * 0.72
        } else if center.y > bounds.maxY {
          center.y = bounds.maxY
          velocity.dy = -abs(velocity.dy) * 0.72
        }
      }
    }

    if isMoving || grabbed {
      updateFrame()
      yarnView?.spin = spinAngle
      yarnView?.needsDisplay = true
    }
  }

  private func updateFrame() {
    panel?.setFrameOrigin(NSPoint(x: center.x - 32, y: center.y - 32))
  }
}

private final class DesktopYarnBallView: NSView {
  var accentHex: String = "C23A54"
  var spin: CGFloat = 0
  var onGrab: (() -> Void)?
  var onDismiss: (() -> Void)?

  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

  override func hitTest(_ point: NSPoint) -> NSView? {
    hypot(point.x - 32, point.y - 32) <= 21 ? self : nil
  }

  override func mouseDown(with event: NSEvent) {
    onGrab?()
  }

  override func rightMouseDown(with event: NSEvent) {
    onDismiss?()
  }

  override func draw(_ dirtyRect: NSRect) {
    guard let c = NSGraphicsContext.current?.cgContext else { return }
    let r: CGFloat = 16
    let fillCol = NSColor(catHex: accentHex)
    let darkCol = fillCol.blended(withFraction: 0.35, of: .black) ?? .black

    // Soft ground shadow
    c.setFillColor(NSColor(white: 0, alpha: 0.16).cgColor)
    c.fillEllipse(in: CGRect(x: 18, y: 10, width: 34, height: 11))

    // Loose yarn tail with white sticker halo
    let tail = CGMutablePath()
    tail.move(to: CGPoint(x: 38, y: 18))
    tail.addCurve(
      to: CGPoint(x: 60, y: 15),
      control1: CGPoint(x: 48, y: 8),
      control2: CGPoint(x: 52, y: 22))
    c.setLineCap(.round)
    c.addPath(tail)
    c.setStrokeColor(NSColor.white.cgColor)
    c.setLineWidth(4.6)
    c.strokePath()

    c.setFillColor(NSColor.white.cgColor)
    c.fillEllipse(in: CGRect(x: 32 - r - 2, y: 32 - r - 2, width: (r + 2) * 2, height: (r + 2) * 2))

    c.addPath(tail)
    c.setStrokeColor(fillCol.cgColor)
    c.setLineWidth(2.0)
    c.strokePath()

    // Rotating yarn ball body
    c.saveGState()
    c.translateBy(x: 32, y: 32)
    c.rotate(by: spin)
    c.addEllipse(in: CGRect(x: -r, y: -r, width: r * 2, height: r * 2))
    c.clip()
    c.setFillColor(fillCol.cgColor)
    c.fill(CGRect(x: -r, y: -r, width: r * 2, height: r * 2))

    c.setStrokeColor(darkCol.cgColor)
    c.setLineWidth(1.2)
    for (angle, lines) in [(CGFloat(0.5), 5), (-1.0, 4), (2.2, 4)] {
      c.saveGState()
      c.rotate(by: angle)
      for i in 0..<lines {
        let y = 3 + CGFloat(i) * 3.3
        c.move(to: CGPoint(x: -r, y: y - 5))
        c.addQuadCurve(to: CGPoint(x: r * 0.72, y: y - 3), control: CGPoint(x: 0, y: y + 7))
        c.strokePath()
      }
      c.restoreGState()
    }
    c.restoreGState()
  }
}

/// Crisp click-through customizable pointer replacement overlay shown when the system arrow is hidden.
@MainActor
final class ClickDotOverlayController {
  private let panel: NSPanel
  private let pointerView: CustomPointerOverlayView
  private let pulseLayer = CALayer()
  private let panelSide: CGFloat = 96

  init(level: NSWindow.Level) {
    let rect = NSRect(x: 0, y: 0, width: panelSide, height: panelSide)
    panel = NSPanel(
      contentRect: rect,
      styleMask: [.borderless, .nonactivatingPanel],
      backing: .buffered,
      defer: false)
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.hasShadow = false
    panel.ignoresMouseEvents = true
    panel.hidesOnDeactivate = false
    panel.isReleasedWhenClosed = false
    panel.level = level
    panel.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
    panel.animationBehavior = .none

    pointerView = CustomPointerOverlayView(frame: rect)
    pointerView.wantsLayer = true
    panel.contentView = pointerView

    pulseLayer.bounds = CGRect(x: 0, y: 0, width: 28, height: 28)
    pulseLayer.cornerRadius = 14
    pulseLayer.position = CGPoint(x: panelSide / 2, y: panelSide / 2)
    pulseLayer.borderWidth = 2.2
    pulseLayer.borderColor = NSColor.white.withAlphaComponent(0.85).cgColor
    pulseLayer.opacity = 0
    pointerView.layer?.addSublayer(pulseLayer)
  }

  func update(
    at point: CGPoint,
    visible: Bool,
    clicked: Bool,
    accentHex: String,
    style: CatPointerStyle = .dot,
    fillHex: String = "333333",
    borderHex: String = "FFFFFF",
    pointerSize: Double = 11.0,
    opacity: Double = 0.94,
    clickPulse: Bool = true
  ) {
    guard visible && style != .none else {
      if panel.isVisible { panel.orderOut(nil) }
      return
    }
    let half = panelSide / 2
    panel.setFrameOrigin(NSPoint(x: point.x - half, y: point.y - half))
    pointerView.configure(
      style: style,
      fillHex: fillHex,
      borderHex: borderHex,
      pointerSize: CGFloat(pointerSize),
      opacity: CGFloat(opacity))
    if !panel.isVisible {
      panel.orderFrontRegardless()
    }
    if clicked && clickPulse {
      let ringSize = max(24, CGFloat(pointerSize) * 2.2)
      pulseLayer.bounds = CGRect(x: 0, y: 0, width: ringSize, height: ringSize)
      pulseLayer.cornerRadius = ringSize / 2
      pulseLayer.borderColor = NSColor(catHex: accentHex).cgColor
      let scaleAnim = CABasicAnimation(keyPath: "transform.scale")
      scaleAnim.fromValue = 0.45
      scaleAnim.toValue = 1.45
      let fadeAnim = CABasicAnimation(keyPath: "opacity")
      fadeAnim.fromValue = Float(max(0.35, opacity))
      fadeAnim.toValue = 0.0
      let group = CAAnimationGroup()
      group.animations = [scaleAnim, fadeAnim]
      group.duration = 0.26
      group.timingFunction = CAMediaTimingFunction(name: .easeOut)
      pulseLayer.add(group, forKey: "clickRipple")
    }
  }

  func hide() {
    if panel.isVisible { panel.orderOut(nil) }
  }
}

private final class CustomPointerOverlayView: NSView {
  private var style: CatPointerStyle = .dot
  private var fillHex: String = "333333"
  private var borderHex: String = "FFFFFF"
  private var pointerSize: CGFloat = 11
  private var pointerOpacity: CGFloat = 0.94

  func configure(
    style: CatPointerStyle,
    fillHex: String,
    borderHex: String,
    pointerSize: CGFloat,
    opacity: CGFloat
  ) {
    guard
      self.style != style || self.fillHex != fillHex || self.borderHex != borderHex
        || abs(self.pointerSize - pointerSize) > 0.05 || abs(self.pointerOpacity - opacity) > 0.005
    else { return }
    self.style = style
    self.fillHex = fillHex
    self.borderHex = borderHex
    self.pointerSize = pointerSize
    self.pointerOpacity = opacity
    needsDisplay = true
  }

  override func draw(_ dirtyRect: NSRect) {
    guard let c = NSGraphicsContext.current?.cgContext else { return }
    CatPointerArtwork.draw(
      in: c,
      hotspot: CGPoint(x: bounds.midX, y: bounds.midY),
      style: style,
      fillColor: NSColor(catHex: fillHex),
      borderColor: NSColor(catHex: borderHex),
      pointerSize: pointerSize,
      opacity: pointerOpacity)
  }
}

/// Full-screen click-through world-space ribbon & particle trail rendered behind the cat across the desktop.
@MainActor
final class PowerTrailOverlayController {
  struct TrailNode {
    var point: CGPoint
    var birth: Double
  }

  struct TrailSpark {
    var kind: CatPower
    var position: CGPoint
    var velocity: CGVector
    var birth: Double
    var life: Double
    var size: CGFloat
  }

  private var panel: NSPanel?
  private var canvasView: PowerTrailCanvasView?
  private var nodes: [TrailNode] = []
  private var sparks: [TrailSpark] = []
  private var lastPoint: CGPoint?
  private var wasDrawing = false

  func step(
    at catRearPoint: CGPoint,
    pawPoint: CGPoint,
    time: Double,
    dt: Double,
    clicked: Bool,
    catScale: CGFloat,
    masterAlpha: CGFloat,
    style: CatStyle
  ) {
    let power = style.power
    guard power != .none, masterAlpha > 0.02 else {
      hide()
      return
    }

    ensurePanel(containing: catRearPoint)
    let footPoint = catRearPoint
    let lengthScale = max(0.35, min(2.2, style.powerLength))
    let widthScale = CGFloat(max(0.4, min(2.0, style.powerScale))) * catScale
    let maxAge = 0.52 * lengthScale

    // Prune expired world-space nodes & advance world-space particles
    nodes.removeAll { time - $0.birth >= maxAge }
    let clampedDt = CGFloat(min(0.05, max(0.001, dt)))
    for i in sparks.indices.reversed() {
      if time - sparks[i].birth >= sparks[i].life {
        sparks.remove(at: i)
      } else {
        sparks[i].position.x += sparks[i].velocity.dx * clampedDt
        sparks[i].position.y += sparks[i].velocity.dy * clampedDt
      }
    }

    if let prev = lastPoint {
      let dist = hypot(footPoint.x - prev.x, footPoint.y - prev.y)
      if dist > 260 {
        nodes.removeAll()
        nodes.append(TrailNode(point: footPoint, birth: time))
      } else if dist >= 2.0 {
        let steps = min(8, max(1, Int(dist / 14.0)))
        for s in 1...steps {
          let u = CGFloat(s) / CGFloat(steps)
          let interp = CGPoint(
            x: prev.x + (footPoint.x - prev.x) * u,
            y: prev.y + (footPoint.y - prev.y) * u)
          nodes.append(TrailNode(point: interp, birth: time - Double(1 - u) * min(0.016, dt)))
        }
        if nodes.count > 140 {
          nodes.removeFirst(nodes.count - 140)
        }
        if Double.random(in: 0...1) < min(0.85, Double(dist) / 18.0) {
          emitSparks(
            power: power, at: footPoint, time: time, scale: widthScale, burst: false)
        }
      }
    } else {
      nodes.append(TrailNode(point: footPoint, birth: time))
    }
    lastPoint = footPoint

    if clicked {
      emitSparks(power: power, at: pawPoint, time: time, scale: widthScale, burst: true)
    }

    let hasContent = nodes.count >= 2 || !sparks.isEmpty
    if hasContent || wasDrawing {
      wasDrawing = hasContent
      guard let view = canvasView, let win = panel else { return }
      view.renderState = PowerTrailCanvasView.RenderState(
        screenOrigin: win.frame.origin,
        now: time,
        maxAge: maxAge,
        power: power,
        accentHex: style.accent,
        opacity: CGFloat(max(0.08, min(1.0, style.powerOpacity))) * masterAlpha,
        widthScale: widthScale,
        nodes: nodes,
        sparks: sparks
      )
      view.needsDisplay = true
    }
  }

  func hide() {
    nodes.removeAll()
    sparks.removeAll()
    lastPoint = nil
    wasDrawing = false
    if let p = panel, p.isVisible {
      p.orderOut(nil)
    }
  }

  private func ensurePanel(containing point: CGPoint) {
    let screen =
      NSScreen.screens.first(where: { $0.frame.contains(point) }) ?? NSScreen.main
    let frame = screen?.frame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)

    if panel == nil {
      let p = NSPanel(
        contentRect: frame,
        styleMask: [.borderless, .nonactivatingPanel],
        backing: .buffered,
        defer: false)
      p.isOpaque = false
      p.backgroundColor = .clear
      p.hasShadow = false
      p.ignoresMouseEvents = true
      p.hidesOnDeactivate = false
      p.isReleasedWhenClosed = false
      p.level = NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue - 1)
      p.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
      p.animationBehavior = .none

      let v = PowerTrailCanvasView(frame: NSRect(origin: .zero, size: frame.size))
      p.contentView = v
      panel = p
      canvasView = v
    }

    if let p = panel {
      if p.frame != frame {
        p.setFrame(frame, display: false)
        canvasView?.frame = NSRect(origin: .zero, size: frame.size)
      }
      if !p.isVisible {
        p.orderFrontRegardless()
      }
    }
  }

  private func emitSparks(
    power: CatPower, at point: CGPoint, time: Double, scale: CGFloat, burst: Bool
  ) {
    let count = burst ? 9 : 1
    for _ in 0..<count {
      if sparks.count >= 96 { sparks.removeFirst() }
      let angle = CGFloat.random(in: 0...(2 * .pi))
      let speed = burst ? CGFloat.random(in: 45...135) : CGFloat.random(in: 14...42)
      let vyExtra: CGFloat = power == .fire ? CGFloat.random(in: 35...75) : 0
      sparks.append(
        TrailSpark(
          kind: power,
          position: CGPoint(
            x: point.x + CGFloat.random(in: -8...8) * scale,
            y: point.y + CGFloat.random(in: -6...6) * scale),
          velocity: CGVector(
            dx: cos(angle) * speed,
            dy: sin(angle) * speed * 0.7 + vyExtra),
          birth: time,
          life: (burst ? 0.52 : 0.42) + Double.random(in: 0...0.22),
          size: (burst ? 5.2 : 3.8) * scale * CGFloat.random(in: 0.75...1.25)
        ))
    }
  }
}

private final class PowerTrailCanvasView: NSView {
  struct RenderState {
    var screenOrigin: CGPoint
    var now: Double
    var maxAge: Double
    var power: CatPower
    var accentHex: String
    var opacity: CGFloat
    var widthScale: CGFloat
    var nodes: [PowerTrailOverlayController.TrailNode]
    var sparks: [PowerTrailOverlayController.TrailSpark]
  }

  var renderState: RenderState?

  override func draw(_ dirtyRect: NSRect) {
    guard let s = renderState, let c = NSGraphicsContext.current?.cgContext else { return }
    let ox = s.screenOrigin.x
    let oy = s.screenOrigin.y
    let accent = NSColor(catHex: s.accentHex)
    let lighter = accent.blended(withFraction: 0.42, of: .white) ?? accent
    let darker = accent.blended(withFraction: 0.32, of: .black) ?? accent

    // 1. Draw continuous multi-layered tapered ribbon behind the cat!
    if s.nodes.count >= 2 {
      let pts = s.nodes.map { CGPoint(x: $0.point.x - ox, y: $0.point.y - oy) }
      let ratios = s.nodes.map {
        CGFloat(max(0.0, min(1.0, 1.0 - (s.now - $0.birth) / max(0.05, s.maxAge))))
      }

      // Draw overlapping tapered ribbon capsules/quads in smooth bands from tail to head
      let layers: [(halfWidth: CGFloat, color: NSColor, alphaFactor: CGFloat)]
      switch s.power {
      case .shadow:
        layers = [
          (17.0, NSColor(catHex: "1E172E"), 0.56),
          (9.5, accent, 0.44),
          (4.0, NSColor(catHex: "120D1D"), 0.65),
        ]
      case .fire:
        layers = [
          (17.5, darker, 0.40),
          (10.8, accent, 0.72),
          (4.6, NSColor(catHex: "FFF3B0"), 0.88),
        ]
      default:
        layers = [
          (15.5, accent, 0.34),
          (8.6, lighter, 0.70),
          (3.4, .white, 0.86),
        ]
      }

      for layer in layers {
        drawTaperedRibbon(
          in: c,
          points: pts,
          lifeRatios: ratios,
          maxHalfWidth: layer.halfWidth * s.widthScale,
          color: layer.color,
          maxAlpha: layer.alphaFactor * s.opacity)
      }

      if s.power == .lightning {
        // Crackling electric bolt zig-zagging down the ribbon
        c.saveGState()
        c.setStrokeColor(NSColor.white.withAlphaComponent(min(1.0, 0.92 * s.opacity)).cgColor)
        c.setLineWidth(max(1.2, 2.2 * s.widthScale))
        c.setLineJoin(.round)
        c.setLineCap(.round)
        c.beginPath()
        let n = pts.count
        for i in 0..<n {
          let prev = pts[max(0, i - 1)]
          let next = pts[min(n - 1, i + 1)]
          let dx = next.x - prev.x
          let dy = next.y - prev.y
          let len = max(1, hypot(dx, dy))
          let nx = -dy / len
          let ny = dx / len
          let u = CGFloat(i) / CGFloat(max(1, n - 1))
          let jag =
            (i == 0 || i == n - 1)
            ? 0 : sin(CGFloat(i) * 3.9 + CGFloat(s.now * 42.0)) * 7.5 * s.widthScale * u * ratios[i]
          let p = CGPoint(x: pts[i].x + nx * jag, y: pts[i].y + ny * jag)
          if i == 0 { c.move(to: p) } else { c.addLine(to: p) }
        }
        c.strokePath()
        c.restoreGState()
      }
    }

    // 2. Draw world-space trail particles
    for sp in s.sparks {
      let u = CGFloat(max(0.0, min(1.0, 1.0 - (s.now - sp.birth) / max(0.05, sp.life))))
      let alpha = u * s.opacity * 0.92
      guard alpha > 0.01 else { continue }
      let p = CGPoint(x: sp.position.x - ox, y: sp.position.y - oy)
      let r = sp.size * (0.4 + 0.6 * u)
      let col = sp.kind == .shadow ? NSColor(catHex: "2A203F") : accent

      c.saveGState()
      switch sp.kind {
      case .lightning:
        c.setStrokeColor(lighter.withAlphaComponent(alpha).cgColor)
        c.setLineWidth(max(1.2, 1.9 * s.widthScale))
        c.beginPath()
        c.move(to: CGPoint(x: p.x - r, y: p.y - r))
        c.addLine(to: CGPoint(x: p.x + 1.5, y: p.y - 0.5))
        c.addLine(to: CGPoint(x: p.x - 1.5, y: p.y + 1))
        c.addLine(to: CGPoint(x: p.x + r, y: p.y + r))
        c.strokePath()

      case .ice, .stars:
        c.setFillColor(col.withAlphaComponent(alpha).cgColor)
        c.beginPath()
        for k in 0..<8 {
          let ang = CGFloat(k) * (.pi / 4)
          let rad = k.isMultiple(of: 2) ? r * 1.32 : r * 0.40
          let v = CGPoint(x: p.x + cos(ang) * rad, y: p.y + sin(ang) * rad)
          if k == 0 { c.move(to: v) } else { c.addLine(to: v) }
        }
        c.closePath()
        c.fillPath()

      case .quake:
        c.setStrokeColor(col.withAlphaComponent(alpha).cgColor)
        c.setLineWidth(max(1.1, 1.7 * s.widthScale))
        let rx = r * (2.5 - u)
        let ry = r * 0.9
        c.strokeEllipse(in: CGRect(x: p.x - rx, y: p.y - ry, width: rx * 2, height: ry * 2))

      default:
        c.setFillColor(col.withAlphaComponent(alpha).cgColor)
        c.fillEllipse(in: CGRect(x: p.x - r, y: p.y - r, width: r * 2, height: r * 2))
      }
      c.restoreGState()
    }
  }

  private func drawTaperedRibbon(
    in c: CGContext,
    points: [CGPoint],
    lifeRatios: [CGFloat],
    maxHalfWidth: CGFloat,
    color: NSColor,
    maxAlpha: CGFloat
  ) {
    let n = points.count
    guard n >= 2, maxAlpha > 0.005 else { return }

    // Precompute smooth left/right edges
    var leftEdge = [CGPoint](repeating: .zero, count: n)
    var rightEdge = [CGPoint](repeating: .zero, count: n)
    for i in 0..<n {
      let prev = points[max(0, i - 1)]
      let next = points[min(n - 1, i + 1)]
      let dx = next.x - prev.x
      let dy = next.y - prev.y
      let len = max(0.001, hypot(dx, dy))
      let nx = -dy / len
      let ny = dx / len
      let u = CGFloat(i) / CGFloat(n - 1)
      let w = maxHalfWidth * pow(u, 0.76) * lifeRatios[i]
      leftEdge[i] = CGPoint(x: points[i].x + nx * w, y: points[i].y + ny * w)
      rightEdge[i] = CGPoint(x: points[i].x - nx * w, y: points[i].y - ny * w)
    }

    // Draw overlapping smooth bands so opacity fades smoothly along curved paths too!
    let bands = min(10, n - 1)
    c.saveGState()
    for b in 0..<bands {
      let i0 = max(0, (b * (n - 1)) / bands)
      let i1 = min(n - 1, ((b + 1) * (n - 1)) / bands)
      guard i1 > i0 else { continue }
      let midRatio = (lifeRatios[i0] + lifeRatios[i1]) * 0.5
      let bandProgress = (CGFloat(b) + 0.5) / CGFloat(bands)
      let alpha = maxAlpha * pow(midRatio, 1.1) * (0.25 + 0.75 * bandProgress)
      guard alpha > 0.004 else { continue }

      c.setFillColor(color.withAlphaComponent(min(1.0, alpha)).cgColor)
      c.beginPath()
      c.move(to: leftEdge[i0])
      for k in (i0 + 1)...i1 {
        c.addLine(to: leftEdge[k])
      }
      if b == bands - 1 {
        let head = points[i1]
        let hw = hypot(leftEdge[i1].x - head.x, leftEdge[i1].y - head.y)
        if hw > 0.5 {
          c.addEllipse(in: CGRect(x: head.x - hw, y: head.y - hw, width: hw * 2, height: hw * 2))
        }
      }
      for k in stride(from: i1, through: i0, by: -1) {
        c.addLine(to: rightEdge[k])
      }
      c.closePath()
      c.fillPath()
    }
    c.restoreGState()
  }
}
