import AppKit
import JavaScriptCore

/// The effect engine, Resources/trails.js, the same one the studio's stage runs. It moves everything
/// and answers with a flat list of drawing orders, which `replay` plays with Core Graphics.
@MainActor
private final class TrailEngine {
  private let context: JSContext
  private let engine: JSValue
  private let stepFunction: JSValue
  private let orders: JSValue
  private let box: JSValue

  init?() {
    guard let url = Bundle.main.url(forResource: "trails", withExtension: "js"),
      let source = try? String(contentsOf: url, encoding: .utf8),
      let context = JSContext()
    else { return nil }
    context.evaluateScript(source)
    guard let engine = context.evaluateScript("CatTrails.create()"), engine.isObject,
      let step = engine.forProperty("step"), let orders = engine.forProperty("buf"),
      let box = engine.forProperty("box")
    else { return nil }
    self.context = context
    self.engine = engine
    self.stepFunction = step
    self.orders = orders
    self.box = box
  }

  struct Frame {
    var orders: [Float] = []
    var bounds: CGRect = .null
  }

  func step(at p: CGPoint, dt: Double, options: [String: Any], hit: CGPoint?) -> Frame {
    let paw: Any = hit.map { [Double($0.x), Double($0.y)] } ?? NSNull()
    let count = Int(
      stepFunction.call(withArguments: [Double(p.x), Double(p.y), dt, options, paw])?.toInt32() ?? 0)
    guard count > 0,
      let bytes = JSObjectGetTypedArrayBytesPtr(context.jsGlobalContextRef, orders.jsValueRef, nil),
      let b = box.toArray() as? [Double], b.count == 4, b[2] >= b[0]
    else { return Frame() }
    let floats = bytes.assumingMemoryBound(to: Float.self)
    return Frame(
      orders: Array(UnsafeBufferPointer(start: floats, count: count)),
      bounds: CGRect(x: b[0], y: b[1], width: b[2] - b[0], height: b[3] - b[1]))
  }

  func clear() { engine.invokeMethod("clear", withArguments: []) }
}

/// Full-screen click-through panel right behind the companion, where its paws leave their mark.
@MainActor
final class PowerTrailOverlayController {
  private var panel: NSPanel?
  private(set) var canvasView: PowerTrailCanvasView?
  private lazy var engine = TrailEngine()
  private var lastTime: Double?
  private(set) var orderCount = 0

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
    guard style.power != .none, masterAlpha > 0.02, let engine else {
      hide()
      return
    }
    ensurePanel(containing: catRearPoint)
    guard let view = canvasView, let win = panel else { return }

    let elapsed = lastTime.map { time - $0 } ?? dt
    lastTime = time
    // The engine's y runs down, the screen's runs up.
    let frame = engine.step(
      at: CGPoint(x: catRearPoint.x, y: -catRearPoint.y),
      dt: min(0.05, max(0.001, elapsed)),
      options: [
        "power": style.power.rawValue,
        "color": style.powerColor,
        "size": Double(catScale),
        "width": max(0.4, min(2.0, style.powerScale)),
        "length": max(0.35, min(2.2, style.powerLength)),
        "density": max(0.2, min(3.0, style.powerDensity)),
        "opacity": 1.0,  // the whole picture is faded below: solid pieces are far quicker to draw
      ],
      hit: clicked ? CGPoint(x: pawPoint.x, y: -pawPoint.y) : nil)
    orderCount = frame.orders.count
    view.alphaValue = max(0.08, min(1.0, style.powerOpacity)) * masterAlpha
    view.show(frame.orders, bounds: frame.bounds, origin: win.frame.origin)
  }

  func hide() {
    guard lastTime != nil else { return }
    lastTime = nil
    orderCount = 0
    engine?.clear()
    canvasView?.show([], bounds: .null, origin: .zero)
    panel?.orderOut(nil)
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
        canvasView?.needsDisplay = true
      }
      if !p.isVisible {
        p.orderFrontRegardless()
      }
    }
  }
}

final class PowerTrailCanvasView: NSView {
  private var orders: [Float] = []
  private var origin: CGPoint = .zero
  private var shown: CGRect = .null

  /// Only the part of the screen that has, or had, something on it is drawn again.
  func show(_ orders: [Float], bounds area: CGRect, origin: CGPoint) {
    guard !orders.isEmpty || !shown.isNull else { return }
    self.orders = orders
    self.origin = origin
    let next =
      orders.isEmpty || area.isNull
      ? CGRect.null
      : CGRect(
        x: area.minX - origin.x, y: -area.maxY - origin.y, width: area.width, height: area.height
      ).insetBy(dx: -24, dy: -24).integral
    let dirty = shown.union(next)
    shown = next
    if !dirty.isNull { setNeedsDisplay(dirty) }
  }

  override func draw(_ dirtyRect: NSRect) {
    guard let c = NSGraphicsContext.current?.cgContext else { return }
    c.clear(dirtyRect)
    guard !orders.isEmpty else { return }
    c.saveGState()
    c.clip(to: dirtyRect)
    c.translateBy(x: -origin.x, y: -origin.y)
    c.scaleBy(x: 1, y: -1)
    Self.replay(orders, in: c)
    c.restoreGState()
  }

  /// The orders and their sizes are those of OP and ARGS in trails.js.
  static func replay(_ b: [Float], in c: CGContext) {
    c.setLineJoin(.round)
    c.setLineCap(.round)
    c.setFlatness(0.6)
    let sizes = [0, 2, 2, 6, 0, 4, 5, 8]
    var i = 0
    func f(_ k: Int) -> CGFloat { CGFloat(b[i + k]) }
    func color(_ k: Int, _ a: CGFloat) -> CGColor {
      CGColor(srgbRed: f(k), green: f(k + 1), blue: f(k + 2), alpha: a)
    }
    var pieces: [CGPath] = []
    var piece = CGMutablePath()
    while i < b.count {
      let order = Int(b[i])
      i += 1
      guard sizes.indices.contains(order), order > 0, i + sizes[order] <= b.count else { return }
      switch order {
      case 1:
        if !piece.isEmpty { pieces.append(piece) }
        piece = CGMutablePath()
        piece.move(to: CGPoint(x: f(0), y: f(1)))
      case 2: piece.addLine(to: CGPoint(x: f(0), y: f(1)))
      case 3:
        piece.addCurve(
          to: CGPoint(x: f(4), y: f(5)), control1: CGPoint(x: f(0), y: f(1)),
          control2: CGPoint(x: f(2), y: f(3)))
      case 4: piece.closeSubpath()
      default:
        if !piece.isEmpty { pieces.append(piece) }
        piece = CGMutablePath()
        if order == 6 {
          c.setStrokeColor(color(0, f(3)))
          c.setLineWidth(f(4))
          for p in pieces { c.addPath(p) }
          c.strokePath()
        } else {
          // Order 7 is a line around the whole shape: stroked first, so that only its outer half shows.
          // Piece by piece, because Core Graphics is slow at joining the strokes of many pieces.
          if order == 7 {
            c.setStrokeColor(color(0, f(7)))
            c.setLineWidth(f(3))
            for p in pieces {
              c.addPath(p)
              c.strokePath()
            }
          }
          c.setFillColor(order == 7 ? color(4, f(7)) : color(0, f(3)))
          if f(order == 7 ? 7 : 3) > 0.999 {
            // Solid: overlapping pieces look the same one by one, and Core Graphics is slow at joining them.
            for p in pieces {
              c.addPath(p)
              c.fillPath()
            }
          } else {
            for p in pieces { c.addPath(p) }
            c.fillPath()
          }
        }
        pieces.removeAll(keepingCapacity: true)
      }
      i += sizes[order]
    }
  }
}
