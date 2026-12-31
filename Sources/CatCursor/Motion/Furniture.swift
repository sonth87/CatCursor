import AppKit

/// What there can be on the desktop for an animal that goes its own way.
enum CatFurniture: String, CaseIterable, Identifiable, Codable {
  case tower, catbed, tunnel, feather, mousie, catnip, cushion, rope, hydrant
  case house, carton, bowls, post, board, butterfly, heap, kennel, ball, bone, disc, cones, ramp, garage
  // those of all the other animals, see lands.js for what they look like and haunts.js for what is done with them
  case pond, spring, mud, sand, rock, log, hay, veggies, grain, meat, bananas, cheese, wheel, nest, fence, tyre, drum, mirror, basket, jar
  case cloud, pearl, gold, campfire, hoop, helipad, runway, pier, lighthouse, iceberg
  var id: String { rawValue }

  /// What is kept in the settings. There used to be leaves that drifted about, where there is a heap of them now.
  static func stored(_ name: String) -> CatFurniture? { CatFurniture(rawValue: name == "leaves" ? "heap" : name) }

  /// What the picker shows. The post has made way for the board; one that already stands on a desktop stays.
  static let offered: [CatFurniture] = allCases.filter { $0 != .post }
  /// What stands on the floor and can be put elsewhere. For the butterfly see WindController, for the others LooseToysController.
  static let standing: [CatFurniture] = allCases.filter { ![.butterfly, .ball, .bone, .disc, .rope, .mousie, .cones, .pearl].contains($0) }
  /// Part of these moves along with whoever uses them, and is left out of the picture meanwhile; the campfire burns up. In the order of
  /// `MOVING` in lands.js.
  static let moving: [CatFurniture] = [.wheel, .tyre, .campfire, .feather, .tower]
  /// It lies on the floor, below everybody. `flat` in lands.js.
  var isFlat: Bool { [.pond, .spring, .mud, .sand, .grain, .helipad, .runway, .cushion].contains(self) }
  var note: String {
    switch self {
    case .butterfly: CatLang.tr("furniture.wind")
    case .ball, .bone, .disc, .rope, .mousie: CatLang.tr("furniture.toy")
    case .pearl: CatLang.tr("furniture.pearl")
    default: CatLang.tr("furniture.note")
    }
  }

  func label(for species: CatSpecies) -> String { CatLang.tr("menu.\(rawValue)", for: species) }

  /// Who knows what to do with it, see `wishes` in pastimes.js, `decide` in roam.js and `PLACES` in haunts.js.
  func suits(_ species: CatSpecies) -> Bool {
    let bigCats: [CatSpecies] = [.tiger, .panther, .leopard, .jaguar, .cheetah, .lion], cattle: [CatSpecies] = [.cow, .dairycow, .buffalo, .gaur, .yak]
    let fowl: [CatSpecies] = [.chick, .hen, .rooster, .turkey, .peacock, .ostrich], apes: [CatSpecies] = [.monkey, .chimp, .gorilla]
    let hooves: [CatSpecies] = [.horse, .unicorn, .goat, .sheep], ships: [CatSpecies] = [.boat, .submarine, .titanic]
    return switch self {
    case .house, .carton, .post, .board, .butterfly, .tower, .catbed, .feather, .mousie: species.family == .cat
    case .kennel, .ball, .bone, .disc, .cushion, .rope, .hydrant: species.family == .dog
    case .tunnel: species.family == .cat || species.family == .dog || [.mouse, .hamster].contains(species)
    case .catnip: species.family == .cat || bigCats.contains(species)
    case .bowls, .heap: species.family == .cat || species.family == .dog
    case .cones, .ramp, .garage: [.pickup, .vf3, .phantom, .motorbike, .truck].contains(species)
    case .pond: species.family == .dog || (bigCats + cattle + hooves + [.capybara, .ostrich, .crab, .octopus]).contains(species)
    case .spring: [.capybara, .monkey].contains(species)
    case .mud: [.buffalo, .gaur, .pig, .boar, .capybara, .crab].contains(species)
    case .sand: [.crab, .ostrich, .octopus, .hen, .chick, .rooster, .turkey, .horse, .unicorn].contains(species)
    case .rock: [.lion, .cheetah, .goat, .yak, .snake].contains(species)
    case .log: (bigCats + [.snake, .boar, .pig]).contains(species)
    case .hay: (cattle + hooves).contains(species)
    case .veggies: (hooves + [.cow, .dairycow, .buffalo, .capybara, .hamster, .pig, .boar, .gorilla]).contains(species)
    case .grain: (fowl + [.mouse, .hamster]).contains(species)
    case .meat: (bigCats + [.eurodragon]).contains(species)
    case .bananas: apes.contains(species)
    case .cheese: species == .mouse
    case .wheel: [.hamster, .mouse].contains(species)
    case .nest: [.hen, .chick, .rooster, .turkey, .ostrich, .mouse, .hamster].contains(species)
    case .fence: species.family == .dog || (hooves + [.rooster, .hen, .peacock]).contains(species)
    case .tyre: [.monkey, .chimp].contains(species)
    case .drum: apes.contains(species)
    case .mirror: [.peacock, .turkey, .rooster, .monkey, .chimp].contains(species)
    case .basket: species == .snake
    case .jar: species == .octopus
    case .cloud: [.asiandragon, .unicorn].contains(species)
    case .pearl: species == .asiandragon
    case .gold: species == .eurodragon
    case .campfire: ([.eurodragon] + apes).contains(species)
    case .hoop: [.asiandragon, .eurodragon, .plane, .helicopter].contains(species)
    case .helipad: species == .helicopter
    case .runway: species == .plane
    case .pier, .lighthouse, .iceberg: ships.contains(species)
    }
  }

  /// Where it stands at first: the cat's things along the right, the dog's and the car's on the left, and whatever needs a run-up further up.
  func start(in ground: CGRect, scale: Double) -> CGPoint {
    func right(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: ground.maxX - x * scale, y: ground.minY + y * scale) }
    func left(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: ground.minX + x * scale, y: ground.minY + y * scale) }
    // so far across the screen, and so many units up
    func along(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: ground.minX + ground.width * x, y: ground.minY + min(y * scale, ground.height * 0.6)) }
    return switch self {
    case .tower: right(110, 230)
    case .catbed: right(300, 210)
    case .tunnel: along(0.42, 150)
    case .feather: right(470, 220)
    case .catnip: right(780, 60)
    case .cushion: left(150, 190)
    case .hydrant: left(470, 50)
    case .house: right(112, 44)
    case .carton: right(300, 44)
    case .bowls: right(480, 44)
    case .post, .board: right(630, 44)
    case .kennel: left(120, 44)
    case .heap: left(330, 60)
    case .garage: left(130, 300)
    case .cones: CGPoint(x: ground.midX, y: ground.minY + min(230 * scale, ground.height * 0.4))
    case .ramp: CGPoint(x: ground.minX + ground.width * 0.4, y: ground.minY + min(400 * scale, ground.height * 0.6))
    case .butterfly, .ball, .bone, .disc, .rope, .mousie, .pearl: CGPoint(x: ground.midX, y: ground.midY)
    case .pond: along(0.5, 70)
    case .spring: along(0.66, 260)
    case .mud: along(0.3, 80)
    case .sand: along(0.22, 80)
    case .rock: along(0.74, 60)
    case .log: along(0.24, 280)
    case .hay: along(0.86, 250)
    case .veggies: along(0.64, 60)
    case .grain: along(0.6, 70)
    case .meat: along(0.36, 60)
    case .bananas: along(0.88, 60)
    case .cheese: along(0.9, 60)
    case .wheel: along(0.78, 60)
    case .nest: along(0.13, 60)
    case .fence: along(0.45, 330)
    case .tyre: along(0.17, 60)
    case .drum: along(0.33, 60)
    case .mirror: along(0.76, 270)
    case .basket: along(0.14, 60)
    case .jar: along(0.8, 60)
    case .cloud: along(0.34, 420)
    case .gold: along(0.86, 70)
    case .campfire: along(0.56, 240)
    case .hoop: along(0.5, 420)
    case .helipad: along(0.2, 330)
    case .runway: along(0.5, 110)
    case .pier: along(0.14, 70)
    case .lighthouse: along(0.84, 300)
    case .iceberg: along(0.62, 400)
    }
  }
}

/// One piece of furniture: drag it where you like it, right-click to put it away.
@MainActor
final class FurnitureController {
  /// A drawing of it and the point in it, from the upper left, that touches the floor.
  struct Picture {
    var image: NSImage
    var foot: CGPoint
    /// Of one of them.
    var size: NSSize
    /// So many of them side by side in the picture, shown one after the other.
    var count = 1

    /// What `renderHome` of the page answers.
    init?(_ raw: Any?) {
      guard let a = raw as? [Any], a.count == 5 || a.count == 6, let url = a[0] as? String, let comma = url.firstIndex(of: ","),
        let data = Data(base64Encoded: String(url[url.index(after: comma)...])), let image = NSImage(data: data)
      else { return nil }
      let n = a.dropFirst().map { ($0 as? NSNumber)?.doubleValue ?? 0 }
      guard n.allSatisfy(\.isFinite), n[0] > 0, n[1] > 0 else { return nil }
      if n.count > 4 { count = max(1, Int(n[4])) }
      image.size = NSSize(width: n[0] * Double(count), height: n[1])
      size = NSSize(width: n[0], height: n[1])
      self.image = image
      foot = CGPoint(x: n[2], y: n[3])
    }
  }

  let kind: CatFurniture
  private(set) var panel = NSPanel.sheet(64)
  private let view = FurnitureView(frame: .zero)
  private let defaults: UserDefaults
  /// As it stands there, and while somebody uses it.
  private var pictures: [Picture?] = [nil, nil]
  private var drawn = ["", ""], wanted = ""
  private var usedUntil = 0.0
  private var picture: Picture? { inUse ? pictures[1] ?? pictures[0] : pictures[0] }
  /// Where the user has put it, whatever screens there are at the moment: on the desktop, and on the edge of the Dock.
  private var homes: [Bool: CGPoint] = [:]
  private var home: CGPoint? {
    get { homes[shelf] }
    set { homes[shelf] = newValue }
  }
  /// It stands on the edge of the Dock and is only moved sideways.
  var shelf = false { didSet { if shelf != oldValue && home == nil { foot = .zero } } }
  private var floor: CGFloat?
  private var grip: CGPoint?
  /// The point on the floor it stands on, on the screen.
  private(set) var foot = CGPoint.zero
  var onDismiss: (() -> Void)?
  /// Asks the page for a drawing.
  var render: ((_ script: String, _ done: @escaping @MainActor (Any?) -> Void) -> Void)?

  /// Which way a ramp goes up: towards the wider side of the screen.
  private(set) var way = 1

  var isPresent: Bool { panel.isVisible }
  private var inUse: Bool { usedUntil > ProcessInfo.processInfo.systemUptime }
  /// No click ever lands on it.
  var through = false {
    didSet {
      guard through != oldValue else { return }
      if through { drop() }
      panel = panel.renewed(through: through)
    }
  }
  /// What the pages have to know of it.
  var words: String {
    let q = PageSpace.point(foot)
    return ",\(kind.rawValue):[\(q.x),\(q.y)\(kind == .ramp ? ",\(way)" : "")]"
  }
  /// The same for whoever stands behind it while things can be seen through: what it covers is left out there. See `hide` in home.js.
  var cover: String {
    guard isPresent, !kind.isFlat, let picture else { return "" }
    let q = PageSpace.point(foot)
    return "['\(kind.rawValue)',\(q.x),\(q.y),\(q.y),\(way),\(inUse && pictures[1] != nil ? 1 : 0),\(Double(view.index) / Double(picture.count))],"
  }
  private func key(_ shelf: Bool) -> String { "cat.\(kind.rawValue).\(shelf ? "shelf" : "place")" }

  init(_ kind: CatFurniture, defaults: UserDefaults = .standard) {
    self.kind = kind
    self.defaults = defaults
    panel.contentView = view
    for shelf in [false, true] { homes[shelf] = defaults.place(key(shelf)) }
    view.onGrab = { [weak self] in
      guard let self else { return }
      let mouse = NSEvent.mouseLocation
      self.grip = CGPoint(x: self.foot.x - mouse.x, y: self.foot.y - mouse.y)
    }
    view.onDrag = { [weak self] in self?.drag(to: NSEvent.mouseLocation) }
    view.onDrop = { [weak self] in self?.drop() }
    view.onDismiss = { [weak self] in self?.onDismiss?() }
  }

  /// Whoever uses it says so again with every frame it draws.
  func use(_ on: Bool) { usedUntil = on ? ProcessInfo.processInfo.systemUptime + 0.45 : 0 }

  /// Keeps it drawn at this size and in this colour, and on a screen. `others`: where other things stand; it does not start on top of them.
  func show(scale: Double, accentHex: String, alpha: Double = 1, others: [CGPoint] = [], ground: (CGPoint) -> CGRect) {
    if kind == .ramp && grip == nil && foot != .zero { way = foot.x < ground(foot).midX ? 1 : -1 }
    for state in 0..<(CatFurniture.moving.contains(kind) ? 2 : 1) {
      let look = "'\(kind.rawValue)',\(scale),'#\(accentHex)',\(way),\(state)"
      guard look != drawn[state] && wanted.isEmpty else { continue }
      wanted = look
      render?("renderHome(\(look))") { [weak self] raw in
        guard let self else { return }
        self.drawn[state] = self.wanted  // also if it failed: there is no use in asking sixty times a second
        self.wanted = ""
        guard let picture = Picture(raw) else {
          NSLog("No drawing of the %@", self.kind.rawValue)
          return
        }
        self.pictures[state] = picture
        self.settle()
      }
    }
    panel.fade(to: alpha)
    guard let picture else { return }
    if view.image !== picture.image {
      view.image = picture.image
      view.count = picture.count
      settle()
    }
    view.index = picture.count > 1 ? Int(ProcessInfo.processInfo.systemUptime * 7) % picture.count : 0
    floor = shelf ? Shelf.line(ground(grip == nil ? foot : NSEvent.mouseLocation), Shelf.foot(below: (picture.size.height - picture.foot.y) / scale), scale: scale) : nil
    if grip == nil {
      let main = NSScreen.main?.visibleFrame ?? CGRect(x: 0, y: 0, width: 1280, height: 800)
      if home == nil && foot == .zero && !others.isEmpty { home = Self.free(near: kind.start(in: main, scale: scale), of: others, in: main, scale: scale, shelf: shelf) }
      let p = home ?? kind.start(in: main, scale: scale)
      var to = Self.inside(ground(p), p, scale: scale, side: max(60, picture.foot.x / scale - 30), shelf: shelf)
      if shelf { to.y = Shelf.line(ground(p), Shelf.foot(below: (picture.size.height - picture.foot.y) / scale), scale: scale) }
      if to != foot {
        foot = to
        settle()
      }
    }
    if !panel.isVisible { panel.orderFrontRegardless() }
  }

  /// The nearest place to `p` with nothing else standing there, if there is any.
  static func free(near p: CGPoint, of others: [CGPoint], in ground: CGRect, scale: Double, shelf: Bool = false) -> CGPoint {
    if shelf {  // side by side, as long as there is any room
      let side = min(110 * scale, ground.width / 3), y = Shelf.line(ground, Shelf.thing, scale: scale)
      func room(_ x: CGFloat) -> CGFloat { min(240 * scale, others.map { abs($0.x - x) }.min() ?? .infinity) }
      let places = [p.x] + stride(from: ground.minX + side, through: ground.maxX - side, by: 20 * scale)
      return CGPoint(x: places.max { (room($0), -abs($0 - p.x)) < (room($1), -abs($1 - p.x)) } ?? p.x, y: y)
    }
    let step = CGSize(width: 110 * scale, height: 90 * scale)
    let field = ground.insetBy(dx: min(110 * scale, ground.width / 3), dy: min(44 * scale, ground.height / 4))
    func clear(_ q: CGPoint) -> Bool { !others.contains { hypot(($0.x - q.x) / (200 * scale), ($0.y - q.y) / (120 * scale)) < 1 } }
    var best = p, far = CGFloat.infinity
    for i in -8...8 {
      for j in -4...4 {
        let q = CGPoint(x: p.x + CGFloat(i) * step.width, y: p.y + CGFloat(j) * step.height), d = hypot(q.x - p.x, 1.6 * (q.y - p.y))
        if d < far && (d == 0 || field.contains(q)) && clear(q) { (best, far) = (q, d) }
      }
    }
    return best
  }

  func hide() {
    grip = nil
    if panel.isVisible { panel.orderOut(nil) }
  }

  /// Back to its corner.
  func forget() {
    home = nil
    defaults.removeObject(forKey: key(shelf))
  }

  func drag(to mouse: CGPoint) {
    guard let grip else { return }
    foot = CGPoint(x: mouse.x + grip.x, y: floor ?? mouse.y + grip.y)
    settle()
  }

  func drop() {
    guard grip != nil else { return }
    grip = nil
    home = foot
    defaults.set(NSStringFromPoint(foot), forKey: key(shelf))
  }

  /// All of it stays on the screen, with a little floor in front for the animal.
  static func inside(_ ground: CGRect, _ p: CGPoint, scale: Double, side units: Double = 60, shelf: Bool = false) -> CGPoint {
    let side = min(units * scale, ground.width / 2)
    return CGPoint(
      x: min(max(p.x, ground.minX + side), max(ground.minX + side, ground.maxX - side)),
      y: shelf ? Shelf.line(ground, Shelf.thing, scale: scale) : min(max(p.y, ground.minY + 28 * scale), max(ground.minY + 28 * scale, ground.maxY - 110 * scale)))
  }

  private func settle() {
    guard let picture else { return }
    if panel.frame.size != picture.size { panel.setContentSize(picture.size) }
    panel.setFrameOrigin(NSPoint(x: foot.x - picture.foot.x, y: foot.y - (picture.size.height - picture.foot.y)))
  }
}

extension UserDefaults {
  /// A point on the screen that was noted down earlier.
  func place(_ key: String) -> CGPoint? {
    guard let saved = string(forKey: key) else { return nil }
    let p = NSPointFromString(saved)
    return p != .zero && p.x.isFinite && p.y.isFinite ? p : nil
  }
}

private final class FurnitureView: NSView {
  var image: NSImage? { didSet { needsDisplay = true } }
  var count = 1
  var index = 0 { didSet { if index != oldValue { needsDisplay = true } } }
  var onGrab: (() -> Void)?
  var onDrag: (() -> Void)?
  var onDrop: (() -> Void)?
  var onDismiss: (() -> Void)?

  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
  override func mouseDown(with event: NSEvent) {
    // control and a click is a right click on a Mac
    if event.modifierFlags.contains(.control) { onDismiss?() } else { onGrab?() }
  }
  override func mouseDragged(with event: NSEvent) { onDrag?() }
  override func mouseUp(with event: NSEvent) { onDrop?() }
  override func rightMouseDown(with event: NSEvent) { onDismiss?() }
  override func draw(_ dirtyRect: NSRect) {
    guard let image else { return }
    let wide = image.size.width / CGFloat(count)
    image.draw(in: bounds, from: NSRect(x: wide * CGFloat(index), y: 0, width: wide, height: image.size.height), operation: .sourceOver, fraction: 1)
  }
}
