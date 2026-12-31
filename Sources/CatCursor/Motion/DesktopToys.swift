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
  /// It falls down onto the edge of the Dock and bounces along there, instead of rolling all over the desktop.
  var shelf = false

  var isPresent: Bool { panel != nil }
  var windowNumber: Int? { panel?.windowNumber }
  /// Where it is and how fast it goes, for an animal that would like to have it.
  var state: (center: CGPoint, velocity: CGVector, held: Bool)? { panel == nil ? nil : (center, velocity, grabbed) }
  var window: NSPanel? { panel }
  var alpha = 1.0 { didSet { panel?.fade(to: alpha) } }
  /// See `cover` of the furniture.
  var cover: String {
    guard panel != nil else { return "" }
    let q = PageSpace.point(center)
    return "['*yarn',\(q.x),\(q.y),\(q.y + 13),0],"
  }
  /// No click lands on it.
  var through = false {
    didSet {
      panel?.ignoresMouseEvents = through
      if through { grabbed = false }
    }
  }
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
      p.ignoresMouseEvents = through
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
      p.fade(to: alpha)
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

  /// A paw has hit it.
  func kick(_ v: CGVector) {
    guard panel != nil, !grabbed else { return }
    velocity = shelf ? CGVector(dx: v.dx, dy: min(420, abs(v.dy) * 0.6 + abs(v.dx) * 0.35)) : v
  }

  /// In front of the animal or behind it, instead of always below it, while the animal goes its own way.
  func mingle(_ on: Bool) {
    let level = NSWindow.Level(rawValue: NSWindow.Level.statusBar.rawValue - (on ? 0 : 1))
    if let panel, panel.level != level { panel.level = level }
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

      if shelf { velocity.dy -= 1500 * d }
      center.x += velocity.dx * d
      center.y += velocity.dy * d
      spinAngle -= (velocity.dx * d) / radius

      let dragDecay = CGFloat(exp(-1.45 * dt))
      velocity.dx *= dragDecay
      if !shelf { velocity.dy *= dragDecay }
      if !shelf && hypot(velocity.dx, velocity.dy) < 2.5 {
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
          velocity.dy = abs(velocity.dy) * (shelf ? 0.6 : 0.72)
          if shelf && velocity.dy < 70 {
            velocity.dy = 0
            if abs(velocity.dx) < 4 { velocity.dx = 0 }
          }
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
  private let packLayer = CALayer()
  private let watcher = SystemPointerWatcher()
  private var side: CGFloat = 96

  /// What the layer shows now, to draw it again only when that changes.
  private struct Drawn: Hashable {
    let pack: String
    let role: PointerRole
    let color: String
    let scale: Double
    let density: Double
    let still: Bool
  }
  private var drawn: Drawn?
  private var sprites: [Drawn: PointerSprite] = [:]

  init(level: NSWindow.Level) {
    let rect = NSRect(x: 0, y: 0, width: side, height: side)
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

    packLayer.anchorPoint = .zero
    packLayer.isHidden = true
    pointerView.layer?.addSublayer(packLayer)
  }

  func update(
    at point: CGPoint,
    visible: Bool,
    style: CatPointerStyle = .dot,
    fillHex: String = "333333",
    borderHex: String = "FFFFFF",
    pointerSize: Double = 11.0,
    opacity: Double = 1,
    pack: PointerPack? = nil,
    packColor: String = "",
    packScale: Double = 1
  ) {
    guard visible && style != .none else { return hide() }
    let packed = pack.map { show($0, at: point, color: packColor, scale: packScale, opacity: opacity) } ?? false
    if !packed {
      packLayer.isHidden = true
      drawn = nil
      resize(96)
    }
    let half = side / 2
    panel.setFrameOrigin(NSPoint(x: point.x - half, y: point.y - half))
    pointerView.configure(
      style: packed ? .none : style,
      fillHex: fillHex,
      borderHex: borderHex,
      pointerSize: CGFloat(pointerSize),
      opacity: CGFloat(opacity))
    if !panel.isVisible {
      panel.orderFrontRegardless()
    }
  }

  /// False if the pack cannot be drawn: the simple shape is shown then.
  private func show(_ pack: PointerPack, at point: CGPoint, color: String, scale: Double, opacity: Double) -> Bool {
    let screen = NSScreen.screens.first { NSMouseInRect(point, $0.frame, false) } ?? NSScreen.main
    let next = Drawn(
      pack: pack.id, role: watcher.current(), color: color, scale: scale * watcher.systemSize(), density: Double(screen?.backingScaleFactor ?? 2),
      still: NSWorkspace.shared.accessibilityDisplayShouldReduceMotion)
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    defer { CATransaction.commit() }
    packLayer.opacity = Float(opacity)
    guard next != drawn else { return true }
    if let drawn, (drawn.pack, drawn.color, drawn.scale) != (next.pack, next.color, next.scale) { sprites = [:] }
    guard
      let sprite = sprites[next]
        ?? PointerPacks.sprite(pack, next.role, color: color, scale: next.scale, density: next.density, frame: next.still ? 0 : nil)
    else { return false }
    sprites[next] = sprite
    drawn = next
    // on whole pixels, or it would be blurred
    func whole(_ v: Double) -> Double { (v * next.density).rounded() / next.density }
    let (w, h, x, y) = (sprite.size.width, sprite.size.height, whole(sprite.hotspot.x), whole(sprite.hotspot.y))
    resize(2 * max(x, w - x, y, h - y).rounded(.up))
    packLayer.isHidden = false
    packLayer.contentsScale = next.density
    // the hotspot, measured from the top left, goes to the middle of the window
    packLayer.frame = CGRect(x: side / 2 - x, y: side / 2 - (h - y), width: w, height: h)
    packLayer.contents = sprite.images[0]
    packLayer.removeAnimation(forKey: "frames")
    if sprite.images.count > 1 && sprite.duration > 0 {
      let frames = CAKeyframeAnimation(keyPath: "contents")
      frames.values = sprite.images
      frames.calculationMode = .discrete
      frames.keyTimes = (0...sprite.images.count).map { NSNumber(value: Double($0) / Double(sprite.images.count)) }
      frames.duration = sprite.duration * Double(sprite.images.count)
      frames.repeatCount = .infinity
      packLayer.add(frames, forKey: "frames")
    }
    return true
  }

  private func resize(_ wanted: CGFloat) {
    guard side != wanted else { return }
    side = wanted
    panel.setContentSize(NSSize(width: side, height: side))
    pointerView.needsDisplay = true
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
  private var pointerOpacity: CGFloat = 1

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
