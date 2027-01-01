import AppKit

/// What a hand can throw and a mouth can carry. Their numbers are those of `TOY` in pastimes.js.
enum LooseToyKind: Int, CaseIterable {
  case ball, bone, disc, pearl, mousie, rope
  var name: String { furniture.rawValue }
  var furniture: CatFurniture { [.ball, .bone, .disc, .pearl, .mousie, .rope][rawValue] }
}

/// A ball, a bone, a flying disc, a rope, a cloth mouse or the dragon's pearl, which never comes down. It has a spot on the floor and a height above that, as everything here that leaves the floor.
/// Screen axes, y upwards. How a disc glides is known to pastimes.js too: a dog has to be where it comes down.
struct LooseToy: Equatable {
  enum Hold: Equatable { case free, hand, mouth(Int), buried }

  let kind: LooseToyKind
  private(set) var spot: CGPoint
  private(set) var height: Double
  private(set) var velocity = CGVector.zero
  private(set) var climb = 0.0
  private(set) var hold = Hold.free
  private(set) var turn = 0.0
  /// How hard it has just hit the floor.
  private(set) var bump = 0.0
  /// 1 as it is drawn, -1 the other way round, and in between while it turns about.
  private(set) var facing = 1.0
  private var age = 0.0, clock = 0.0
  /// The cloth mouse is wound up: how long it still lies there, and the round it is on.
  private var wait = 2.5, round: Round?

  private struct Round: Equatable {
    var from: CGPoint, middle: CGPoint, t = 0.0, laps: Double, way: Double
    static let lap = 4.6
  }

  init(_ kind: LooseToyKind, at spot: CGPoint, height: Double = 0) {
    self.kind = kind
    self.spot = spot
    self.height = height
  }

  var isInTheAir: Bool { height > 0 || climb > 0 }
  var isResting: Bool { hold == .buried || (hold == .free && kind != .pearl && !isInTheAir && velocity == .zero) }
  /// Where it is seen: it lies on the floor, not in it.
  func middle(_ scale: Double) -> CGPoint { CGPoint(x: spot.x, y: spot.y + (hold == .buried ? 4 : height + 8 * scale)) }

  /// Over the edge of the Dock there is no floor but that: whatever is higher up is in the air.
  mutating func settle(on line: CGFloat) {
    if hold != .buried { height = max(0, height + spot.y - line) }
    spot.y = line
    velocity.dy = 0
  }

  /// In the hand, with its middle here. `line`: the edge of the Dock, if it is not to leave that.
  mutating func carry(to p: CGPoint, ground: CGRect, scale: Double, line: CGFloat? = nil) {
    hold = .hand
    velocity = .zero
    climb = 0
    if let line {
      spot = CGPoint(x: p.x, y: line)
      height = max(0, p.y - 8 * scale - line)
      return
    }
    let low = p.y - 8 * scale
    height = min(max(0, low - ground.minY - 14), 46 * scale)
    spot = CGPoint(x: p.x, y: low - height)
  }

  /// The hand opens while it moves this fast, in points a second.
  mutating func letGo(_ v: CGVector, line: CGFloat? = nil) {
    guard hold == .hand else { return }
    hold = .free
    let fast = hypot(v.dx, v.dy), k = min(1, (kind == .disc ? 1200 : 2000) / max(fast, 1))
    guard fast > 60 else { return }
    if line != nil {
      velocity = CGVector(dx: v.dx * k * 0.85, dy: 0)
      climb = v.dy * k * 0.6
      return
    }
    velocity = CGVector(dx: v.dx * k * 0.85, dy: v.dy * k * (v.dy > 0 ? 0.32 : 0.5))
    climb = max(0, v.dy * k) * 0.5 + min(170, fast * 0.16) + (kind == .disc ? 40 : 0)
  }

  /// Somebody has it in its mouth, and says so again with every frame it draws.
  mutating func take(by who: Int, at p: CGPoint, scale: Double) -> Bool {
    guard hold == .free || hold == .mouth(who) else { return false }
    hold = .mouth(who)
    spot = p
    height = 20 * scale
    velocity = .zero
    climb = 0
    age = 0
    return true
  }

  mutating func drop(by who: Int, _ v: CGVector, up: Double) {
    guard hold == .mouth(who) else { return }
    hold = .free
    velocity = v
    climb = up
  }

  mutating func bury(by who: Int, at p: CGPoint) {
    guard hold == .mouth(who) else { return }
    hold = .buried
    spot = p
    height = 0
    turn = 0
  }

  mutating func digUp(scale: Double) {
    guard hold == .buried else { return }
    hold = .free
    height = 1
    climb = 230 * scale
  }

  mutating func step(dt: Double, ground: CGRect, scale: Double, line: CGFloat? = nil) {
    bump = 0
    if case .mouth = hold {
      age += dt
      if age > 0.5 { hold = .free }  // whoever had it is gone
    }
    if let line, hold == .free || hold == .buried, round == nil { settle(on: line) }
    if kind == .mousie {
      scurry(dt: dt, ground: ground, scale: scale, line: line)
      if round != nil { return }
    }
    guard hold == .free, !isResting else { return }
    if kind == .pearl {  // it hangs in the air, bobbing up and down
      clock += dt
      climb += (((64 + 7 * sin(clock * 1.7)) * scale - height) * 11 - climb * 4) * dt
      height = max(4, height + climb * dt)
      let slow = exp(-dt * 0.9)
      velocity = CGVector(dx: velocity.dx * slow, dy: velocity.dy * slow)
      move(dt, in: ground, line: line)
      return
    }
    let air = isInTheAir
    if air {
      if kind == .disc {
        climb += (-80 * (0.6 + 0.4 * scale) - climb) * (1 - exp(-dt / 0.7))
      } else {
        climb -= 1500 * dt
      }
      height += climb * dt
      if height <= 0 {
        height = 0
        bump = -climb
        climb = kind == .ball && climb < -130 ? -0.6 * climb : 0
      }
    }
    let slow = exp(-dt * (air ? (kind == .disc ? 0.85 : 0.35) : kind == .ball ? 1 : 5))
    velocity.dx *= slow
    velocity.dy *= slow
    move(dt, in: ground, line: line)
    switch kind {
    case .pearl: break
    case .ball: turn += velocity.dx * dt / (8.4 * scale)
    case .bone, .rope, .mousie:  // it tumbles, and lies flat in the end: the mouse on its feet
      let half = kind == .mousie ? 2 * Double.pi : .pi
      if air { turn += velocity.dx * dt * 0.016 } else { turn += (((turn / half).rounded() * half) - turn) * (1 - exp(-dt / 0.06)) }
    case .disc: turn = air ? max(-0.32, min(0.32, velocity.dx * 0.0005)) : 0
    }
    if hypot(velocity.dx, velocity.dy) < 4 { velocity = .zero }
  }

  /// On the edge of the Dock only the ends of the field count: its bottom is higher than the line of a small toy, and would lift it again and again.
  private mutating func move(_ dt: Double, in ground: CGRect, line: CGFloat?) {
    spot.x += velocity.dx * dt
    spot.y += velocity.dy * dt
    let field = Self.field(ground)
    if spot.x < field.minX || spot.x > field.maxX { velocity.dx *= -0.6 }
    if spot.y < field.minY || spot.y > field.maxY { velocity.dy *= -0.6 }
    spot = ButterflyFlight.clamp(spot, field)
    if let line { (spot.y, velocity.dy) = (line, 0) }
  }

  /// Once to three times along an eight, unsteadily, and back to where it started. Then it lies still for a while: that is when a cat gets it.
  /// On the edge of the Dock the eight is a flat one.
  private mutating func scurry(dt: Double, ground: CGRect, scale: Double, line: CGFloat?) {
    guard hold == .free, !isInTheAir, round != nil || velocity == .zero else {
      round = nil
      wait = 2.5
      return
    }
    let wide = 128 * scale, deep = (line == nil ? 42 : 7) * scale, field = Self.field(ground)
    guard var r = round else {
      facing = facing < 0 ? -1 : 1
      wait -= dt
      turn = wait < 0.7 ? 0.08 * sin(wait * 55) : 0  // it winds itself up
      if wait <= 0 {
        let room = field.insetBy(dx: min(wide * 1.05, field.width / 2), dy: min(deep * 1.1, field.height / 2))
        round = Round(from: spot, middle: ButterflyFlight.clamp(spot, room), laps: Double(Int.random(in: 1...3)), way: Bool.random() ? 1 : -1)
      }
      return
    }
    r.t += dt
    let long = r.laps * Round.lap, t = min(long, r.t), u = t / Round.lap, a = 2 * Double.pi * u + 0.13 * sin(10 * .pi * u)
    let slide = min(1, t / 1.6) * min(1, (long - t) / 1.6)
    var next = CGPoint(
      x: r.from.x + (r.middle.x - r.from.x) * slide + r.way * wide * slide * sin(a),
      y: (line ?? r.from.y + (r.middle.y - r.from.y) * slide) + (deep * sin(2 * a) + 0.1 * deep * sin(18 * .pi * u)) * slide)
    if line == nil { next = ButterflyFlight.clamp(next, field) } else { next.x = min(field.maxX, max(field.minX, next.x)) }
    velocity = CGVector(dx: (next.x - spot.x) / dt, dy: (next.y - spot.y) / dt)
    spot = next
    if abs(velocity.dx) > 12 * scale { facing += ((velocity.dx > 0 ? -1 : 1) - facing) * (1 - exp(-dt / 0.05)) }
    turn = 0.13 * sin(r.t * 19) + facing * max(-0.4, min(0.4, velocity.dy * 0.003 / scale))
    round = r
    if t >= long {
      round = nil
      velocity = .zero
      turn = 0
      wait = .random(in: 5...11)
    }
  }

  static func field(_ ground: CGRect) -> CGRect {
    CGRect(x: ground.minX + 16, y: ground.minY + 14, width: max(1, ground.width - 32), height: max(1, ground.height - 74))
  }
}

/// A small window with a picture that can be taken hold of. What is transparent lets a click through.
@MainActor
final class ToyPane {
  private(set) var panel = NSPanel.sheet()
  private let view = ToyView(frame: .zero)
  var onGrab: (() -> Void)?
  var onDismiss: (() -> Void)?
  private(set) var side: CGFloat = 0

  /// No click ever lands on it.
  var through = false { didSet { if through != oldValue { panel = panel.renewed(through: through) } } }

  init() {
    panel.contentView = view
    view.onGrab = { [weak self] in self?.onGrab?() }
    view.onDismiss = { [weak self] in self?.onDismiss?() }
  }

  func use(_ image: CGImage, side: CGFloat) {
    if view.image !== image {
      view.image = image
      view.needsDisplay = true
    }
    guard side != self.side else { return }
    self.side = side
    panel.setContentSize(NSSize(width: side, height: side))
  }

  /// `turn`: clockwise, round the middle of the picture.
  func place(at p: CGPoint, turn: Double = 0, facing: Double = 1) {
    if abs(view.turn - turn) > 0.004 || abs(view.facing - facing) > 0.01 {
      view.turn = turn
      view.facing = facing
      view.needsDisplay = true
    }
    let corner = NSPoint(x: p.x - side / 2, y: p.y - side / 2)
    if corner != panel.frame.origin { panel.setFrameOrigin(corner) }
    if !panel.isVisible { panel.orderFrontRegardless() }
  }

  func hide() { if panel.isVisible { panel.orderOut(nil) } }
}

private final class ToyView: NSView {
  var image: CGImage?
  var turn = 0.0, facing = 1.0
  var onGrab: (() -> Void)?
  var onDismiss: (() -> Void)?

  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
  override func mouseDown(with event: NSEvent) {
    if event.modifierFlags.contains(.control) { onDismiss?() } else { onGrab?() }
  }
  override func rightMouseDown(with event: NSEvent) { onDismiss?() }
  override func draw(_ dirtyRect: NSRect) {
    guard let image, let c = NSGraphicsContext.current?.cgContext else { return }
    c.interpolationQuality = .high
    c.translateBy(x: bounds.midX, y: bounds.midY)
    c.rotate(by: -turn)
    if facing != 1 { c.scaleBy(x: abs(facing) < 0.2 ? 0.2 : facing, y: 1) }
    c.draw(image, in: CGRect(x: -bounds.midX, y: -bounds.midY, width: bounds.width, height: bounds.height))
  }
}

/// Four traffic cones in a row to weave through. One that is hit falls over, and stands up again after a while.
struct ConeRow: Equatable {
  struct Cone: Equatable {
    /// How far it has slid from its place, and how far over it lies: 0 upright, 1 on its side.
    var slid = CGVector.zero
    var tilt = 0.0
    var down = 0.0
    var way = 1.0
    fileprivate var velocity = CGVector.zero
    fileprivate var tip = 0.0
    var isResting: Bool { down <= 0 && tilt == 0 && slid == .zero }
    /// Clockwise, and where the middle of its picture is if it belongs at `p`.
    var turn: Double { 1.74 * way * tilt }
    func middle(from p: CGPoint, scale: Double) -> CGPoint {
      CGPoint(x: p.x + slid.dx + 12 * way * tilt * scale, y: p.y + slid.dy + (20 - 8 * tilt) * scale)
    }
  }
  static let count = 4, gap = 150.0
  private(set) var cones = [Cone](repeating: Cone(), count: ConeRow.count)
  var isResting: Bool { cones.allSatisfy(\.isResting) }

  /// Where a cone of a row with this middle belongs.
  static func place(_ i: Int, of middle: CGPoint, scale: Double) -> CGPoint {
    CGPoint(x: middle.x + (Double(i) - Double(count - 1) / 2) * gap * scale, y: middle.y)
  }

  mutating func topple(_ i: Int, _ v: CGVector) {
    guard cones.indices.contains(i), cones[i].down <= 0 else { return }
    cones[i].down = 18
    cones[i].way = v.dx < 0 ? -1 : 1
    cones[i].velocity = v
    cones[i].tip = 2
  }

  mutating func standUp() { cones = cones.map { _ in Cone() } }

  mutating func step(dt: Double) {
    for i in cones.indices where !cones[i].isResting {
      var c = cones[i]
      c.down -= dt
      if c.down > 0 {
        c.tip += 34 * dt  // faster and faster, and a little jump when it hits the floor
        c.tilt += c.tip * dt
        if c.tilt >= 1 {
          c.tilt = 1
          c.tip = c.tip > 3 ? -0.3 * c.tip : 0
        }
        let slow = exp(-dt * 4.5)
        c.velocity = CGVector(dx: c.velocity.dx * slow, dy: c.velocity.dy * slow)
        c.slid.dx += c.velocity.dx * dt
        c.slid.dy += c.velocity.dy * dt
      } else {
        let k = 1 - exp(-dt / 0.13)
        c.tilt -= c.tilt * k
        c.slid.dx -= c.slid.dx * k
        c.slid.dy -= c.slid.dy * k
        if c.tilt < 0.01 && hypot(c.slid.dx, c.slid.dy) < 0.6 { c = Cone() }
      }
      cones[i] = c
    }
  }
}

/// The toys that lie about and the cones, while they are wanted.
@MainActor
final class LooseToysController {
  private typealias Art = (image: CGImage, side: CGFloat, count: Int)
  private(set) var toys: [LooseToyKind: LooseToy] = [:]
  private(set) var row = ConeRow()
  /// The middle of the row, on the screen, while there is one.
  private(set) var rowAt: CGPoint?

  private var panes: [LooseToyKind: (pane: ToyPane, shade: WindPane)] = [:]
  private var conePanes: [ToyPane] = []
  private var art: [String: Art] = [:]
  private var asked: Set<String> = []
  private var look = ""
  private var scale = 1.0, accent = "", last = 0.0
  private var held: LooseToyKind?, grip = CGVector.zero, trace: [(t: Double, p: CGPoint)] = []
  private var rowGrip: CGVector?, home: CGPoint?, shelfHome: CGPoint?
  private let defaults: UserDefaults
  private let key = "cat.cones.place", shelfKey = "cat.cones.shelf"

  var render: WindController.Render?
  private var alpha = 1.0
  /// They stay on the edge of the Dock.
  var shelf = false
  /// Nobody can take hold of them.
  var through = false {
    didSet {
      guard through != oldValue else { return }
      for (pane, _) in panes.values { pane.through = through }
      for pane in conePanes { pane.through = through }
      if through {
        held = nil
        rowGrip = nil
      }
    }
  }
  var onDismiss: ((CatFurniture) -> Void)?
  var onThrow: (() -> Void)?

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
    home = defaults.place(key)
    shelfHome = defaults.place(shelfKey)
  }

  /// Everything that is to be seen, with how far up the screen it belongs. What is in the hand is in front of all that anyway.
  var windows: [(y: Double, window: NSPanel)] {
    var all: [(y: Double, window: NSPanel)] = []
    for (kind, toy) in toys {
      guard let (pane, shade) = panes[kind] else { continue }
      if shade.panel.isVisible { all.append((Double(toy.spot.y) + 1, shade.panel)) }
      if pane.panel.isVisible && pane.panel.level == .statusBar { all.append((Double(toy.spot.y), pane.panel)) }
    }
    if let rowAt {
      for (i, pane) in conePanes.enumerated() where pane.panel.isVisible { all.append((Double(rowAt.y) + row.cones[i].slid.dy, pane.panel)) }
    }
    return all
  }

  /// What the pages have to know of them.
  var words: String {
    var s = ",tint:'#\(accent)'"
    if !toys.isEmpty {
      s += ",toys:[" + LooseToyKind.allCases.compactMap { toys[$0] }.map { q in
        let p = PageSpace.point(q.spot), (state, by): (Int, Int) = switch q.hold {
          case .free: (0, -1)
          case .hand: (1, -1)
          case .mouth(let who): (2, who)
          case .buried: (3, -1)
        }
        return "['\(q.kind.name)',\(p.x),\(p.y),\(q.height),\(q.velocity.dx),\(-q.velocity.dy),\(q.climb),\(state),\(by)]"
      }.joined(separator: ",") + "]"
    }
    if let rowAt, rowGrip == nil {
      s += ",cones:[" + row.cones.indices.map { i in
        let p = PageSpace.point(ConeRow.place(i, of: rowAt, scale: scale))
        return "[\(p.x),\(p.y),\(row.cones[i].isResting ? 0 : 1)]"
      }.joined(separator: ",") + "]"
    }
    return s
  }

  /// See `cover` of the furniture.
  var cover: String {
    var s = ""
    for (kind, toy) in toys {
      guard let pane = panes[kind]?.pane, pane.panel.isVisible else { continue }
      let q = PageSpace.point(toy.middle(scale))
      let front = held == kind ? 1e9 : Double(PageSpace.point(toy.spot).y)
      s += "['*\(toy.hold == .buried ? "mound" : kind.name)',\(q.x),\(q.y),\(front),\(toy.turn),\(toy.facing)],"
    }
    if let rowAt {
      for (i, pane) in conePanes.enumerated() where pane.panel.isVisible {
        let c = row.cones[i], q = PageSpace.point(c.middle(from: ConeRow.place(i, of: rowAt, scale: scale), scale: scale))
        s += "['*cone',\(q.x),\(q.y),\(PageSpace.point(CGPoint(x: 0, y: rowAt.y + c.slid.dy)).y),\(c.turn)],"
      }
    }
    return s
  }

  /// What the animal with this number has just done.
  func hear(_ touch: WindTouch, from who: Int) {
    func toy(_ i: Int, _ change: (inout LooseToy) -> Void) {
      guard let kind = LooseToyKind(rawValue: i), var q = toys[kind] else { return }
      change(&q)
      toys[kind] = q
    }
    switch touch {
    case .carry(let i, let p): toy(i) { _ = $0.take(by: who, at: p, scale: scale) }
    case .drop(let v, let up): for kind in LooseToyKind.allCases { toys[kind]?.drop(by: who, v, up: up) }
    case .bury(let i, let p): toy(i) { $0.bury(by: who, at: p) }
    case .digUp(let i): toy(i) { $0.digUp(scale: scale) }
    case .topple(let i, let v): if rowAt != nil { row.topple(i, v) }
    default: break
    }
  }

  func grab(_ kind: LooseToyKind, at mouse: CGPoint) {
    guard let toy = toys[kind] else { return }
    let p = toy.middle(scale)
    held = kind
    grip = CGVector(dx: p.x - mouse.x, dy: p.y - mouse.y)
    trace = []
  }

  func grabCones(at mouse: CGPoint) {
    guard let rowAt else { return }
    rowGrip = CGVector(dx: rowAt.x - mouse.x, dy: rowAt.y - mouse.y)
    row.standUp()
  }

  /// One tick, also while a menu is open.
  func step(time: Double, scale: Double, accentHex: String, alpha: Double = 1, wanted: Set<CatFurniture>, pointer: CGPoint, buttonDown: Bool, ground: (CGPoint) -> CGRect) {
    self.alpha = alpha
    let dt = min(0.05, max(0, time - last))
    last = time
    if look != "\(scale) \(accentHex)" {  // drawn anew
      look = "\(scale) \(accentHex)"
      self.scale = scale
      accent = accentHex
      art = [:]
      asked = []
    }
    let main = NSScreen.main?.visibleFrame ?? CGRect(x: 0, y: 0, width: 1280, height: 800)
    for kind in LooseToyKind.allCases { step(kind, wanted: wanted.contains(kind.furniture), dt: dt, time: time, main: main, pointer: pointer, buttonDown: buttonDown, ground: ground) }
    stepCones(wanted: wanted.contains(.cones), dt: dt, main: main, pointer: pointer, buttonDown: buttonDown, ground: ground)
  }

  private func step(_ kind: LooseToyKind, wanted: Bool, dt: Double, time: Double, main: CGRect, pointer: CGPoint, buttonDown: Bool, ground: (CGPoint) -> CGRect) {
    guard wanted else {
      if toys[kind] == nil { return }
      toys[kind] = nil
      if held == kind { held = nil }
      panes[kind]?.pane.hide()
      panes[kind]?.shade.hide()
      return
    }
    // it drops in from above, somewhere in the lower half
    var toy = toys[kind] ?? LooseToy(
      kind, at: CGPoint(x: main.minX + main.width * .random(in: 0.3...0.7), y: main.minY + main.height * .random(in: 0.18...0.42)),
      height: main.height * 0.4)
    func line(_ p: CGPoint) -> CGFloat? { shelf ? Shelf.line(ground(p), Shelf.toy, scale: scale) : nil }
    if held == kind {
      if buttonDown {
        trace.append((time, pointer))
        trace.removeAll { time - $0.t > 0.09 }
        toy.carry(to: CGPoint(x: pointer.x + grip.dx, y: pointer.y + grip.dy), ground: ground(pointer), scale: scale, line: line(pointer))
      } else {
        held = nil
        var v = CGVector.zero
        if let a = trace.first, let b = trace.last, b.t > a.t { v = CGVector(dx: (b.p.x - a.p.x) / (b.t - a.t), dy: (b.p.y - a.p.y) / (b.t - a.t)) }
        toy.letGo(v, line: line(pointer))
        if hypot(v.dx, v.dy) > 500 { onThrow?() }
      }
    }
    toy.step(dt: dt, ground: ground(toy.spot), scale: scale, line: line(toy.spot))
    toys[kind] = toy

    let own = panes[kind] ?? (ToyPane(), WindPane())
    if panes[kind] == nil {
      panes[kind] = own
      own.0.through = through
      own.0.onGrab = { [weak self] in self?.grab(kind, at: NSEvent.mouseLocation) }
      own.0.onDismiss = { [weak self] in self?.onDismiss?(kind.furniture) }
    }
    let (pane, shade) = (own.0, own.1)
    if case .mouth = toy.hold {  // the page draws it there
      pane.hide()
      shade.hide()
      return
    }
    let level = held == kind ? RoamingPet.draggingLevel : NSWindow.Level.statusBar
    if pane.panel.level != level { pane.panel.level = level }
    pane.panel.fade(to: alpha)
    shade.panel.fade(to: alpha)
    guard let picture = picture("'\(toy.hold == .buried ? "mound" : kind.name)'") else { return }
    pane.use(picture.image, side: picture.side)
    pane.place(at: toy.middle(scale), turn: toy.turn, facing: toy.facing)
    guard toy.hold != .buried, let shadow = self.picture("'shade'") else { return shade.hide() }
    if !shade.panel.isVisible { shade.use(shadow.image, side: shadow.side, count: 1) }
    let thin = max(0.25, 1 - toy.height / (330 * scale)), p = CGPoint(x: toy.spot.x + 2 * scale, y: toy.spot.y + 1)
    if !shade.panel.isVisible || !toy.isResting { shade.place(at: p, turn: 0, alpha: thin) }
  }

  private func stepCones(wanted: Bool, dt: Double, main: CGRect, pointer: CGPoint, buttonDown: Bool, ground: (CGPoint) -> CGRect) {
    guard wanted, let picture = picture("'cone'") else {
      if rowAt != nil { for pane in conePanes { pane.hide() } }
      if !wanted {
        rowAt = nil
        rowGrip = nil
        row.standUp()
      }
      return
    }
    if let g = rowGrip {
      rowAt = CGPoint(x: pointer.x + g.dx, y: shelf ? Shelf.line(ground(pointer), Shelf.thing, scale: scale) : pointer.y + g.dy)
      if !buttonDown, let p = rowAt {
        rowGrip = nil
        if shelf { shelfHome = p } else { home = p }
        defaults.set(NSStringFromPoint(p), forKey: shelf ? shelfKey : key)
      }
    }
    if rowGrip == nil {
      let p = (shelf ? shelfHome : home) ?? CatFurniture.cones.start(in: main, scale: scale)
      rowAt = FurnitureController.inside(ground(p), p, scale: scale, side: ConeRow.gap * Double(ConeRow.count - 1) / 2 + 40, shelf: shelf)
    }
    row.step(dt: dt)
    guard let rowAt else { return }
    while conePanes.count < ConeRow.count {
      let pane = ToyPane()
      pane.through = through
      pane.onGrab = { [weak self] in self?.grabCones(at: NSEvent.mouseLocation) }
      pane.onDismiss = { [weak self] in self?.onDismiss?(.cones) }
      conePanes.append(pane)
    }
    for (i, pane) in conePanes.enumerated() {
      let c = row.cones[i], p = ConeRow.place(i, of: rowAt, scale: scale)
      pane.panel.fade(to: alpha)
      pane.use(picture.image, side: picture.side)
      // its foot is 20 below the middle of the picture; on its side it lies a little lower
      pane.place(at: c.middle(from: p, scale: scale), turn: c.turn)
    }
  }

  func hide() {
    held = nil
    rowGrip = nil
    for (pane, shade) in panes.values {
      pane.hide()
      shade.hide()
    }
    for pane in conePanes { pane.hide() }
  }

  /// The drawing, once the page has made it.
  private func picture(_ name: String) -> Art? {
    let script = "renderThing(\(name),\(scale),'#\(accent)')"
    if let ready = art[script] { return ready }
    guard !asked.contains(script) else { return nil }
    asked.insert(script)
    render?(script) { [weak self] raw in
      guard let self, self.asked.contains(script) else { return }
      guard let made = WindPane.read(raw) else {
        NSLog("No drawing: %@", script)
        return
      }
      self.art[script] = made
    }
    return nil
  }
}
