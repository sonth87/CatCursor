import AppKit

/// What there can be on the desktop for an animal that goes its own way.
enum CatFurniture: String, CaseIterable, Identifiable, Codable {
  case house, carton, bowls, post, board, butterfly, heap, kennel, ball, bone, disc, cones, ramp, garage
  var id: String { rawValue }

  /// What is kept in the settings. There used to be leaves that drifted about, where there is a heap of them now.
  static func stored(_ name: String) -> CatFurniture? { CatFurniture(rawValue: name == "leaves" ? "heap" : name) }

  /// What the picker shows. The post has made way for the board; one that already stands on a desktop stays.
  static let offered: [CatFurniture] = allCases.filter { $0 != .post }
  /// What stands on the floor and can be put elsewhere. For the butterfly see WindController, for the others LooseToysController.
  static let standing: [CatFurniture] = [.house, .carton, .bowls, .post, .board, .heap, .kennel, .ramp, .garage]
  var note: String {
    switch self {
    case .butterfly: CatLang.tr("furniture.wind")
    case .ball, .bone, .disc: CatLang.tr("furniture.toy")
    default: CatLang.tr("furniture.note")
    }
  }

  func label(for species: CatSpecies) -> String { CatLang.tr("menu.\(rawValue)", for: species) }

  /// Who knows what to do with it, see `wishes` in pastimes.js and `decide` in roam.js.
  func suits(_ species: CatSpecies) -> Bool {
    switch self {
    case .house, .carton, .post, .board, .butterfly: species.family == .cat
    case .kennel, .ball, .bone, .disc: species.family == .dog
    case .bowls, .heap: species.family == .cat || species.family == .dog
    case .cones, .ramp, .garage: [.pickup, .vf3, .phantom, .motorbike, .truck].contains(species)
    }
  }

  /// Where it stands at first: the cat's things along the right, the dog's and the car's on the left, and whatever needs a run-up further up.
  func start(in ground: CGRect, scale: Double) -> CGPoint {
    func right(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: ground.maxX - x * scale, y: ground.minY + y * scale) }
    func left(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: ground.minX + x * scale, y: ground.minY + y * scale) }
    return switch self {
    case .house: right(112, 44)
    case .carton: right(300, 44)
    case .bowls: right(480, 44)
    case .post, .board: right(630, 44)
    case .kennel: left(120, 44)
    case .heap: left(330, 60)
    case .garage: left(130, 300)
    case .cones: CGPoint(x: ground.midX, y: ground.minY + min(230 * scale, ground.height * 0.4))
    case .ramp: CGPoint(x: ground.minX + ground.width * 0.4, y: ground.minY + min(400 * scale, ground.height * 0.6))
    case .butterfly, .ball, .bone, .disc: CGPoint(x: ground.midX, y: ground.midY)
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

    /// What `renderHome` of the page answers.
    init?(_ raw: Any?) {
      guard let a = raw as? [Any], a.count == 5, let url = a[0] as? String, let comma = url.firstIndex(of: ","),
        let data = Data(base64Encoded: String(url[url.index(after: comma)...])), let image = NSImage(data: data)
      else { return nil }
      let n = a.dropFirst().map { ($0 as? NSNumber)?.doubleValue ?? 0 }
      guard n.allSatisfy(\.isFinite), n[0] > 0, n[1] > 0 else { return nil }
      image.size = NSSize(width: n[0], height: n[1])
      self.image = image
      foot = CGPoint(x: n[2], y: n[3])
    }
  }

  let kind: CatFurniture
  let panel: NSPanel
  private let view = FurnitureView(frame: .zero)
  private let defaults: UserDefaults
  private var picture: Picture?
  private var drawn = "", wanted = ""
  private var home: CGPoint?  // where the user has put it, whatever screens there are at the moment
  private var grip: CGPoint?
  /// The point on the floor it stands on, on the screen.
  private(set) var foot = CGPoint.zero
  var onDismiss: (() -> Void)?
  /// Asks the page for a drawing.
  var render: ((_ script: String, _ done: @escaping @MainActor (Any?) -> Void) -> Void)?

  /// Which way a ramp goes up: towards the wider side of the screen.
  private(set) var way = 1

  var isPresent: Bool { panel.isVisible }
  /// What the pages have to know of it.
  var words: String {
    let q = PageSpace.point(foot)
    return ",\(kind.rawValue):[\(q.x),\(q.y)\(kind == .ramp ? ",\(way)" : "")]"
  }
  private var key: String { "cat.\(kind.rawValue).place" }

  init(_ kind: CatFurniture, defaults: UserDefaults = .standard) {
    self.kind = kind
    self.defaults = defaults
    panel = NSPanel(
      contentRect: NSRect(x: 0, y: 0, width: 64, height: 64), styleMask: [.borderless, .nonactivatingPanel],
      backing: .buffered, defer: false)
    panel.isOpaque = false
    panel.backgroundColor = .clear  // a click beside the drawing goes through: never set ignoresMouseEvents, that would end it
    panel.hasShadow = false
    panel.hidesOnDeactivate = false
    panel.isReleasedWhenClosed = false
    panel.level = .statusBar
    panel.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
    panel.animationBehavior = .none
    panel.contentView = view
    if let saved = defaults.string(forKey: key) {
      let p = NSPointFromString(saved)
      if p != .zero && p.x.isFinite && p.y.isFinite { home = p }
    }
    view.onGrab = { [weak self] in
      guard let self else { return }
      let mouse = NSEvent.mouseLocation
      self.grip = CGPoint(x: self.foot.x - mouse.x, y: self.foot.y - mouse.y)
    }
    view.onDrag = { [weak self] in self?.drag(to: NSEvent.mouseLocation) }
    view.onDrop = { [weak self] in self?.drop() }
    view.onDismiss = { [weak self] in self?.onDismiss?() }
  }

  /// Keeps it drawn at this size and in this colour, and on a screen.
  func show(scale: Double, accentHex: String, ground: (CGPoint) -> CGRect) {
    if kind == .ramp && grip == nil && foot != .zero { way = foot.x < ground(foot).midX ? 1 : -1 }
    let look = "'\(kind.rawValue)',\(scale),'#\(accentHex)',\(way)"
    if look != drawn && wanted.isEmpty {
      wanted = look
      render?("renderHome(\(look))") { [weak self] raw in
        guard let self else { return }
        let look = self.wanted
        self.wanted = ""
        self.drawn = look  // also if it failed: there is no use in asking sixty times a second
        guard let picture = Picture(raw) else {
          NSLog("No drawing of the %@", self.kind.rawValue)
          return
        }
        self.picture = picture
        self.view.image = picture.image
        self.panel.setContentSize(picture.image.size)
        self.settle()
      }
    }
    guard let picture else { return }
    if grip == nil {
      let main = NSScreen.main?.visibleFrame ?? CGRect(x: 0, y: 0, width: 1280, height: 800)
      let p = home ?? kind.start(in: main, scale: scale)
      let to = Self.inside(ground(p), p, scale: scale, side: max(60, picture.foot.x / scale - 30))
      if to != foot {
        foot = to
        settle()
      }
    }
    if !panel.isVisible { panel.orderFrontRegardless() }
  }

  func hide() {
    grip = nil
    if panel.isVisible { panel.orderOut(nil) }
  }

  /// Back to its corner.
  func forget() {
    home = nil
    defaults.removeObject(forKey: key)
  }

  func drag(to mouse: CGPoint) {
    guard let grip else { return }
    foot = CGPoint(x: mouse.x + grip.x, y: mouse.y + grip.y)
    settle()
  }

  func drop() {
    guard grip != nil else { return }
    grip = nil
    home = foot
    defaults.set(NSStringFromPoint(foot), forKey: key)
  }

  /// All of it stays on the screen, with a little floor in front for the animal.
  static func inside(_ ground: CGRect, _ p: CGPoint, scale: Double, side units: Double = 60) -> CGPoint {
    let side = min(units * scale, ground.width / 2)
    return CGPoint(
      x: min(max(p.x, ground.minX + side), max(ground.minX + side, ground.maxX - side)),
      y: min(max(p.y, ground.minY + 28 * scale), max(ground.minY + 28 * scale, ground.maxY - 110 * scale)))
  }

  private func settle() {
    guard let picture else { return }
    panel.setFrameOrigin(NSPoint(x: foot.x - picture.foot.x, y: foot.y - (picture.image.size.height - picture.foot.y)))
  }
}

private final class FurnitureView: NSView {
  var image: NSImage? { didSet { needsDisplay = true } }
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
  override func draw(_ dirtyRect: NSRect) { image?.draw(in: bounds) }
}
