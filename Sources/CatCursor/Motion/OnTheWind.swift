import AppKit
import QuartzCore

/// What an animal does to something that flies or lies about, as its page tells it. Screen axes, y upwards.
enum WindTouch: Equatable {
  case none
  /// A leaf is hit: which one, how fast along the floor and how fast up.
  case bat(Int, CGVector, Double)
  /// The butterfly has been pounced at: away with it, this way.
  case scare(CGVector)
  /// Somebody plays with the butterfly: it keeps to this spot over the floor, at this height.
  case tease(CGPoint, Double)
  /// It has a toy in its mouth, over this spot; it lets go of it, this fast along the floor and up; buries it there; digs it up.
  case carry(Int, CGPoint)
  case drop(CGVector, Double)
  case bury(Int, CGPoint)
  case digUp(Int)
  /// It has knocked a cone over.
  case topple(Int, CGVector)
  /// So many leaves fly up from there.
  case burst(Int, CGPoint)
  /// It uses, or no longer uses, one of `CatFurniture.moving`.
  case use(Int, Bool)
}

/// A butterfly on the wing. It has a spot on the floor below it and a height above that, as everything here that leaves the floor.
struct ButterflyFlight {
  enum Mode: Equatable { case fly, land, sit, flee }

  private(set) var spot: CGPoint
  private(set) var height: Double
  private(set) var mode = Mode.fly
  /// 0 with its wings shut, 1 wide open; and how far it leans.
  private(set) var flap = 1.0
  private(set) var lean = 0.0
  private var velocity = CGVector.zero
  private var goal: CGPoint
  private var left = 6.0  // seconds until it thinks of something else
  private var clock = 0.0
  private var wish: (spot: CGPoint, height: Double, age: Double)?

  var isSitting: Bool { mode == .sit }
  /// Where it is seen.
  var middle: CGPoint { CGPoint(x: spot.x, y: spot.y + height) }

  init(at spot: CGPoint, height: Double) {
    self.spot = spot
    self.height = height
    goal = spot
    left = 0
  }

  /// Along the edge of the Dock, and up and down above it.
  mutating func keep(to line: CGFloat) {
    spot.y = line
    goal.y = line
    velocity.dy = 0
  }

  mutating func hear(_ touch: WindTouch, ground: CGRect, scale: Double) {
    switch touch {
    case .tease(let p, let h):
      if mode != .flee {
        wish = (p, h, 0)
        mode = .fly
      }
    case .scare(let v): flee(along: v, ground: ground, scale: scale)
    default: break
    }
  }

  private mutating func flee(along v: CGVector, ground: CGRect, scale: Double) {
    let l = max(1, hypot(v.dx, v.dy)), far = Double.random(in: 320...620)
    let turn = Double.random(in: -0.7...0.7), a = l > 1 ? atan2(v.dy, v.dx) + turn : Double.random(in: 0...(2 * .pi))
    var p = CGPoint(x: spot.x + cos(a) * far, y: spot.y + sin(a) * far * 0.5)
    let field = Self.field(ground, scale)
    if !field.contains(p) { p = CGPoint(x: field.midX * 2 - spot.x, y: field.midY * 2 - spot.y) }  // no way out there: over their heads
    goal = Self.clamp(p, field)
    mode = .flee
    left = 2.2
    wish = nil
  }

  /// `threats`: spots on the floor from which something could get at it.
  mutating func step(dt: Double, ground: CGRect, scale: Double, threats: [CGPoint]) {
    clock += dt
    left -= dt
    let field = Self.field(ground, scale)
    let ease = { (s: Double) in 1 - exp(-dt / s) }
    if let w = wish {
      wish?.age += dt
      if w.age > 0.3 {
        wish = nil
        left = 0
        mode = .fly
      } else {
        let was = spot.x
        spot.x += (w.spot.x - spot.x) * ease(0.15)
        spot.y += (w.spot.y - spot.y) * ease(0.15)
        height += (w.height - height) * ease(0.15)
        velocity = .zero
        beat(dt, sideways: (spot.x - was) / max(dt, 0.001), scale: scale)
        return
      }
    }
    if mode == .sit || mode == .land,
      threats.contains(where: { hypot($0.x - spot.x, ($0.y - spot.y) / 0.3746) < 66 * scale })
    {
      let t = threats.min { hypot($0.x - spot.x, $0.y - spot.y) < hypot($1.x - spot.x, $1.y - spot.y) }!
      flee(along: CGVector(dx: spot.x - t.x, dy: spot.y - t.y), ground: ground, scale: scale)
    }
    let near = hypot(goal.x - spot.x, goal.y - spot.y) < 26
    switch mode {
    case .sit:
      height += (5 * scale - height) * ease(0.1)
      flap = 0.55 + 0.45 * sin(clock * 2.1)
      lean += (0.12 - lean) * ease(0.3)
      if left <= 0 {
        mode = .fly
        roam(field)
      }
      return
    case .land:
      if height < 8 * scale {
        mode = .sit
        velocity = .zero
        left = Double.random(in: 9...22)
        return
      }
      if left <= 0 { mode = .fly }
    case .fly, .flee:
      if near || left <= 0 {
        // it comes down where nobody is about
        let quiet = !threats.contains { hypot($0.x - spot.x, ($0.y - spot.y) / 0.3746) < 170 * scale }
        if mode == .fly && quiet && near && Double.random(in: 0...1) < 0.5 {
          mode = .land
          left = 5
          goal = spot
        } else {
          mode = .fly
          roam(field)
        }
      }
    }
    // along its way, but never straight
    let dx = goal.x - spot.x, dy = (goal.y - spot.y) / 0.5, d = max(1, hypot(dx, dy))
    let speed = (mode == .flee ? 330 : mode == .land ? 14 : 105) * (0.55 + 0.45 * scale) * min(1, d / 60 + (mode == .land ? 0 : 0.3))
    let sway = (mode == .land ? 10 : 62) * sin(clock * 1.9) + 26 * sin(clock * 4.7)
    let want = CGVector(dx: dx / d * speed - dy / d * sway, dy: (dy / d * speed + dx / d * sway) * 0.5)
    velocity.dx += (want.dx - velocity.dx) * ease(0.24)
    velocity.dy += (want.dy - velocity.dy) * ease(0.24)
    spot.x += velocity.dx * dt
    spot.y += velocity.dy * dt
    spot = Self.clamp(spot, field)
    let bob = 7 * sin(clock * 4.3) + 4 * sin(clock * 9.7 + 1)
    let high = mode == .land ? 0 : mode == .flee ? 185 : 100 + 34 * sin(clock * 0.41)
    let aim = min(high * scale, ground.maxY - spot.y - 24 * scale) + (mode == .land ? 0 : bob * scale)
    height = max(0, height + (aim - height) * ease(mode == .land ? 0.8 : 0.3))
    beat(dt, sideways: velocity.dx, scale: scale)
  }

  private mutating func beat(_ dt: Double, sideways v: Double, scale: Double) {
    flap = 0.5 + 0.5 * sin(clock * 33)
    lean += (max(-0.5, min(0.5, v / scale * 0.004)) - lean) * (1 - exp(-dt / 0.12))
  }

  private mutating func roam(_ field: CGRect) {
    left = Double.random(in: 7...14)
    for _ in 0..<8 {
      goal = CGPoint(
        x: .random(in: field.minX...max(field.minX + 1, field.maxX)), y: .random(in: field.minY...max(field.minY + 1, field.maxY)))
      if hypot(goal.x - spot.x, goal.y - spot.y) > 220 { return }
    }
  }

  static func field(_ ground: CGRect, _ scale: Double) -> CGRect {
    let side = min(70 * scale, ground.width / 3), top = min(150 * scale, ground.height / 2), foot = min(30 * scale, ground.height / 4)
    return CGRect(x: ground.minX + side, y: ground.minY + foot, width: ground.width - 2 * side, height: ground.height - top - foot)
  }

  static func clamp(_ p: CGPoint, _ r: CGRect) -> CGPoint { CGPoint(x: min(max(p.x, r.minX), r.maxX), y: min(max(p.y, r.minY), r.maxY)) }
}

/// The second butterfly: round and round the first one, now close, now wide, and never far. It sits down beside it.
struct ButterflyMate {
  private(set) var spot: CGPoint
  private(set) var height: Double
  private(set) var flap = 1.0
  private(set) var lean = 0.0
  private var angle = Double.random(in: 0...(2 * .pi))
  private var clock = Double.random(in: 0...9)

  var middle: CGPoint { CGPoint(x: spot.x, y: spot.y + height) }

  init(by other: ButterflyFlight, scale: Double) {
    spot = CGPoint(x: other.spot.x + 40 * scale, y: other.spot.y)
    height = other.height
  }

  mutating func step(dt: Double, by other: ButterflyFlight, ground: CGRect, scale: Double, line: CGFloat?) {
    clock += dt
    let sits = other.isSitting, was = spot.x
    angle += dt * (2.5 + 1.3 * sin(clock * 0.7))
    let wide = (34 + 16 * sin(clock * 0.9)) * scale
    var goal = CGPoint(x: other.spot.x + cos(angle) * wide, y: other.spot.y + sin(angle) * wide * 0.3746)
    var high = other.height + (15 * sin(angle * 1.37 + 1) + 5 * sin(clock * 7)) * scale
    if sits {
      goal = CGPoint(x: other.spot.x + (spot.x < other.spot.x ? -25 : 25) * scale, y: other.spot.y + 2 * scale)
      high = 5 * scale
    }
    let near = 1 - exp(-dt / (sits ? 0.55 : 0.22))
    spot.x += (goal.x - spot.x) * near
    spot.y = line ?? spot.y + (goal.y - spot.y) * near
    let field = ButterflyFlight.field(ground, scale).insetBy(dx: -40 * scale, dy: -12 * scale)
    spot = CGPoint(x: min(max(spot.x, field.minX), field.maxX), y: line ?? min(max(spot.y, field.minY), field.maxY))
    height = max(0, height + (min(high, ground.maxY - spot.y - 20 * scale) - height) * near)
    let down = sits && height < 9 * scale
    flap = down ? 0.55 + 0.45 * sin(clock * 2.6) : 0.5 + 0.5 * sin(clock * 30)
    let tilt = down ? -0.12 : max(-0.5, min(0.5, (spot.x - was) / max(dt, 0.001) / scale * 0.004))
    lean += (tilt - lean) * (1 - exp(-dt / 0.12))
  }
}

/// A leaf out of the heap: it flies up, drifts down, lies about, flies up again when a paw hits it, and is gone after a while.
struct DriftingLeaf: Identifiable {
  let id: Int
  let kind: Int
  private(set) var spot: CGPoint
  private(set) var height: Double
  private(set) var turn = Double.random(in: 0...(2 * .pi))
  /// How much of its face is seen: it tumbles as it falls.
  private(set) var face = 1.0
  private(set) var alpha = 0.0
  private var climb = -60.0
  private var velocity = CGVector.zero
  private var phase = Double.random(in: 0...6)
  private var tumble = 0.0
  private var life = Double.random(in: 7...11)
  /// How long it has been there: a hit keeps it a little longer, but not for ever.
  private var age = 0.0
  static let oldest = 14.0

  init(id: Int, kind: Int, spot: CGPoint, height: Double) {
    self.id = id
    self.kind = kind
    self.spot = spot
    self.height = height
  }

  /// It comes down on the edge of the Dock, not in front of or behind it.
  mutating func keep(to line: CGFloat) {
    spot.y = line
    velocity.dy = 0
  }

  var isLying: Bool { height <= 0 && velocity == .zero }
  var isGone: Bool { life <= 0 && alpha <= 0 }
  /// Nobody goes after one that is about to vanish.
  var isThere: Bool { life > 0 && alpha > 0.5 }
  var middle: CGPoint { CGPoint(x: spot.x, y: spot.y + height) }

  mutating func bat(_ v: CGVector, up: Double) {
    velocity = v
    climb = up
    if up > 0 { height = max(height, 0.5) }
    tumble = 9
    life = max(life, min(3, Self.oldest - age))
  }

  mutating func step(dt: Double, ground: CGRect, scale: Double) {
    life -= dt
    age += dt
    alpha = life > 0 ? min(1, alpha + dt * 9) : max(0, alpha - dt * 0.6)
    if isLying { return }
    phase += dt
    if height > 0 {
      climb += (-72 * (0.6 + 0.4 * scale) - climb) * (1 - exp(-dt / 0.3))
      height += climb * dt
      let slow = exp(-dt / 0.7)
      velocity.dx *= slow
      velocity.dy *= slow
      let sway = climb < 0 ? sin(phase * 2.3) * 46 * scale : 0
      spot.x += (velocity.dx + sway) * dt
      spot.y += velocity.dy * dt
      tumble += (2.2 - tumble) * (1 - exp(-dt / 0.6))
      turn += (0.5 * cos(phase * 2.3) + 0.22 * tumble) * dt
      face = 0.35 + 0.65 * abs(cos(phase * tumble * 0.55))
      if height <= 0 {
        height = 0
        climb = 0
      }
    } else {
      let slow = exp(-dt * 6)
      velocity.dx *= slow
      velocity.dy *= slow
      spot.x += velocity.dx * dt
      spot.y += velocity.dy * dt
      turn += velocity.dx * 0.01 * dt
      face += (0.62 - face) * (1 - exp(-dt / 0.12))  // flat on the floor, seen at a slant
      if hypot(velocity.dx, velocity.dy) < 3 && abs(face - 0.62) < 0.01 { velocity = .zero } else if velocity == .zero { velocity.dx = 0.01 }
    }
    let field = ground.insetBy(dx: min(20, ground.width / 4), dy: min(14, ground.height / 4))
    if spot.x < field.minX || spot.x > field.maxX { velocity.dx *= -0.5 }
    spot = ButterflyFlight.clamp(spot, field)
  }
}

/// One small window with a picture in it that is moved, turned and faded without being drawn again. Clicks go through it.
@MainActor
final class WindPane {
  let panel: NSPanel
  private let picture = CALayer()
  private var side: CGFloat = 0

  init() {
    panel = NSPanel(
      contentRect: NSRect(x: 0, y: 0, width: 48, height: 48), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered,
      defer: false)
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.hasShadow = false
    panel.ignoresMouseEvents = true
    panel.hidesOnDeactivate = false
    panel.isReleasedWhenClosed = false
    panel.level = .statusBar
    panel.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
    panel.animationBehavior = .none
    let view = NSView(frame: NSRect(x: 0, y: 0, width: 48, height: 48))
    view.wantsLayer = true
    view.layer?.addSublayer(picture)
    panel.contentView = view
  }

  /// A row of `count` square pictures, `side` points each, as `renderLeaf` and `renderWings` make them.
  func use(_ image: CGImage, side: CGFloat, count: Int) {
    self.side = side
    quietly {
      panel.setContentSize(NSSize(width: side, height: side))
      picture.contents = image
      picture.bounds = CGRect(x: 0, y: 0, width: side, height: side)
      picture.position = CGPoint(x: side / 2, y: side / 2)
      picture.contentsRect = CGRect(x: 0, y: 0, width: 1 / CGFloat(count), height: 1)
    }
  }

  func place(at p: CGPoint, frame: Int = 0, of count: Int = 1, turn: Double, narrow: Double = 1, alpha: Double = 1) {
    quietly {
      picture.contentsRect = CGRect(x: CGFloat(frame) / CGFloat(count), y: 0, width: 1 / CGFloat(count), height: 1)
      // the page turns clockwise, a layer the other way round
      picture.setAffineTransform(CGAffineTransform(scaleX: 1, y: narrow).rotated(by: -turn))
      picture.opacity = Float(alpha)
    }
    panel.setFrameOrigin(NSPoint(x: p.x - side / 2, y: p.y - side / 2))
    if !panel.isVisible { panel.orderFrontRegardless() }
  }

  func hide() { if panel.isVisible { panel.orderOut(nil) } }

  private func quietly(_ body: () -> Void) {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    body()
    CATransaction.commit()
  }

  /// [png, side, how many] of the page.
  static func read(_ raw: Any?) -> (image: CGImage, side: CGFloat, count: Int)? {
    guard let a = raw as? [Any], a.count >= 2, let url = a[0] as? String, let comma = url.firstIndex(of: ","),
      let data = Data(base64Encoded: String(url[url.index(after: comma)...])), let bitmap = NSBitmapImageRep(data: data),
      let image = bitmap.cgImage, let side = (a[1] as? NSNumber)?.doubleValue, side > 0
    else { return nil }
    return (image, CGFloat(side), a.count > 2 ? max(1, (a[2] as? NSNumber)?.intValue ?? 1) : 1)
  }
}

/// The two butterflies, while they are wanted, and the leaves that fly out of the heap: they need no care, and nobody can take hold of them.
@MainActor
final class WindController {
  typealias Render = (_ script: String, _ done: @escaping @MainActor (Any?) -> Void) -> Void
  static let kinds = [1, 3, 5, 6, 1, 3, 5, 4], hues = 3, most = 12

  private(set) var butterfly: ButterflyFlight?
  /// The animals only care for the first of the two.
  private(set) var mate: ButterflyMate?
  private(set) var leaves: [DriftingLeaf] = []
  private let wings = WindPane(), mateWings = WindPane()
  private var panes: [Int: WindPane] = [:]
  private var spare: [WindPane] = []
  private var art: [String: (image: CGImage, side: CGFloat, count: Int)] = [:]
  private var asked: Set<String> = []
  private var hue = Int.random(in: 0..<WindController.hues)
  private var scale = 0.0
  private var number = 0
  private var last = 0.0, shine = 1.0
  /// They stay above the edge of the Dock.
  var shelf = false
  /// Asks the page for a drawing.
  var render: Render?

  /// Everything that is to be seen, with how far up the screen it belongs.
  var windows: [(y: Double, window: NSPanel)] {
    var all = leaves.compactMap { leaf in panes[leaf.id].flatMap { $0.panel.isVisible ? (y: Double(leaf.spot.y) + 6, window: $0.panel) : nil } }
    if let b = butterfly, wings.panel.isVisible { all.append((y: Double(b.spot.y) - 2, window: wings.panel)) }
    if let m = mate, mateWings.panel.isVisible { all.append((y: Double(m.spot.y) - 2, window: mateWings.panel)) }
    return all
  }

  /// What the pages have to know of them.
  var words: String {
    var s = ""
    if let b = butterfly {
      let p = PageSpace.point(b.spot)
      s += ",fly:[\(p.x),\(p.y),\(b.height),\(b.isSitting)]"
    }
    let there = leaves.filter(\.isThere)
    if !there.isEmpty {
      s += ",leaves:[" + there.map { l in
        let p = PageSpace.point(l.spot)
        return "[\(l.id),\(p.x),\(p.y),\(l.height)]"
      }.joined(separator: ",") + "]"
    }
    return s
  }

  func hear(_ touch: WindTouch, ground: (CGPoint) -> CGRect) {
    switch touch {
    case .bat(let id, let v, let up):
      if let i = leaves.firstIndex(where: { $0.id == id }) { leaves[i].bat(v, up: up) }
    case .scare, .tease:
      if let b = butterfly { butterfly?.hear(touch, ground: ground(b.spot), scale: scale) }
    case .burst(let count, let p):
      for _ in 0..<max(0, min(count, Self.most - leaves.count)) {
        number += 1
        var leaf = DriftingLeaf(id: number, kind: Self.kinds.randomElement()!, spot: CGPoint(x: p.x + .random(in: -34...34) * scale, y: p.y - 6 * scale), height: 30 * scale)
        leaf.bat(CGVector(dx: .random(in: -190...190) * scale, dy: .random(in: -70...40) * scale), up: .random(in: 210...460) * scale)
        leaves.append(leaf)
      }
    default: break
    }
  }

  /// One tick. `threats`: where the animals and the pointer are.
  func step(time: Double, scale: Double, butterfly wanted: Bool, leaves flying: Bool, alpha: Double, threats: [CGPoint], ground: (CGPoint) -> CGRect) {
    let dt = min(0.05, max(0, time - last))
    last = time
    if scale != self.scale {  // drawn anew at the new size
      self.scale = scale
      art = [:]
      asked = []
      for pane in panes.values { pane.hide() }
      panes = [:]
      spare = []
      wings.hide()
      mateWings.hide()
    }
    let main = NSScreen.main?.visibleFrame ?? CGRect(x: 0, y: 0, width: 1280, height: 800)
    if wanted {
      if butterfly == nil {  // in from the side
        let field = ButterflyFlight.field(main, scale)
        butterfly = ButterflyFlight(at: CGPoint(x: Bool.random() ? field.minX : field.maxX, y: .random(in: field.minY...field.maxY)), height: 170 * scale)
      }
      if let b = butterfly { butterfly?.step(dt: dt, ground: ground(b.spot), scale: scale, threats: threats) }
      if shelf, let b = butterfly { butterfly?.keep(to: Shelf.line(ground(b.spot), Shelf.toy, scale: scale)) }
      if let b = butterfly, let art = picture("renderWings(\(hue),\(scale))", for: wings) {
        let frame = max(0, min(art.count - 1, Int((b.flap * Double(art.count - 1)).rounded())))
        wings.place(at: b.middle, frame: frame, of: art.count, turn: b.lean, alpha: alpha)
      }
      if let b = butterfly {
        var m = mate ?? ButterflyMate(by: b, scale: scale)
        let here = ground(b.spot)
        m.step(dt: dt, by: b, ground: here, scale: scale, line: shelf ? Shelf.line(here, Shelf.toy, scale: scale) : nil)
        mate = m
        if let art = picture("renderWings(\((hue + 1) % Self.hues),\(scale))", for: mateWings) {
          mateWings.place(at: m.middle, frame: max(0, min(art.count - 1, Int((m.flap * Double(art.count - 1)).rounded()))), of: art.count, turn: m.lean, alpha: alpha)
        }
      }
    } else if butterfly != nil {
      butterfly = nil
      mate = nil
      mateWings.hide()
      hue = Int.random(in: 0..<Self.hues)
      wings.hide()
    }

    if !flying { leaves = [] }
    let same = alpha == shine
    shine = alpha
    for i in leaves.indices {
      let still = leaves[i].isLying && leaves[i].alpha == 1
      leaves[i].step(dt: dt, ground: ground(leaves[i].spot), scale: scale)
      if shelf { leaves[i].keep(to: Shelf.line(ground(leaves[i].spot), Shelf.toy, scale: scale)) }
      let leaf = leaves[i], pane = panes[leaf.id] ?? spare.popLast() ?? WindPane()
      if panes[leaf.id] == nil { panes[leaf.id] = pane }
      guard !(still && same && pane.panel.isVisible && leaf.alpha == 1), picture("renderLeaf(\(leaf.kind),\(scale))", for: pane) != nil else { continue }
      pane.place(at: CGPoint(x: leaf.middle.x, y: leaf.middle.y + 3 * scale), turn: leaf.turn, narrow: leaf.face, alpha: leaf.alpha * alpha)
    }
    leaves.removeAll(where: \.isGone)
    for (id, pane) in panes where !leaves.contains(where: { $0.id == id }) {
      pane.hide()
      panes[id] = nil
      spare.append(pane)
    }
  }

  func hide() {
    wings.hide()
    mateWings.hide()
    for pane in panes.values { pane.hide() }
  }

  /// The drawing, once the page has made it. A window that has just got it is not shown before.
  private func picture(_ script: String, for pane: WindPane) -> (image: CGImage, side: CGFloat, count: Int)? {
    if let ready = art[script] {
      if !pane.panel.isVisible { pane.use(ready.image, side: ready.side, count: ready.count) }
      return ready
    }
    guard !asked.contains(script) else { return nil }
    asked.insert(script)
    render?(script) { [weak self] raw in
      guard let self else { return }
      guard let made = WindPane.read(raw) else {
        NSLog("No drawing: %@", script)
        return
      }
      if self.asked.contains(script) { self.art[script] = made }
    }
    return nil
  }
}
